// Vercel serverless function: photo of a handwritten ledger -> structured entries
// Uses the Google Gemini API (free tier). Key: GEMINI_API_KEY. Optional: GEMINI_MODEL.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: 'GEMINI_API_KEY is not set on the server.' });
  const { image, mediaType = 'image/jpeg' } = req.body || {};
  if (!image) return res.status(400).json({ error: 'No image received.' });

  const prompt = `This is a photo of a handwritten shop credit ledger (khata / udhaar notebook). Text may be in English, Urdu, Pashto, Hindi or mixed.
Extract every line as an entry. Return ONLY JSON in this shape:
{"entries":[{"name":"customer name","amount":number,"type":"credit"|"payment","date":"YYYY-MM-DD or empty","note":"items or remark, short"}]}
Rules: "credit" = customer took goods on credit (udhaar). "payment" = customer paid money back (jama / wasooli). Amounts are plain numbers. Keep names as written. Skip lines you cannot read instead of guessing.`;

  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ parts: [{ inline_data: { mime_type: mediaType, data: image } }, { text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0 }
      })
    });
    const data = await r.json();
    if (r.status === 429) return res.status(429).json({ error: 'Free daily limit reached. Try again later.' });
    if (!r.ok) return res.status(502).json({ error: data?.error?.message || 'AI request failed.' });
    const text = (data.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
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
