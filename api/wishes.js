import { createHash } from 'node:crypto';

// Vercel may put a custom prefix before these names, so match on the ending.
const urlName = Object.keys(process.env).find((k) => /(KV_REST_API_URL|REDIS_REST_URL)$/.test(k) && process.env[k]);
const URL_ = urlName && process.env[urlName];
const TOKEN = urlName && process.env[urlName.replace(/URL$/, 'TOKEN')];
// Each invitation keeps its own list of wishes
const KEYS = { housewarming: 'housewarming:wishes', reception: 'reception:wishes', sunday: 'sunday:wishes' };
const MAX_PER_HOUR = 5;

async function redis(...command) {
  const r = await fetch(URL_, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
  });
  const data = await r.json();
  if (!r.ok || data.error) throw new Error(data.error || `Redis ${r.status}`);
  return data.result;
}

const clean = (v) => (typeof v === 'string' ? v.trim() : '');

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!URL_ || !TOKEN) return res.status(503).json({ error: 'Wishes are not connected yet.' });
  const event = new URLSearchParams(String(req.url).split('?')[1]).get('event') || 'housewarming';
  const KEY = Object.hasOwn(KEYS, event) ? KEYS[event] : null;
  if (!KEY) return res.status(400).json({ error: 'Unknown event.' });
  try {
    if (req.method === 'GET') {
      const rows = await redis('LRANGE', KEY, 0, 199);
      return res.status(200).json({ wishes: rows.map((r) => JSON.parse(r)) });
    }
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      return res.status(405).json({ error: 'Method not allowed.' });
    }
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const name = clean(body.name);
    const message = clean(body.message);
    if (!name || !message || name.length > 60 || message.length > 500) {
      return res.status(400).json({ error: 'Please enter your name and a message of up to 500 characters.' });
    }
    if (clean(body.website)) return res.status(200).json({ ok: true }); // bots fill the hidden field

    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    const limitKey = `housewarming:limit:${createHash('sha256').update(ip).digest('hex').slice(0, 24)}`;
    await redis('SET', limitKey, 0, 'EX', 3600, 'NX');
    if ((await redis('INCR', limitKey)) > MAX_PER_HOUR) {
      return res.status(429).json({ error: 'Thank you! Please try again a little later.' });
    }
    const wish = { name, message, at: new Date().toISOString() };
    await redis('LPUSH', KEY, JSON.stringify(wish));
    return res.status(201).json({ wish });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
}
