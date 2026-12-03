import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3000);
const DAILY_LIMIT = Math.max(1, Number(process.env.DAILY_LIMIT || 5));
const API_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

if (!API_KEY) {
  console.error('Missing GEMINI_API_KEY. Copy .env.example to .env and add your key.');
  process.exit(1);
}

const dataDir = path.join(__dirname, 'data');
fs.mkdirSync(dataDir, { recursive: true });
const db = new Database(path.join(dataDir, 'orvyn.db'));
db.pragma('journal_mode = WAL');
db.exec(`
  CREATE TABLE IF NOT EXISTS usage (
    guest_id TEXT NOT NULL,
    usage_date TEXT NOT NULL,
    count INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (guest_id, usage_date)
  )
`);

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '32kb' }));
app.use(express.static(path.join(__dirname, 'public')));

function getGuestId(req, res) {
  let id = req.cookies?.orvyn_guest;
  // Cookie parser is intentionally avoided; parse the small cookie manually.
  const cookie = req.headers.cookie || '';
  const match = cookie.match(/(?:^|;\s*)orvyn_guest=([a-f0-9-]{36})/i);
  id = match?.[1];
  if (!id) {
    id = crypto.randomUUID();
    res.setHeader('Set-Cookie', `orvyn_guest=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000`);
  }
  return id;
}

function todayKey() {
  // Daily quota resets at UTC midnight.
  return new Date().toISOString().slice(0, 10);
}

const usageQuery = db.prepare('SELECT count FROM usage WHERE guest_id = ? AND usage_date = ?');
const incrementUsage = db.prepare(`
  INSERT INTO usage (guest_id, usage_date, count) VALUES (?, ?, 1)
  ON CONFLICT(guest_id, usage_date) DO UPDATE SET count = count + 1
`);

app.get('/api/usage', (req, res) => {
  const guest = getGuestId(req, res);
  const row = usageQuery.get(guest, todayKey());
  const used = row?.count || 0;
  res.json({ used, limit: DAILY_LIMIT, remaining: Math.max(0, DAILY_LIMIT - used), resetsAt: '00:00 UTC' });
});

app.post('/api/chat', async (req, res) => {
  const guest = getGuestId(req, res);
  const message = String(req.body?.message || '').trim();
  const history = Array.isArray(req.body?.history) ? req.body.history.slice(-10) : [];

  if (!message) return res.status(400).json({ error: 'Write a message first.' });
  if (message.length > 4000) return res.status(400).json({ error: 'Message is too long. Keep it under 4,000 characters.' });

  const row = usageQuery.get(guest, todayKey());
  const used = row?.count || 0;
  if (used >= DAILY_LIMIT) {
    return res.status(429).json({ error: 'You have used today’s free messages. Your trial resets at 00:00 UTC.', used, limit: DAILY_LIMIT });
  }

  // Count only accepted requests. Failed upstream requests are not charged.
  const contents = [];
  for (const item of history) {
    if (!item || !['user', 'model'].includes(item.role) || typeof item.text !== 'string') continue;
    contents.push({ role: item.role, parts: [{ text: item.text.slice(0, 4000) }] });
  }
  contents.push({ role: 'user', parts: [{ text: message }] });

  const systemInstruction = `You are Orvyn, an AI assistant by Andronex Studio, founded by Sourav Narayan.
Be accurate, direct, helpful, emotionally intelligent, and lightly witty when appropriate.
Adapt naturally to the user's language, including Hinglish. Do not blindly agree; correct mistakes respectfully.
For simple questions, be concise. For complex questions, explain clearly with useful structure.
Never claim to have browsed the web, accessed files, or performed actions unless a tool actually did so.
Core principle: Understand → Verify → Reason → Answer → Personalize.`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': API_KEY
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents,
          generationConfig: { temperature: 0.75, maxOutputTokens: 1200 }
        })
      }
    );

    const data = await response.json();
    if (!response.ok) {
      const detail = data?.error?.message || `Gemini request failed (${response.status}).`;
      return res.status(502).json({ error: detail });
    }

    const answer = data?.candidates?.[0]?.content?.parts
      ?.map(part => part.text || '')
      .join('')
      .trim();

    if (!answer) return res.status(502).json({ error: 'Orvyn could not generate a response. Try again.' });

    incrementUsage.run(guest, todayKey());
    const latest = usageQuery.get(guest, todayKey())?.count || 0;
    return res.json({ answer, used: latest, limit: DAILY_LIMIT, remaining: Math.max(0, DAILY_LIMIT - latest) });
  } catch (error) {
    console.error('Gemini error:', error.message);
    return res.status(502).json({ error: 'Could not reach the AI service. Please try again shortly.' });
  }
});

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'Orvyn Mini Web' }));

app.listen(PORT, () => console.log(`Orvyn Mini Web running on http://localhost:${PORT}`));
