// Minimal stateless serverless proxy for Gemini API (keeps GEMINI_API_KEY server-side).
// Compatible with Vercel / Netlify / standard Node HTTP handlers.
// Set GEMINI_API_KEY in your deployment environment variables (.env locally, never committed).

const rateBuckets = new Map();
const MAX_REQ_PER_MIN = 20;

function isRateLimited(ip) {
  const now = Date.now();
  const hits = (rateBuckets.get(ip) || []).filter((ts) => now - ts < 60_000);
  if (hits.length >= MAX_REQ_PER_MIN) return true;
  hits.push(now);
  rateBuckets.set(ip, hits);
  return false;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const clientIp = String(req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
  if (isRateLimited(clientIp)) {
    res.status(429).json({ error: 'Rate limit exceeded. Please wait a minute before retrying.' });
    return;
  }

  const apiKeys = [
    process.env.GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_2,
    process.env.GEMINI_API_KEY_3,
    process.env.GEMINI_API_KEY_4,
    process.env.GEMINI_API_KEY_5,
    process.env.GEMINI_API_KEY_6,
    process.env.GEMINI_API_KEY_7,
    process.env.GEMINI_API_KEY_8,
    process.env.GEMINI_API_KEY_9,
  ].filter(Boolean);
  if (apiKeys.length === 0) {
    res.status(503).json({
      error: 'Server GEMINI_API_KEY is not configured. Use the API key button in the UI to supply your own key.',
    });
    return;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const allowedModels = new Set([
      'gemini-3.5-flash-lite',
      'gemini-3.5-flash',
      'gemini-flash-latest',
      'gemini-flash-lite-latest',
      'gemini-3.1-flash-lite',
      'gemini-2.5-flash',
      'gemini-2.5-flash-lite',
      'gemini-2.5-pro',
    ]);
    const preferred = allowedModels.has(body?.model) ? body.model : 'gemini-3.5-flash-lite';
    const candidates = Array.from(
      new Set([preferred, 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-flash-lite-latest']),
    );

    let lastStatus = 502;
    let lastText = '';
    for (const model of candidates) {
      for (const apiKey of apiKeys) {
        const upstream = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body?.payload || {}),
          },
        );
        lastStatus = upstream.status;
        lastText = await upstream.text();
        if (upstream.ok) {
          res.status(200).setHeader('Content-Type', 'application/json').send(lastText);
          return;
        }
        // Try next model on 404; try next key on 429/503
        if (upstream.status === 404) break;
        if (![429, 503].includes(upstream.status)) {
          res.status(lastStatus).setHeader('Content-Type', 'application/json').send(lastText);
          return;
        }
      }
    }
    res.status(lastStatus).setHeader('Content-Type', 'application/json').send(lastText);
  } catch (err) {
    res.status(500).json({ error: String(err?.message || err) });
  }
}
