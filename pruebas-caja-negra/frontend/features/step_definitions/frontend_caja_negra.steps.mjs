import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { After, Cuando, Dado, Entonces } from '../../../../scripts/gherkin-engine.mjs';
import { startBlackBoxService } from '../../../helpers/process-runner.mjs';

After(async (world) => {
  if (world.frontendProc) {
    await world.frontendProc.stop();
    world.frontendProc = null;
  }
});

Dado('que el servidor Frontend está ejecutándose como proceso independiente', async (world) => {
  world.frontendProc = await startBlackBoxService('proyecto-frontend/src/web-server.mjs', '/health');
});

Cuando('solicito las rutas {string}, {string} y {string}', async (world, r1, r2, r3) => {
  world.feResponses = {};
  for (const r of [r1, r2, r3]) {
    const res = await fetch(`${world.frontendProc.baseUrl}${r}`);
    world.feResponses[r] = {
      status: res.status,
      contentType: res.headers.get('content-type') || '',
      body: await res.text(),
    };
  }
});

Entonces('el servidor Frontend responde con código {int} y contenido HTML y CSS válido', (world, code) => {
  assert.equal(world.feResponses['/index.html'].status, code);
  assert.ok(world.feResponses['/index.html'].body.includes('id="goal"'));
  assert.equal(world.feResponses['/practica.html'].status, code);
  assert.ok(world.feResponses['/practica.html'].body.includes('id="chat"'));
  assert.equal(world.feResponses['/cuaderno.css'].status, code);
  assert.match(world.feResponses['/cuaderno.css'].contentType, /text\/css/);
});

Cuando('solicito una ruta inexistente {string}', async (world, route) => {
  const res = await fetch(`${world.frontendProc.baseUrl}${route}`);
  world.feMissingStatus = res.status;
});

Entonces('el servidor Frontend responde con código {int}', (world, code) => {
  assert.equal(world.feMissingStatus, code);
});

Dado('que la extensión de pausa está cargada con su interfaz de mensajes Chrome', (world) => {
  world.ext = { clock: 10000, rules: [], alarm: null, data: {}, send: null };
  const hook = { addListener() {} };
  const store = {
    get: async () => ({ ...world.ext.data }),
    set: async v => Object.assign(world.ext.data, v),
    remove: async k => delete world.ext.data[k],
  };
  const chrome = {
    declarativeNetRequest: {
      getSessionRules: async () => world.ext.rules,
      updateSessionRules: async v => {
        world.ext.rules = world.ext.rules
          .filter(r => !v.removeRuleIds.includes(r.id))
          .concat(v.addRules ?? []);
      },
    },
    storage: { session: store, local: store },
    alarms: {
      get: async () => world.ext.alarm,
      clear: async () => { world.ext.alarm = null; },
      create: async (n, { when }) => { world.ext.alarm = { scheduledTime: when }; },
      onAlarm: hook,
    },
    runtime: {
      id: 'local',
      onMessage: {
        addListener: fn => {
          world.ext.send = m => new Promise(resolve => fn(m, { id: 'local' }, resolve));
        },
      },
      onInstalled: hook,
      onStartup: hook,
    },
  };
  vm.runInNewContext(
    readFileSync('proyecto-frontend/extension/background.js', 'utf8'),
    { chrome, Date: { now: () => world.ext.clock } }
  );
});

Cuando('envío el mensaje de inicio sin sitios seleccionados', async (world) => {
  world.extResp = await world.ext.send({ type: 'start', sites: [], minutes: 1 });
});

Entonces('la extensión responde con un error de validación', (world) => {
  assert.ok(world.extResp.error);
});

Cuando('envío el mensaje para pausar {string} y {string} por {int} minuto', async (world, s1, s2, minutes) => {
  world.extResp = await world.ext.send({ type: 'start', sites: [s1, s2], minutes });
});

Entonces('la extensión activa la pausa y aplica {int} reglas de bloqueo', (world, count) => {
  assert.ok(world.extResp.active);
  assert.equal(world.ext.rules.length, count);
});

Cuando('avanza el reloj {int} milisegundos y consulto el estado', async (world, ms) => {
  world.ext.clock += ms;
  world.extState = await world.ext.send({ type: 'state' });
});

Entonces('la pausa expira y no quedan reglas activas', (world) => {
  assert.equal(world.extState.active, null);
  assert.equal(world.ext.rules.length, 0);
});
