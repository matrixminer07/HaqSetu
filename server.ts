import 'dotenv/config';
import express from 'express';
import { spawn, type ChildProcess } from 'child_process';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HAQSETU_DIR = path.join(__dirname, 'haqsetu-v5');
const PORT = Number(process.env.PORT) || 3000;

function findFreePort(startPort: number): Promise<number> {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.unref();
    server.on('error', () => resolve(findFreePort(startPort + 1)));
    server.listen(startPort, '127.0.0.1', () => {
      server.close(() => resolve(startPort));
    });
  });
}

async function waitForBackend(url: string, timeoutMs = 10000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${url}/health`);
      if (res.ok) return;
    } catch {
      // retry until ready
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('HaqSetu Python backend did not start in time');
}

async function main() {
  const pyPort = await findFreePort(8050);
  const pyBase = `http://127.0.0.1:${pyPort}`;

  const pyProc: ChildProcess = spawn('python3', ['src/app.py'], {
    cwd: HAQSETU_DIR,
    env: { ...process.env, PORT: String(pyPort) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  pyProc.stdout?.on('data', (chunk) => process.stdout.write(`[haqsetu-py] ${chunk}`));
  pyProc.stderr?.on('data', (chunk) => process.stderr.write(`[haqsetu-py] ${chunk}`));

  const cleanup = () => {
    if (!pyProc.killed) {
      pyProc.kill('SIGTERM');
    }
  };
  process.on('SIGINT', () => { cleanup(); process.exit(0); });
  process.on('SIGTERM', () => { cleanup(); process.exit(0); });
  process.on('exit', cleanup);

  await waitForBackend(pyBase);

  const app = express();
  app.use(express.raw({ type: '*/*', limit: '64kb' }));

  app.all('*', async (req, res) => {
    try {
      const targetUrl = `${pyBase}${req.originalUrl}`;
      const headers: Record<string, string> = {};
      if (req.headers['content-type']) {
        headers['content-type'] = String(req.headers['content-type']);
      }
      const hasBody = req.method !== 'GET' && req.method !== 'HEAD' && Buffer.isBuffer(req.body) && req.body.length > 0;
      const upstream = await fetch(targetUrl, {
        method: req.method,
        headers,
        body: hasBody ? req.body : undefined,
      });
      res.status(upstream.status);
      const ct = upstream.headers.get('content-type');
      if (ct) res.setHeader('Content-Type', ct);
      const cc = upstream.headers.get('cache-control');
      if (cc) res.setHeader('Cache-Control', cc);
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.send(buf);
    } catch (err) {
      res.status(502).json({ error: 'HaqSetu backend unavailable' });
    }
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HaqSetu V5 preview server listening on http://0.0.0.0:${PORT} -> ${pyBase}`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
