import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function loadRootEnv(): Record<string, string> {
  const envPath = path.resolve(__dirname, '../.env');
  if (!fs.existsSync(envPath)) return {};
  const entries: [string, string][] = [];
  for (const rawLine of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || !line.includes('=')) continue;
    const eq = line.indexOf('=');
    const key = line.slice(0, eq).trim();
    const val = line
      .slice(eq + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
    if (key && val) entries.push([key, val]);
  }
  return Object.fromEntries(entries);
}

function localGeminiProxyPlugin(): Plugin {
  return {
    name: 'diffgate-local-gemini-proxy',
    configureServer(server) {
      server.middlewares.use('/api/gemini', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }
        try {
          const chunks: Buffer[] = [];
          for await (const chunk of req) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          }
          const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
          const env = { ...loadRootEnv(), ...process.env };
          const keys = [
            env.GEMINI_API_KEY,
            env.GEMINI_API_KEY_2,
            env.GEMINI_API_KEY_3,
            env.GEMINI_API_KEY_4,
            env.GEMINI_API_KEY_5,
            env.GEMINI_API_KEY_6,
            env.GEMINI_API_KEY_7,
            env.GEMINI_API_KEY_8,
            env.GEMINI_API_KEY_9,
          ].filter((k): k is string => Boolean(k && !k.includes('your_gemini_api_key')));

          if (keys.length === 0) {
            res.statusCode = 503;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'No GEMINI_API_KEY found in .env.' }));
            return;
          }

          const preferred = typeof body?.model === 'string' && body.model.trim()
            ? body.model.trim()
            : 'gemini-3.5-flash-lite';
          const models = Array.from(
            new Set([preferred, 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-flash-lite-latest']),
          );

          let lastStatus = 502;
          let lastText = '';
          for (const model of models) {
            for (const apiKey of keys) {
              const upstream = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
                {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(body?.payload || {}),
                },
              );
              lastStatus = upstream.status;
              lastText = await upstream.text();
              if (upstream.ok) {
                res.statusCode = 200;
                res.setHeader('Content-Type', 'application/json');
                res.end(lastText);
                return;
              }
              if (upstream.status === 404) break;
              if (![429, 503].includes(upstream.status)) {
                res.statusCode = lastStatus;
                res.setHeader('Content-Type', 'application/json');
                res.end(lastText);
                return;
              }
            }
          }
          res.statusCode = lastStatus;
          res.setHeader('Content-Type', 'application/json');
          res.end(lastText);
        } catch (err: any) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: String(err?.message || err) }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localGeminiProxyPlugin()],
  server: {
    port: 5173,
  },
  worker: {
    format: 'es',
  },
});
