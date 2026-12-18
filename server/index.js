import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const SECRET = process.env.JWT_SECRET || 'dev-secret';
// Backgrounds: any <name>-bg.<ext> file in server/backgrounds is picked up automatically (see README.txt there).
const BG_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'backgrounds');
fs.mkdirSync(BG_DIR, { recursive: true });
const KIND = { jpg: 'image', jpeg: 'image', png: 'image', webp: 'image', avif: 'image', gif: 'image', mp4: 'video', webm: 'video' };
const backgrounds = () => {
  let cfg = {}; try { cfg = JSON.parse(fs.readFileSync(path.join(BG_DIR, 'config.json'), 'utf8')); } catch {}
  const list = fs.readdirSync(BG_DIR).map(f => f.match(/^(.+)-bg\.(\w+)$/i)).filter(m => m && KIND[m[2].toLowerCase()]).map(m => {
    const id = m[1].toLowerCase(), num = id.match(/(\d+)$/), n = id === 'default' ? 0 : num ? +num[1] : 99;
    return { id, type: KIND[m[2].toLowerCase()], url: '/backgrounds/' + encodeURIComponent(m[0]), n,
      name: cfg[id]?.name || (id === 'default' ? 'Default' : id.replace(/^(\D)(\D*?)-?(\d+)$/, (_, a, b, c) => `${a.toUpperCase()}${b} ${c}`)),
      price: id === 'default' ? 0 : cfg[id]?.price ?? (num ? 100 * (n - 1) : 100) };
  }).sort((a, b) => a.n - b.n || a.id.localeCompare(b.id));
  return [...new Map(list.map(b => [b.id, b])).values()];
};
const CONTACT_TYPES = ['WhatsApp', 'Phone', 'Telegram', 'Messenger', 'Facebook', 'Instagram', 'Email', 'Other'];
const LEAGUES = [{ id: 'bronze', name: 'Bronze', min: 0 }, { id: 'silver', name: 'Silver', min: 20 }, { id: 'gold', name: 'Gold', min: 50 },
  { id: 'platinum', name: 'Platinum', min: 100 }, { id: 'diamond', name: 'Diamond', min: 150 }]; // min = focused hours in the month
const leagueOf = secs => [...LEAGUES].reverse().find(l => secs >= l.min * 3600) || LEAGUES[0];
const monthStart = () => { const d = new Date(Date.now() + 6 * 36e5); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - 6 * 36e5); };
const monthEnd = () => { const d = new Date(Date.now() + 6 * 36e5); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) - 6 * 36e5); };
const COIN_RATE = { self: 1, class: 0.5 };                        // coins per minute
const MAX_SESSION = 12 * 3600;
// Syllabus lives in ../shared/syllabus.json (shared with the client).
const DATA = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'shared', 'syllabus.json'), 'utf8'));
const SIZES = Object.fromEntries(DATA.subjects.map(s => [s.id, s.ch.length]));
const LEVELS = ['SSC', 'HSC'], GROUPS = ['science', 'commerce', 'arts'];
const subjectsOf = u => DATA.subjects.filter(s => s.level === (u.level || 'HSC') && s.groups.includes(u.group || 'science')).map(s => s.id);
const partsOf = x => (x?.p ? x.p.filter(Boolean).length : x?.d ? 4 : 0); // 4 parts: concepts, book, MCQ, CQ
const calcPct = (p, R, ids) => {
  let t = 0, d = 0;
  for (const id of ids) for (let i = 0; i < SIZES[id]; i++) {
    const x = p[`${id}-${i}`], n = partsOf(x); t += 1 + R; d += n / 4;
    if (n === 4) for (let k = 0; k < R; k++) if (x.r?.[k]) d++;
  }
  return t ? (d / t) * 100 : 0;
};
const refresh = u => {
  const ids = subjectsOf(u);
  u.pct = calcPct(u.progress, u.revisions, ids);
  u.subjPct = Object.fromEntries(ids.map(id => [id, calcPct(u.progress, u.revisions, [id])]));
  u.markModified('subjPct');
};

const User = mongoose.model('User', new mongoose.Schema({
  name: String, college: String, batch: String,
  email: { type: String, unique: true, sparse: true }, hash: String,
  coins: { type: Number, default: 0 },
  owned: { type: [String], default: ['default'] },
  theme: { type: String, default: 'default' },
  revisions: { type: Number, default: 3 },
  progress: { type: mongoose.Schema.Types.Mixed, default: {} },
  pct: { type: Number, default: 0 },
  subjPct: { type: mongoose.Schema.Types.Mixed, default: {} },
  avatar: String, avatarAt: { type: Number, default: 0 },
  level: { type: String, default: 'HSC' }, group: { type: String, default: 'science' },
  goal: { type: Number, default: 7200 }, toured: { type: Boolean, default: false },
  queue: { type: [String], default: [] },
  contacts: { type: [mongoose.Schema.Types.Mixed], default: [] }, contactsPublic: { type: Boolean, default: false },
  suggest: { type: Boolean, default: false },
  streak: { type: Number, default: 0 }, best: { type: Number, default: 0 },
  streakDay: String, dayKey: String, daySecs: { type: Number, default: 0 },
}, { minimize: false, timestamps: true }));

const Session = mongoose.model('Session', new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, index: true },
  type: { type: String, enum: ['self', 'class'] }, seconds: Number,
}, { timestamps: true }));

const sign = u => jwt.sign({ id: u.id }, SECRET, { expiresIn: '30d' });
const dk = (back = 0) => new Date(Date.now() + 6 * 36e5 - back * 864e5).toISOString().slice(0, 10); // day in Asia/Dhaka
const MIN_STREAK = 3600; // seconds studied in a day that keep the streak alive (1 hour)
const liveStreak = u => (u.streakDay === dk() || u.streakDay === dk(1) ? u.streak : 0);
const okImg = x => typeof x === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(x) && x.length < 300000;
const norm = x => (x || '').toLowerCase().replace(/\s+/g, ' ').trim();
const pub = u => ({ id: u.id, name: u.name, college: u.college, batch: u.batch, email: u.email,
  coins: u.coins, owned: u.owned, theme: u.theme, revisions: u.revisions, progress: u.progress, pct: u.pct, subjPct: u.subjPct,
  av: u.avatarAt || 0, suggest: !!u.suggest, streak: liveStreak(u), lit: u.streakDay === dk(),
  queue: u.queue || [], contacts: u.contacts || [], contactsPublic: !!u.contactsPublic,
  level: u.level || 'HSC', group: u.group || 'science', goal: u.goal || 7200, toured: !!u.toured });
const h = fn => (req, res) => fn(req, res).catch(e => res.status(400).json({ error: e.message }));
const auth = async (req, res, next) => {
  try {
    const { id } = jwt.verify((req.headers.authorization || '').slice(7), SECRET);
    req.user = await User.findById(id); if (!req.user) throw 0; next();
  } catch { res.status(401).json({ error: 'Please log in again' }); }
};

const app = express();
app.use(cors(), express.json({ limit: '400kb' }));

app.post('/api/auth/signup', h(async (req, res) => {
  const { name, college, batch, email, password } = req.body;
  if (![name, college, batch, email, password].every(Boolean)) throw new Error('Fill in every field');
  if (password.length < 6) throw new Error('Password needs at least 6 characters');
  if (await User.findOne({ email: email.toLowerCase() })) throw new Error('This email is already registered');
  const { avatar, suggest } = req.body;
  if (avatar && !okImg(avatar)) throw new Error('Photo is too large or not an image');
  const u = await User.create({ name, college, batch, email: email.toLowerCase(), hash: await bcrypt.hash(password, 10),
    suggest: !!suggest, level: LEVELS.includes(req.body.level) ? req.body.level : 'HSC', group: GROUPS.includes(req.body.group) ? req.body.group : 'science', ...(avatar ? { avatar, avatarAt: Date.now() } : {}) });
  res.json({ token: sign(u), user: pub(u) });
}));

app.post('/api/auth/login', h(async (req, res) => {
  const u = await User.findOne({ email: (req.body.email || '').toLowerCase() });
  if (!u?.hash || !(await bcrypt.compare(req.body.password || '', u.hash))) throw new Error('Wrong email or password');
  res.json({ token: sign(u), user: pub(u) });
}));

const gc = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
app.post('/api/auth/google', h(async (req, res) => {
  const t = await gc.verifyIdToken({ idToken: req.body.credential, audience: process.env.GOOGLE_CLIENT_ID });
  const p = t.getPayload();
  let u = await User.findOne({ email: p.email });
  if (!u) u = await User.create({ email: p.email, name: p.name, avatar: p.picture, avatarAt: p.picture ? Date.now() : 0 });
  else if (!u.avatar && p.picture) { u.avatar = p.picture; u.avatarAt = Date.now(); await u.save(); }
  res.json({ token: sign(u), user: pub(u) });
}));

app.get('/api/me', auth, (req, res) => res.json(pub(req.user)));

app.put('/api/me', auth, h(async (req, res) => {
  const { name, college, batch, revisions, suggest, avatar, contacts, contactsPublic, level, group, goal, toured } = req.body, u = req.user;
  if (name) u.name = name; if (college) u.college = college; if (batch) u.batch = batch;
  if (typeof suggest === 'boolean') u.suggest = suggest;
  let regroup = false;
  if (LEVELS.includes(level)) { u.level = level; regroup = true; }
  if (GROUPS.includes(group)) { u.group = group; regroup = true; }
  if (goal !== undefined) u.goal = Math.min(16 * 3600, Math.max(900, Math.floor(+goal || 7200)));
  if (typeof toured === 'boolean') u.toured = toured;
  if (regroup) refresh(u);
  if (typeof contactsPublic === 'boolean') u.contactsPublic = contactsPublic;
  if (Array.isArray(contacts)) u.contacts = contacts.filter(c => CONTACT_TYPES.includes(c?.type) && typeof c.value === 'string' && c.value.trim())
    .slice(0, 5).map(c => ({ type: c.type, value: c.value.trim().slice(0, 80) }));
  if (avatar) { if (!okImg(avatar)) throw new Error('Photo is too large or not an image'); u.avatar = avatar; u.avatarAt = Date.now(); }
  if (revisions !== undefined) { u.revisions = Math.min(3, Math.max(0, +revisions || 0)); refresh(u); }
  await u.save(); res.json(pub(u));
}));

app.post('/api/sessions', auth, h(async (req, res) => {
  const { type } = req.body; if (!COIN_RATE[type]) throw new Error('Unknown session type');
  const seconds = Math.min(MAX_SESSION, Math.max(0, Math.floor(+req.body.seconds || 0)));
  const gained = Math.floor((seconds / 60) * COIN_RATE[type]);
  await Session.create({ user: req.user._id, type, seconds });
  const u = req.user, day = dk();
  if (u.dayKey !== day) { u.dayKey = day; u.daySecs = 0; }
  u.daySecs += seconds;
  const was = u.streakDay === day;
  let extended = false;
  if (u.daySecs >= MIN_STREAK && u.streakDay !== day) {
    u.streak = u.streakDay === dk(1) ? u.streak + 1 : 1; u.streakDay = day; u.best = Math.max(u.best, u.streak); extended = true;
  }
  u.coins += gained; await u.save();
  res.json({ gained, user: pub(u), streak: { count: u.streak, extended, kept: was || extended, today: u.daySecs, goal: MIN_STREAK } });
}));

app.get('/api/sessions/stats', auth, h(async (req, res) => {
  const agg = async since => Object.fromEntries((await Session.aggregate([
    { $match: { user: req.user._id, createdAt: { $gte: new Date(since) } } },
    { $group: { _id: '$type', s: { $sum: '$seconds' } } }])).map(x => [x._id, x.s]));
  const { day, week, month } = req.query;
  res.json({ day: await agg(day), week: await agg(week), month: await agg(month) });
}));

app.put('/api/progress', auth, h(async (req, res) => {
  const { key } = req.body, [id, i] = String(key).split('-');
  if (!(SIZES[id] > +i)) throw new Error('Bad chapter');
  const p = [0, 1, 2, 3].map(n => !!req.body.p?.[n]), full = p.every(Boolean);
  req.user.progress = { ...req.user.progress, [key]: { p, r: [0, 1, 2].map(n => full && !!req.body.r?.[n]), d: full } };
  req.user.markModified('progress'); refresh(req.user); await req.user.save(); res.json({ ok: true, pct: req.user.pct });
}));

app.post('/api/shop/buy', auth, h(async (req, res) => {
  const bg = backgrounds().find(b => b.id === req.body.theme), u = req.user;
  if (!bg) throw new Error('Unknown background');
  if (bg.id === 'default' || u.owned.includes(bg.id)) throw new Error('You already own this');
  if (u.coins < bg.price) throw new Error('Not enough coins yet');
  u.coins -= bg.price; u.owned.push(bg.id); u.theme = bg.id; await u.save(); res.json(pub(u));
}));
app.post('/api/shop/use', auth, h(async (req, res) => {
  const id = req.body.theme;
  if (id !== 'default' && !req.user.owned.includes(id)) throw new Error('Buy this background first');
  req.user.theme = id; await req.user.save(); res.json(pub(req.user));
}));

const weekMap = async () => Object.fromEntries((await Session.aggregate([
  { $match: { type: 'self', createdAt: { $gte: new Date(Date.now() - 7 * 864e5) } } },
  { $group: { _id: '$user', s: { $sum: '$seconds' } } }])).map(x => [String(x._id), x.s]));
const monthMap = async () => Object.fromEntries((await Session.aggregate([
  { $match: { type: 'self', createdAt: { $gte: monthStart() } } },
  { $group: { _id: '$user', s: { $sum: '$seconds' } } }])).map(x => [String(x._id), x.s]));
const card = (u, w, m = {}) => ({ id: u.id, name: u.name, college: u.college, batch: u.batch, pct: u.pct || 0, week: w[u.id] || 0, av: u.avatarAt || 0, streak: liveStreak(u), lit: u.streakDay === dk(), month: m[u.id] || 0, league: leagueOf(m[u.id] || 0).id, level: u.level || 'HSC', group: u.group || 'science' });

app.get('/api/leaderboard', auth, h(async (req, res) => {
  const w = await weekMap(), m = await monthMap(), me = req.user, by = req.query.by === 'progress' ? 'progress' : 'month';
  const rows = (await User.find({ college: { $exists: true, $ne: '' } }))
    .filter(u => norm(u.batch) === norm(me.batch) && (u.group || 'science') === (me.group || 'science')).map(u => card(u, w, m));
  rows.sort((a, b) => (by === 'progress' ? b.pct - a.pct : b.month - a.month));
  const lf = by === 'month' ? LEAGUES.find(l => l.id === req.query.league)?.id : null, list = lf ? rows.filter(r => r.league === lf) : rows;
  const i = rows.findIndex(r => r.id === me.id), j = list.findIndex(r => r.id === me.id), secs = m[me.id] || 0, L = leagueOf(secs), nx = LEAGUES[LEAGUES.indexOf(L) + 1];
  res.json({ me: me.id, batch: me.batch, group: me.group || 'science', by, rank: i + 1, total: rows.length, topPct: i >= 0 ? Math.max(1, Math.ceil(((i + 1) / rows.length) * 100)) : null,
    secs, league: L.id, next: nx ? { id: nx.id, name: nx.name, need: Math.max(0, nx.min * 3600 - secs) } : null, leagues: LEAGUES,
    counts: Object.fromEntries(LEAGUES.map(l => [l.id, rows.filter(r => r.league === l.id).length])),
    seasonEnd: monthEnd().toISOString(), mine: j >= 50 ? list[j] : null, mineIdx: j, rows: list.slice(0, 50) });
}));

app.get('/api/suggestions', auth, h(async (req, res) => {
  const me = req.user; if (!me.suggest) return res.json({ enabled: false, rows: [] });
  const w = await weekMap();
  const rows = (await User.find({ suggest: true, _id: { $ne: me._id } })).filter(u => norm(u.college) === norm(me.college))
    .map(u => card(u, w)).sort((a, b) => b.pct - a.pct).slice(0, 12);
  res.json({ enabled: true, rows });
}));

app.get('/api/users/:id', auth, h(async (req, res) => {
  const u = await User.findById(req.params.id); if (!u) throw new Error('Student not found');
  res.json({ ...card(u, await weekMap(), await monthMap()), subjPct: u.subjPct || {},
    studying: (u.queue || []).filter(k => !u.progress?.[k]?.d), contacts: u.contactsPublic ? u.contacts || [] : [] });
}));

app.get('/api/avatar/:id', async (req, res) => {
  const u = await User.findById(req.params.id).select('avatar').catch(() => null);
  if (!u?.avatar) return res.status(404).end();
  if (u.avatar.startsWith('http')) return res.redirect(u.avatar);
  const m = u.avatar.match(/^data:(image\/\w+);base64,(.+)$/); if (!m) return res.status(404).end();
  res.set({ 'Content-Type': m[1], 'Cache-Control': 'public, max-age=86400' }).send(Buffer.from(m[2], 'base64'));
});

app.put('/api/queue', auth, h(async (req, res) => {
  const ok = k => { const [id, i] = String(k).split('-'); return SIZES[id] > +i && +i >= 0; };
  req.user.queue = [...new Set((req.body.keys || []).filter(ok))].slice(0, 5);
  await req.user.save(); res.json({ queue: req.user.queue });
}));

app.get('/api/calendar', auth, h(async (req, res) => {
  const m = /^\d{4}-\d{2}$/.test(req.query.month) ? req.query.month : dk().slice(0, 7), [y, mo] = m.split('-').map(Number);
  const r = await Session.aggregate([
    { $match: { user: req.user._id, createdAt: { $gte: new Date(Date.UTC(y, mo - 1, 1) - 6 * 36e5), $lt: new Date(Date.UTC(y, mo, 1) - 6 * 36e5) } } },
    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: '+06:00' } }, s: { $sum: '$seconds' } } }]);
  res.json({ days: Object.fromEntries(r.map(x => [x._id, x.s])), goal: MIN_STREAK, streak: liveStreak(req.user), best: req.user.best || 0, today: dk() });
}));

app.use('/backgrounds', express.static(BG_DIR));
app.get('/api/backgrounds', (req, res) => res.json(backgrounds().map(({ n, ...b }) => b)));

app.get('/api/report', auth, h(async (req, res) => {
  const u = req.user, R = u.revisions, ids = subjectsOf(u), P = u.progress || {};
  const subjects = DATA.subjects.filter(s => ids.includes(s.id)).map(s => {
    let done = 0, revs = 0;
    s.ch.forEach((_, i) => { const x = P[`${s.id}-${i}`]; if (partsOf(x) === 4) { done++; for (let k = 0; k < R; k++) if (x.r?.[k]) revs++; } });
    return { name: s.name, total: s.ch.length, done, revs, pct: u.subjPct?.[s.id] ?? 0 };
  });
  const tot = Object.fromEntries((await Session.aggregate([{ $match: { user: u._id } }, { $group: { _id: '$type', s: { $sum: '$seconds' }, n: { $sum: 1 } } }])).map(x => [x._id, x]));
  const days = await Session.aggregate([{ $match: { user: u._id } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: '+06:00' } }, s: { $sum: '$seconds' } } }]);
  const sum = k => subjects.reduce((a, s) => a + s[k], 0);
  res.json({ id: u.id, name: u.name, college: u.college, batch: u.batch, level: u.level || 'HSC', group: u.group || 'science', joined: u.createdAt || null, issued: new Date().toISOString(),
    self: tot.self?.s || 0, class: tot.class?.s || 0, sessions: (tot.self?.n || 0) + (tot.class?.n || 0), days: days.length, goalDays: days.filter(d => d.s >= MIN_STREAK).length,
    month: (await monthMap())[u.id] || 0, streak: liveStreak(u), best: u.best || 0, pct: u.pct || 0, revisionsCounted: R,
    chapters: { done: sum('done'), total: sum('total') }, revisions: { done: sum('revs'), possible: sum('total') * R }, subjects });
}));

app.get('/api/public/:id', h(async (req, res) => {
  const u = await User.findById(req.params.id); if (!u?.college) throw new Error('Profile not found');
  const ids = subjectsOf(u);
  res.json({ id: u.id, name: u.name, college: u.college, batch: u.batch, level: u.level || 'HSC', group: u.group || 'science', pct: u.pct || 0, av: u.avatarAt || 0,
    streak: liveStreak(u), lit: u.streakDay === dk(), studying: (u.queue || []).filter(k => !u.progress?.[k]?.d),
    subjects: DATA.subjects.filter(s => ids.includes(s.id)).map(s => ({ name: s.name, pct: u.subjPct?.[s.id] || 0 })) });
}));

await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/hsc-tracker');
app.listen(process.env.PORT || 5000, () => console.log('API on :' + (process.env.PORT || 5000)));
