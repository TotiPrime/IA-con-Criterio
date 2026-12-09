import test from 'node:test';
import assert from 'node:assert/strict';
import { startBlackBoxService } from '../../helpers/process-runner.mjs';

test('[Caja Negra · Backend] salud del servidor, asistente por reglas y manejo de entradas inválidas', async () => {
  const backend = await startBlackBoxService('proyecto-backend/src/server.mjs', '/api/health');
  try {
    const healthRes = await fetch(`${backend.baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.status, 'ok');

    // Partición válida: consulta conocida
    const planRes = await fetch(`${backend.baseUrl}/api/knowledge/reply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Quiero un plan de 7 días para usar menos IA' }),
    });
    assert.equal(planRes.status, 200);
    const plan = await planRes.json();
    assert.equal(plan.id, 'plan');

    // Seguimiento con contexto
    const followRes = await fetch(`${backend.baseUrl}/api/knowledge/reply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Dame un ejemplo', lastTopic: 'plan' }),
    });
    assert.equal(followRes.status, 200);
    const follow = await followRes.json();
    assert.ok(follow.answer.length > 20);

    // Partición inválida: pregunta vacía
    const emptyRes = await fetch(`${backend.baseUrl}/api/knowledge/reply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: '   ' }),
    });
    assert.equal(emptyRes.status, 400);

    // Ruta inexistente
    const notFoundRes = await fetch(`${backend.baseUrl}/api/inexistente`);
    assert.equal(notFoundRes.status, 404);
  } finally {
    await backend.stop();
  }
});

test('[Caja Negra · Backend] flujo completo de pistas y puntaje en juegos de lógica vía HTTP', async () => {
  const backend = await startBlackBoxService('proyecto-backend/src/server.mjs', '/api/health');
  try {
    const gamesRes = await fetch(`${backend.baseUrl}/api/games`);
    assert.equal(gamesRes.status, 200);
    const catalog = await gamesRes.json();
    assert.equal(catalog.games.length, 3);
    assert.equal(catalog.totalRounds, 9);

    const gameId = catalog.games[0].id;
    let { match } = await (await fetch(`${backend.baseUrl}/api/games/match/new`, { method: 'POST' })).json();

    // Sin intento previo -> no entrega pista
    const noTry = await (
      await fetch(`${backend.baseUrl}/api/games/match/hint`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gameId, match }),
      })
    ).json();
    assert.equal(noTry.hint, null);

    // Con intento previo -> entrega 1 pista y bloquea la segunda
    match.tried = true;
    const firstHint = await (
      await fetch(`${backend.baseUrl}/api/games/match/hint`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gameId, match }),
      })
    ).json();
    assert.ok(typeof firstHint.hint === 'string' && firstHint.hint.length > 0);
    match = firstHint.match;

    const secondHint = await (
      await fetch(`${backend.baseUrl}/api/games/match/hint`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gameId, match }),
      })
    ).json();
    assert.equal(secondHint.hint, null);
  } finally {
    await backend.stop();
  }
});

test('[Caja Negra · Backend] comparación de evaluaciones y rechazo de respaldos inválidos vía HTTP', async () => {
  const backend = await startBlackBoxService('proyecto-backend/src/server.mjs', '/api/health');
  try {
    const compareRes = await fetch(`${backend.baseUrl}/api/registros/compare`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        initial: { own: 1, total: 4, ratings: [1, 0, 0] },
        final: { own: 3, total: 4, ratings: [2, 2, 2] },
      }),
    });
    assert.equal(compareRes.status, 200);
    assert.deepEqual((await compareRes.json()).comparison, { points: 5, percentage: 50 });

    const validRecord = {
      id: 'A/Inicial',
      rev: 1,
      team: 'A',
      phase: 'Inicial',
      work: 'Caso',
      area: 'Diseño',
      total: 2,
      own: 1,
      ratings: [0, 1, 2],
      created: new Date().toISOString(),
    };
    const okBackupRes = await fetch(`${backend.baseUrl}/api/registros/validate-backup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ format: 'ia-con-criterio/1', goals: [], entries: [], assessments: [validRecord] }),
    });
    assert.equal(okBackupRes.status, 200);
    assert.equal((await okBackupRes.json()).valid, true);

    const badBackupRes = await fetch(`${backend.baseUrl}/api/registros/validate-backup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mediciones: [] }),
    });
    assert.equal(badBackupRes.status, 400);
    assert.equal((await badBackupRes.json()).valid, false);
  } finally {
    await backend.stop();
  }
});
