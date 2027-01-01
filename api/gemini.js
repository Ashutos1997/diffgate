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

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(503).json({
      error: 'Server GEMINI_API_KEY is not configured. Use the API Key button in the UI to supply your own key.',
    });
    return;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const allowedModels = new Set([
      'gemini-2.5-flash',
      'gemini-2.5-flash-lite',
      'gemini-2.5-pro',
      'gemini-3.5-flash-lite',
      'gemini-3.5-flash',
      'gemini-2.0-flash',
    ]);
    const preferred = allowedModels.has(body?.model) ? body.model : 'gemini-2.5-flash';
    const candidates = Array.from(
      new Set([preferred, 'gemini-2.5-flash-lite', 'gemini-3.5-flash-lite', 'gemini-2.5-flash']),
    );

    let lastStatus = 502;
    let lastText = '';
    for (const model of candidates) {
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
      // Retry on transient overload / rate limits / unavailable model
      if (![429, 503, 404].includes(upstream.status)) break;
    }
    res.status(lastStatus).setHeader('Content-Type', 'application/json').send(lastText);
  } catch (err) {
    res.status(500).json({ error: String(err?.message || err) });
  }
}
