import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { startBlackBoxService } from '../../helpers/process-runner.mjs';

test('[Caja Negra · Frontend Web] servidor web entrega páginas HTML, CSS, JS y maneja 404', async () => {
  const frontend = await startBlackBoxService('proyecto-frontend/src/web-server.mjs', '/health');
  try {
    const indexRes = await fetch(`${frontend.baseUrl}/index.html`);
    assert.equal(indexRes.status, 200);
    assert.match(indexRes.headers.get('content-type') || '', /text\/html/);
    const indexHtml = await indexRes.text();
    assert.ok(indexHtml.includes('id="goal"') && indexHtml.includes('id="entry"') && indexHtml.includes('id="assessment"'));

    const practicaRes = await fetch(`${frontend.baseUrl}/practica.html`);
    assert.equal(practicaRes.status, 200);
    const practicaHtml = await practicaRes.text();
    assert.ok(practicaHtml.includes('id="chat"') && practicaHtml.includes('id="juegos"') && practicaHtml.includes('id="reto"'));

    const cssRes = await fetch(`${frontend.baseUrl}/cuaderno.css`);
    assert.equal(cssRes.status, 200);
    assert.match(cssRes.headers.get('content-type') || '', /text\/css/);

    const missingRes = await fetch(`${frontend.baseUrl}/no-existe.html`);
    assert.equal(missingRes.status, 404);
  } finally {
    await frontend.stop();
  }
});

test('[Caja Negra · Frontend Extensión] interfaz de mensajes de la extensión Chrome valida inicio, concurrencia, expiración y parada', async () => {
  let clock = 10000;
  let rules = [];
  let alarm;
  let send;
  const data = {};
  const hook = { addListener() {} };
  const store = {
    get: async () => ({ ...data }),
    set: async v => Object.assign(data, v),
    remove: async k => delete data[k],
  };
  const chrome = {
    declarativeNetRequest: {
      getSessionRules: async () => rules,
      updateSessionRules: async v => {
        rules = rules.filter(r => !v.removeRuleIds.includes(r.id)).concat(v.addRules ?? []);
      },
    },
    storage: { session: store, local: store },
    alarms: {
      get: async () => alarm,
      clear: async () => { alarm = null; },
      create: async (n, { when }) => { alarm = { scheduledTime: when }; },
      onAlarm: hook,
    },
    runtime: {
      id: 'local',
      onMessage: {
        addListener: fn => {
          send = m => new Promise(resolve => fn(m, { id: 'local' }, resolve));
        },
      },
      onInstalled: hook,
      onStartup: hook,
    },
  };

  vm.runInNewContext(
    readFileSync('proyecto-frontend/extension/background.js', 'utf8'),
    { chrome, Date: { now: () => clock } }
  );

  assert.ok((await send({ type: 'start', sites: [], minutes: 1 })).error);
  const msg = { type: 'start', sites: ['chatgpt', 'claude'], minutes: 1 };
  const [first, second] = await Promise.all([send(msg), send(msg)]);
  assert.ok(first.active);
  assert.ok(second.error);
  assert.equal(rules.length, 2);

  clock += 60001;
  const expiredState = await send({ type: 'state' });
  assert.equal(expiredState.active, null);
  assert.equal(rules.length, 0);

  await send(msg);
  await send({ type: 'stop' });
  assert.equal(rules.length, 0);
});
