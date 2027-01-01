// Minimal stateless serverless proxy for Gemini API (keeps GEMINI_API_KEY server-side).
// Compatible with Vercel / Netlify / standard Node HTTP handlers.
// Set GEMINI_API_KEY in your deployment environment variables (.env locally, never committed).

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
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
    const allowedModels = new Set(['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash']);
    const model = allowedModels.has(body?.model) ? body.model : 'gemini-2.5-flash';
    const upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body?.payload || {}),
      },
    );
    const text = await upstream.text();
    res.status(upstream.status).setHeader('Content-Type', 'application/json').send(text);
  } catch (err) {
    res.status(500).json({ error: String(err?.message || err) });
  }
}
