import { fileURLToPath } from 'node:url';
import express from 'express';
import { readFile, writeFile } from 'node:fs/promises';

const app = express();
const file = name => new URL(`./data/${name}.json`, import.meta.url);
const read = async name => {
  try { return JSON.parse(await readFile(file(name), 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return []; throw e; }
};
app.use(express.json({ limit: '10kb' }));
app.use(express.static(fileURLToPath(new URL('./public', import.meta.url))));

app.get('/api/projects', async (req, res) => res.json(await read('projects')));

const hits = new Map();
let queue = Promise.resolve(); // one write at a time, so no message is lost
app.post('/api/contact', async (req, res) => {
  const { name = '', email = '', message = '', website = '' } = req.body ?? {};
  if (website) return res.json({ ok: true }); // spam trap
  if (![name, email, message].every(v => typeof v === 'string' && v.trim()) ||
      !/^\S+@\S+\.\S+$/.test(email) || message.length > 3000)
    return res.status(400).json({ error: 'Enter your name, a valid email and a message.' });
  const recent = (hits.get(req.ip) ?? []).filter(t => Date.now() - t < 600000);
  if (recent.length >= 5) return res.status(429).json({ error: 'Too many messages. Try again in 10 minutes.' });
  hits.set(req.ip, [...recent, Date.now()]);
  const save = queue.then(async () => {
    const all = await read('messages');
    all.push({ name, email, message, date: new Date().toISOString() });
    await writeFile(file('messages'), JSON.stringify(all, null, 2));
  });
  queue = save.catch(() => {});
  await save;
  res.json({ ok: true });
});

app.get('/api/messages', async (req, res) => {
  const key = process.env.ADMIN_KEY;
  if (!key || req.get('x-admin-key') !== key) return res.status(401).json({ error: 'Wrong key.' });
  res.json(await read('messages'));
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`http://localhost:${port}`));
