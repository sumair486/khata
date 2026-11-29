# Khata Scan
Photo of a handwritten ledger -> digital khata -> WhatsApp payment reminders. Free to run.

## Deploy to Vercel (free)
1. Get a free key at https://aistudio.google.com/apikey (no credit card).
2. Push this folder to GitHub and import it in vercel.com (or run `npx vercel` inside it).
3. In Vercel: Project Settings -> Environment Variables -> add `GEMINI_API_KEY`. Redeploy.
4. Optional: add `GEMINI_MODEL` if Google renames or retires the default model (`gemini-2.5-flash`).
