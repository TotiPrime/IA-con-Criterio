import { spawn } from 'node:child_process';
import net from 'node:net';

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function waitForHealth(url, timeoutMs = 5000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // servidor iniciando
    }
    await new Promise(r => setTimeout(r, 80));
  }
  throw new Error(`El servicio no respondió a tiempo en ${url}`);
}

export async function startBlackBoxService(scriptPath, healthPath) {
  const port = await getFreePort();
  const child = spawn(process.execPath, [scriptPath], {
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await waitForHealth(`${baseUrl}${healthPath}`);
  } catch (err) {
    child.kill('SIGTERM');
    throw err;
  }

  return {
    baseUrl,
    port,
    async stop() {
      if (child.killed) return;
      child.kill('SIGTERM');
      await new Promise(resolve => {
        child.once('exit', resolve);
        setTimeout(resolve, 1000);
      });
    },
  };
}
