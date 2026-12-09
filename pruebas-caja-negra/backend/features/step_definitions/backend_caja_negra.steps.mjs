import assert from 'node:assert/strict';
import { After, Cuando, Dado, Entonces } from '../../../../scripts/gherkin-engine.mjs';
import { startBlackBoxService } from '../../../helpers/process-runner.mjs';

After(async (world) => {
  if (world.backendProc) {
    await world.backendProc.stop();
    world.backendProc = null;
  }
});

Dado('que el servicio Backend está ejecutándose como proceso independiente', async (world) => {
  world.backendProc = await startBlackBoxService('proyecto-backend/src/server.mjs', '/api/health');
});

Cuando('consulto el endpoint GET {string} del Backend', async (world, endpoint) => {
  const res = await fetch(`${world.backendProc.baseUrl}${endpoint}`);
  world.resStatus = res.status;
  world.resBody = await res.json();
});

Entonces('la respuesta HTTP tiene código {int} y estado {string}', (world, code, status) => {
  assert.equal(world.resStatus, code);
  assert.equal(world.resBody.status, status);
});

Cuando('envío una petición POST a {string} con la pregunta {string}', async (world, endpoint, question) => {
  const res = await fetch(`${world.backendProc.baseUrl}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question }),
  });
  world.resStatus = res.status;
  world.resBody = await res.json();
});

Entonces('la respuesta HTTP tiene código {int} y asigna el tema {string}', (world, code, topic) => {
  assert.equal(world.resStatus, code);
  assert.equal(world.resBody.id, topic);
});

Entonces('la respuesta HTTP tiene código {int}', (world, code) => {
  assert.equal(world.resStatus, code);
});

Cuando('inicio una partida nueva en el juego de lógica vía HTTP', async (world) => {
  const catalog = await (await fetch(`${world.backendProc.baseUrl}/api/games`)).json();
  world.gameId = catalog.games[0].id;
  const created = await (await fetch(`${world.backendProc.baseUrl}/api/games/match/new`, { method: 'POST' })).json();
  world.match = created.match;
});

Cuando('solicito una pista sin haber realizado un intento previo', async (world) => {
  const res = await fetch(`${world.backendProc.baseUrl}/api/games/match/hint`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ gameId: world.gameId, match: world.match }),
  });
  const data = await res.json();
  world.lastHint = data.hint;
  world.match = data.match;
});

Entonces('el Backend no entrega ninguna pista', (world) => {
  assert.equal(world.lastHint, null);
});

Cuando('marco un intento realizado y solicito la pista', async (world) => {
  world.match.tried = true;
  const res = await fetch(`${world.backendProc.baseUrl}/api/games/match/hint`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ gameId: world.gameId, match: world.match }),
  });
  const data = await res.json();
  world.lastHint = data.hint;
  world.match = data.match;
});

Entonces('el Backend entrega una pista válida', (world) => {
  assert.ok(typeof world.lastHint === 'string' && world.lastHint.length > 0);
});

Entonces('si solicito otra pista inmediatamente el Backend la rechaza', async (world) => {
  const res = await fetch(`${world.backendProc.baseUrl}/api/games/match/hint`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ gameId: world.gameId, match: world.match }),
  });
  const data = await res.json();
  assert.equal(data.hint, null);
});

Cuando(
  'comparo por HTTP una evaluación inicial de {int}/{int} con puntajes {string} y final {int}/{int} con {string}',
  async (world, ownA, totalA, ratingsA, ownB, totalB, ratingsB) => {
    const parse = s => s.split(',').map(n => Number(n.trim()));
    const res = await fetch(`${world.backendProc.baseUrl}/api/registros/compare`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        initial: { own: ownA, total: totalA, ratings: parse(ratingsA) },
        final: { own: ownB, total: totalB, ratings: parse(ratingsB) },
      }),
    });
    world.resStatus = res.status;
    world.resBody = await res.json();
  }
);

Entonces('el resultado HTTP indica una mejora de {int} puntos y {int} por ciento', (world, points, percentage) => {
  assert.equal(world.resStatus, 200);
  assert.deepEqual(world.resBody.comparison, { points, percentage });
});

Cuando('envío una copia de respaldo con formato inválido al Backend', async (world) => {
  const res = await fetch(`${world.backendProc.baseUrl}/api/registros/validate-backup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mediciones: [] }),
  });
  world.resStatus = res.status;
  world.resBody = await res.json();
});

Entonces('el Backend responde con código {int} indicando respaldo inválido', (world, code) => {
  assert.equal(world.resStatus, code);
  assert.equal(world.resBody.valid, false);
});
