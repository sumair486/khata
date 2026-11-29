// Vercel serverless function: photo of a handwritten ledger page -> structured entries
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(500).json({ error: 'ANTHROPIC_API_KEY is not set on the server.' });
  const { image, mediaType = 'image/jpeg' } = req.body || {};
  if (!image) return res.status(400).json({ error: 'No image received.' });

  const prompt = `This is a photo of a handwritten shop credit ledger (khata / udhaar notebook). Text may be in English, Urdu, Pashto, Hindi or mixed.
Extract every line as an entry. Return ONLY JSON, no other text:
{"entries":[{"name":"customer name","amount":number,"type":"credit"|"payment","date":"YYYY-MM-DD or empty","note":"items or remark, short"}]}
Rules: "credit" = customer took goods on credit (udhaar). "payment" = customer paid money back (jama / wasooli). Amounts are plain numbers. Keep names as written. Skip lines you cannot read instead of guessing.`;

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6',
        max_tokens: 2000,
        messages: [{ role: 'user', content: [
          { type: 'image', source: { type: 'base64', media_type: mediaType, data: image } },
          { type: 'text', text: prompt }
        ] }]
      })
    });
    const data = await r.json();
    if (!r.ok) return res.status(502).json({ error: data?.error?.message || 'AI request failed.' });
    const text = (data.content || []).map(b => b.text || '').join('');
    const parsed = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    const entries = (parsed.entries || [])
      .map(e => ({ name: String(e.name || '').trim(), amount: Number(e.amount) || 0,
        type: e.type === 'payment' ? 'payment' : 'credit', date: String(e.date || ''), note: String(e.note || '') }))
      .filter(e => e.name && e.amount > 0);
    return res.status(200).json({ entries });
  } catch (err) {
    return res.status(500).json({ error: 'Could not read this page. Try a clearer, well-lit photo.' });
  }
}
