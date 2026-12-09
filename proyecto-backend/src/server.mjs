import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { cases, replyTo, topicReply, topics } from './knowledge.mjs';
import {
  advanceLogicRound,
  logicGames,
  newLogicMatch,
  solveLogicRound,
  useLogicHint,
} from './games.mjs';
import { compare, validateBackup, validateRecord } from './registros.mjs';

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, User-Agent, X-Client-Platform',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

async function readJsonBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    const err = new Error('El cuerpo de la solicitud no es JSON válido.');
    err.statusCode = 400;
    throw err;
  }
}

export function createAppServer() {
  return http.createServer(async (req, res) => {
    const method = req.method || 'GET';
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = url.pathname;

    if (method === 'OPTIONS') {
      sendJson(res, 204, {});
      return;
    }

    try {
      if (method === 'GET' && pathname === '/api/health') {
        sendJson(res, 200, {
          status: 'ok',
          service: 'ia-con-criterio-backend',
          version: '3.0.0',
          userAgent: req.headers['user-agent'] || 'unknown',
        });
        return;
      }

      if (method === 'GET' && pathname === '/api/knowledge/topics') {
        sendJson(res, 200, {
          topics: Object.keys(topics),
          casesCount: cases.length,
        });
        return;
      }

      if (method === 'POST' && pathname === '/api/knowledge/reply') {
        const body = await readJsonBody(req);
        if (body.topicId) {
          if (!topics[body.topicId]) {
            sendJson(res, 404, { error: `Tema no encontrado: ${body.topicId}` });
            return;
          }
          sendJson(res, 200, topicReply(body.topicId, body.mode));
          return;
        }
        if (typeof body.question !== 'string' || !body.question.trim()) {
          sendJson(res, 400, { error: 'Debes enviar una pregunta válida en "question".' });
          return;
        }
        sendJson(res, 200, replyTo(body.question, body.lastTopic));
        return;
      }

      if (method === 'GET' && pathname === '/api/games') {
        sendJson(res, 200, {
          games: logicGames.map(g => ({
            id: g.id,
            title: g.title,
            roundsCount: g.rounds.length,
          })),
          totalRounds: logicGames.flatMap(g => g.rounds).length,
        });
        return;
      }

      if (method === 'POST' && pathname === '/api/games/match/new') {
        sendJson(res, 200, { match: newLogicMatch() });
        return;
      }

      if (method === 'POST' && pathname === '/api/games/match/hint') {
        const body = await readJsonBody(req);
        const game = logicGames.find(g => g.id === body.gameId) || logicGames[0];
        const match = { ...newLogicMatch(), ...(body.match || {}) };
        const hint = useLogicHint(match, game);
        sendJson(res, 200, { hint, match });
        return;
      }

      if (method === 'POST' && pathname === '/api/games/match/solve') {
        const body = await readJsonBody(req);
        const match = { ...newLogicMatch(), ...(body.match || {}) };
        solveLogicRound(match);
        sendJson(res, 200, { match });
        return;
      }

      if (method === 'POST' && pathname === '/api/games/match/advance') {
        const body = await readJsonBody(req);
        const match = { ...newLogicMatch(), ...(body.match || {}) };
        advanceLogicRound(match);
        sendJson(res, 200, { match });
        return;
      }

      if (method === 'POST' && pathname === '/api/registros/compare') {
        const body = await readJsonBody(req);
        const result = compare(body.initial ?? null, body.final ?? null);
        sendJson(res, 200, { comparison: result });
        return;
      }

      if (method === 'POST' && pathname === '/api/registros/validate-record') {
        const body = await readJsonBody(req);
        try {
          validateRecord(body.table, body.record);
          sendJson(res, 200, { valid: true });
        } catch (err) {
          sendJson(res, 400, { valid: false, error: err.message });
        }
        return;
      }

      if (method === 'POST' && pathname === '/api/registros/validate-backup') {
        const body = await readJsonBody(req);
        try {
          const validated = validateBackup(body);
          sendJson(res, 200, {
            valid: true,
            counts: {
              goals: validated.goals.length,
              entries: validated.entries.length,
              assessments: validated.assessments.length,
            },
          });
        } catch (err) {
          sendJson(res, 400, { valid: false, error: err.message });
        }
        return;
      }

      sendJson(res, 404, { error: `Ruta no encontrada: ${method} ${pathname}` });
    } catch (err) {
      sendJson(res, err.statusCode || 500, { error: err.message || 'Error interno del servidor.' });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 3001);
  const host = process.env.HOST || '127.0.0.1';
  const server = createAppServer();
  server.listen(port, host, () => {
    console.log(`Backend IA con Criterio escuchando en http://${host}:${port}`);
  });
}
