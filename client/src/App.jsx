import { useEffect, useMemo, useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { createPortal } from 'react-dom';
import { GROUPS, ALL, subjectsFor, partsDone, calc, parts } from './syllabus.js';

async function api(path, method = 'GET', body) {
  const r = await fetch('/api' + path, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.t }, body: body && JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Something went wrong');
  return j;
}
const fmt = s => [(s / 3600) | 0, ((s % 3600) / 60) | 0, s % 60].map(n => String(n).padStart(2, '0')).join(':');
const hm = s => { const m = Math.round(s / 60); return `${(m / 60) | 0}h ${m % 60}m`; };

function Donut({ pct, size = 60, stroke = 7, color }) {
  const r = (size - stroke) / 2, C = 2 * Math.PI * r, m = size / 2;
  return (<svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
    <circle cx={m} cy={m} r={r} className="track" strokeWidth={stroke} />
    <circle cx={m} cy={m} r={r} className="bar" style={color ? { stroke: color } : null} strokeWidth={stroke} strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} transform={`rotate(-90 ${m} ${m})`} />
    <text x="50%" y="50%" dy=".35em" textAnchor="middle" style={{ fontSize: size * 0.24 }}>{Math.round(pct)}%</text></svg>);
}


const IC = {
  timer: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 1.5M9 2h6" /></>,
  chart: <path d="M5 21V11M12 21V4M19 21v-7" />,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  image: <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="1.5" /><path d="M21 16l-5-5-8 8" /></>,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" /></>,
  x: <path d="M18 6L6 18M6 6l12 12" />,
  bookmark: <path d="M6 3h12v18l-6-4-6 4z" />,
  print: <><path d="M6 9V3h12v6" /><rect x="4" y="9" width="16" height="9" rx="2" /><path d="M7 14h10v7H7z" /></>,
  play: <path d="M7 4.5l12 7.5-12 7.5z" />,
  stop: <rect x="6" y="6" width="12" height="12" rx="2.5" />,
  camera: <><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  out: <path d="M9 21H5V3h4M16 17l5-5-5-5M21 12H9" />,
  coin: <><circle cx="12" cy="12" r="9" /><path d="M12 7v10M9.5 9.5h4a1.5 1.5 0 010 3h-3a1.5 1.5 0 000 3h4" /></>,
};
function Ic({ n, size = 22 }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{IC[n]}</svg>;
}

function Flame({ n = 0, lit, size = 22 }) {
  return (<span className={'flame' + (lit ? ' lit' : '')} title={lit ? 'Streak kept for today' : 'Study 1 hour today to keep your streak'}>
    <svg viewBox="0 0 24 32" width={size} height={size * 1.3}><defs><linearGradient id="fg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#ff4d00" /><stop offset=".6" stopColor="#ff9d1a" /><stop offset="1" stopColor="#ffe14d" /></linearGradient></defs>
      <path d="M12 1c1 5 7 8 7 16a7 7 0 01-14 0c0-3 1.5-5 3-6.5.3 2 1 3 2 3.5C9.5 9 10 5 12 1z" fill={lit ? 'url(#fg)' : '#6b7488'} />
      {lit && <path d="M12 17c2 1.5 3 3 3 4.5a3 3 0 01-6 0c0-1.5 1-3 3-4.5z" fill="#fff4b0" />}</svg>{n !== null && <b>{n}</b>}</span>);
}

function Avatar({ u, size = 36 }) {
  const [bad, setBad] = useState(false);
  return (<span className="av" style={{ width: size, height: size, fontSize: size * 0.42 }}>
    {u.av && !bad ? <img src={`/api/avatar/${u.id}?v=${u.av}`} alt="" referrerPolicy="no-referrer" onError={() => setBad(true)} /> : (u.name || '?').trim()[0]?.toUpperCase()}</span>);
}

const toJpeg = file => new Promise((res, rej) => {
  const im = new Image();
  im.onload = () => { const s = Math.min(im.width, im.height), c = document.createElement('canvas'); c.width = c.height = 256;
    c.getContext('2d').drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 256, 256); res(c.toDataURL('image/jpeg', 0.85)); };
  im.onerror = rej; im.src = URL.createObjectURL(file);
});

function PhotoPick({ value, cur, onChange }) {
  return (<label className="photo">
    <span className="av big">{value ? <img src={value} alt="" /> : cur?.av ? <Avatar u={cur} size={72} /> : <Ic n="camera" size={26} />}</span>
    <span>{value || cur?.av ? 'Change photo' : 'Add a profile photo'}</span>
    <input type="file" accept="image/*" hidden onChange={async e => { const f = e.target.files[0]; if (f) onChange(await toJpeg(f)); }} /></label>);
}

function BatchSelect({ value, level = 'HSC', onChange }) {
  const opts = [...new Set([value, ...[2026, 2027, 2028, 2029, 2030, 2031].map(y => `${level} ${y}`)].filter(Boolean))];
  return (<select value={value || ''} onChange={onChange}><option value="" disabled>Batch</option>{opts.map(b => <option key={b}>{b}</option>)}</select>);
}
function LevelGroup({ f, setF }) {
  return (<>
    <div className="seg">{['SSC', 'HSC'].map(l => <button key={l} type="button" className={(f.level || 'HSC') === l ? 'on' : ''} onClick={() => setF({ ...f, level: l, batch: '' })}>{l}</button>)}</div>
    <select value={f.group || ''} onChange={e => setF({ ...f, group: e.target.value })}><option value="" disabled>Group</option>{Object.entries(GROUPS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
    <BatchSelect value={f.batch} level={f.level || 'HSC'} onChange={e => setF({ ...f, batch: e.target.value })} /></>);
}
const LEAGUE_MIN = [['bronze', 0], ['silver', 20], ['gold', 50], ['platinum', 100], ['diamond', 150]];
const leagueOf = secs => [...LEAGUE_MIN].reverse().find(([, h]) => secs >= h * 3600)[0];

function Media({ b, className, preview }) {
  return b.type === 'video'
    ? <video className={className} src={b.url} autoPlay muted loop playsInline disablePictureInPicture preload={preview ? 'metadata' : 'auto'} />
    : <img className={className} src={b.url} alt="" />;
}
function Backdrop({ bgs, id }) {
  const b = bgs.find(x => x.id === id) || bgs.find(x => x.id === 'default') || bgs[0];
  return b ? <><Media b={b} className="backdrop" /><div className="shade" /></> : null;
}

export default function App() {
  const pub = new URLSearchParams(location.search).get('u');
  return pub ? <><div className="bg" /><PublicProfile id={pub} /></> : <Main />;
}

function Main() {
  const [user, setUser] = useState(null), [ready, setReady] = useState(false), [done, setDone] = useState(null), [bgs, setBgs] = useState([]);
  const [run, setRun] = useState(() => JSON.parse(localStorage.timer || 'null'));
  const [scene, setSceneState] = useState(() => localStorage.scene !== '0');
  const [focus, setFocus] = useState(() => !!localStorage.timer && localStorage.scene !== '0');
  const [today, setToday] = useState({}), [now, setNow] = useState(Date.now()), [goalPop, setGoalPop] = useState(false), [pop, setPop] = useState(null);
  const setScene = v => { localStorage.scene = v ? '1' : '0'; setSceneState(v); };
  const loadToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); const q = d.toISOString(); api(`/sessions/stats?day=${q}&week=${q}&month=${q}`).then(r => setToday(r.day || {})).catch(() => {}); };
  useEffect(() => {
    if (!localStorage.t) return setReady(true);
    api('/me').then(setUser).catch(() => localStorage.removeItem('t')).finally(() => setReady(true));
  }, []);
  useEffect(() => { if (user?.id) loadToday(); }, [user?.id]);
  useEffect(() => { fetch('/api/backgrounds').then(r => r.json()).then(setBgs).catch(() => {}); }, [focus]);
  useEffect(() => { if (!run) return; const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, [run]);
  const goal = user?.goal || 7200;
  const live = (today.self || 0) + (today.class || 0) + (run ? Math.max(0, Math.floor((now - run.start) / 1000)) : 0);
  useEffect(() => {
    if (!user || !run || live < goal) return;
    const key = `goal-${user.id}-${new Date().toDateString()}`;
    if (!localStorage[key]) { localStorage[key] = '1'; setGoalPop(true); }
  }, [live, goal, run, user?.id]);
  const onAuth = r => { localStorage.t = r.token; setUser(r.user); };
  const logout = () => { localStorage.removeItem('t'); localStorage.removeItem('timer'); setRun(null); setFocus(false); setToday({}); setUser(null); };
  const start = type => { const r = { type, start: Date.now() }; localStorage.timer = JSON.stringify(r); setRun(r); setNow(Date.now()); if (scene) setFocus(true); };
  const stop = async () => {
    const seconds = Math.min(43200, Math.floor((Date.now() - run.start) / 1000)), type = run.type;
    localStorage.removeItem('timer'); setRun(null); setFocus(false);
    try {
      const r = await api('/sessions', 'POST', { type, seconds }); setUser(r.user); loadToday();
      if (seconds >= 10) setDone({ seconds, type, gained: r.gained, streak: r.streak }); else if (r.streak?.extended) setPop(r.streak.count);
    } catch (e) { alert(e.message); }
  };
  const closeDone = () => { if (done?.streak?.extended) setPop(done.streak.count); setDone(null); };
  const needsProfile = user && (!user.college || !user.batch);
  return (<>
    <div className="bg" />
    {user && focus && run && <Backdrop bgs={bgs} id={user.theme} />}
    {!ready ? null : !user ? <Auth onAuth={onAuth} /> : needsProfile ? <Profile user={user} onSave={setUser} />
      : focus && run ? <Focus user={user} run={run} stop={stop} onClose={() => setFocus(false)} />
      : <Home user={user} setUser={setUser} logout={logout} run={run} start={start} stop={stop} openScene={() => setFocus(true)} live={live} scene={scene} setScene={setScene} />}
    {done && <Celebrate d={done} onClose={closeDone} />}
    {pop && <StreakPop to={pop} onClose={() => setPop(null)} />}
    {goalPop && <GoalPop goal={goal} onClose={() => setGoalPop(false)} />}
  </>);
}

function Auth({ onAuth }) {
  const [mode, setMode] = useState('signup'), [f, setF] = useState({ level: 'HSC' }), [err, setErr] = useState('');
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const go = async () => {
    if (mode === 'signup' && !f.group) return setErr('Choose your group');
    try { onAuth(await api('/auth/' + mode, 'POST', { ...f, suggest: !!f.suggest })); } catch (e) { setErr(e.message); }
  };
  return (<main className="center"><div className="card auth">
    <h1>Study Forest</h1><p className="mut">Log your study hours, earn coins, and grow your own forest.</p>
    {mode === 'signup' && <>
      <PhotoPick value={f.avatar} onChange={avatar => setF({ ...f, avatar })} />
      <input placeholder="Full name" onChange={set('name')} />
      <input placeholder="College or school" onChange={set('college')} />
      <LevelGroup f={f} setF={setF} /></>}
    <input placeholder="Email" type="email" onChange={set('email')} />
    <input placeholder="Password" type="password" onChange={set('password')} onKeyDown={e => e.key === 'Enter' && go()} />
    {mode === 'signup' && <label className="check"><input type="checkbox" onChange={e => setF({ ...f, suggest: e.target.checked })} />
      <span>Suggest me to students from my college, and show me students from my college. You can change this later in settings.</span></label>}
    {err && <p className="err">{err}</p>}
    <button className="btn" onClick={go}>{mode === 'signup' ? 'Create account' : 'Log in'}</button>
    {import.meta.env.VITE_GOOGLE_CLIENT_ID && <div className="g"><GoogleLogin theme="filled_black" shape="pill"
      onSuccess={async c => { try { onAuth(await api('/auth/google', 'POST', { credential: c.credential })); } catch (e) { setErr(e.message); } }}
      onError={() => setErr('Google sign-in failed')} /></div>}
    <button className="link" onClick={() => { setMode(mode === 'signup' ? 'login' : 'signup'); setErr(''); }}>
      {mode === 'signup' ? 'I already have an account' : 'Create a new account'}</button>
  </div></main>);
}

function Profile({ user, onSave }) {
  const [f, setF] = useState({ name: user.name || '', college: '', batch: '', level: 'HSC', group: '', suggest: false }), [err, setErr] = useState('');
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const save = async () => { try { onSave(await api('/me', 'PUT', f)); } catch (e) { setErr(e.message); } };
  return (<main className="center"><div className="card auth">
    <h2>One last step</h2><p className="mut">Tell us where you study. Your leaderboard is based on your batch and group.</p>
    <PhotoPick value={f.avatar} cur={user} onChange={avatar => setF({ ...f, avatar })} />
    <input placeholder="Full name" value={f.name} onChange={set('name')} />
    <input placeholder="College or school" onChange={set('college')} />
    <LevelGroup f={f} setF={setF} />
    <label className="check"><input type="checkbox" onChange={e => setF({ ...f, suggest: e.target.checked })} />
      <span>Suggest me to students from my college, and show me students from my college. You can change this later in settings.</span></label>
    {err && <p className="err">{err}</p>}
    <button className="btn" disabled={!f.name || !f.college || !f.batch || !f.group} onClick={save}>Start studying</button>
  </div></main>);
}

const TABS = [['timer', 'timer', 'Timer'], ['progress', 'chart', 'Progress'], ['dash', 'grid', 'Dashboard'], ['shop', 'image', 'Backgrounds']];

function RunBadge({ run, onClick }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);
  return <button className="runbadge" onClick={onClick} aria-label="Timer is running. Back to the study scene"><Ic n="timer" size={18} /><span>{fmt(Math.max(0, Math.floor((now - run.start) / 1000)))}</span></button>;
}

function StreakCalendar({ user, onClose }) {
  const [m, setM] = useState(() => new Date(Date.now() + 6 * 36e5).toISOString().slice(0, 7)), [data, setData] = useState(null);
  useEffect(() => { setData(null); api('/calendar?month=' + m).then(setData).catch(() => {}); }, [m]);
  const [y, mo] = m.split('-').map(Number), first = new Date(Date.UTC(y, mo - 1, 1)).getUTCDay(), n = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const shift = d => setM(new Date(Date.UTC(y, mo - 1 + d, 1)).toISOString().slice(0, 7));
  const cells = [...Array(first).fill(null), ...Array.from({ length: n }, (_, i) => i + 1)];
  const title = new Date(Date.UTC(y, mo - 1, 1)).toLocaleString('en', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return (<div className="modal" onClick={onClose}><div className="card sheet" onClick={e => e.stopPropagation()}>
    <div className="between"><h2>Study streak</h2><button className="icon" aria-label="Close" onClick={onClose}><Ic n="x" /></button></div>
    <div className="between"><Flame n={user.streak} lit={user.lit} size={34} /><span className="mut">Best {data?.best ?? 0} days · goal 1 hour a day</span></div>
    <div className="between"><button className="icon" aria-label="Previous month" onClick={() => shift(-1)}>‹</button><strong>{title}</strong><button className="icon" aria-label="Next month" onClick={() => shift(1)}>›</button></div>
    <div className="cal">{['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <b key={i}>{d}</b>)}
      {cells.map((d, i) => {
        if (!d) return <i key={i} />;
        const key = `${m}-${String(d).padStart(2, '0')}`, s = data?.days?.[key] || 0, ok = s >= (data?.goal || 3600);
        return (<span key={i} className={'day' + (ok ? ' ok' : s ? ' part' : '') + (data?.today === key ? ' today' : '')} title={s ? hm(s) : ''}>
          <small>{d}</small>{ok ? <Flame n={null} lit size={14} /> : s ? <em /> : null}</span>);
      })}</div>
    <p className="mut"><Flame n={null} lit size={12} /> 1 hour or more &nbsp; • partial study</p>
  </div></div>);
}

function Home({ user, setUser, logout, run, start, stop, openScene, live, scene, setScene }) {
  const [tab, setTab] = useState('timer'), [settings, setSettings] = useState(false), [cal, setCal] = useState(false), [tour, setTour] = useState(user.toured ? -1 : 0);
  const endTour = () => { setTour(-1); setTab('timer'); if (!user.toured) api('/me', 'PUT', { toured: true }).then(setUser).catch(() => {}); };
  return (<div className="wrap">
    <header>
      <div className="who"><Avatar u={user} /><strong>{user.name}</strong></div>
      <div className="row">
        {run && tab !== 'timer' && <RunBadge run={run} onClick={openScene} />}
        <span className="coin"><Ic n="coin" size={18} />{user.coins}</span>
        <button data-tour="streak" className="flamebtn" aria-label="Streak calendar" onClick={() => setCal(true)}><Flame n={user.streak} lit={user.lit} size={20} /></button>
        {tab !== 'timer' && <button data-tour="settings" className="icon" aria-label="Settings" onClick={() => setSettings(true)}><Ic n="gear" /></button>}
      </div>
    </header>
    {tab === 'timer' && <Timer user={user} setUser={setUser} run={run} start={start} stop={stop} openScene={openScene} live={live} scene={scene} setScene={setScene} />}
    {tab === 'progress' && <Progress user={user} setUser={setUser} />}
    {tab === 'dash' && <Dashboard user={user} setUser={setUser} />}
    {tab === 'shop' && <Shop user={user} setUser={setUser} />}
    <nav className="dock">{TABS.map(([k, ic, l]) =>
      <button key={k} data-tour={'tab-' + k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><Ic n={ic} />{l}</button>)}</nav>
    {settings && <Settings user={user} setUser={setUser} logout={logout} onClose={() => setSettings(false)} onTour={() => { setSettings(false); setTour(0); }} />}
    {cal && <StreakCalendar user={user} onClose={() => setCal(false)} />}
    {tour >= 0 && <Tour step={tour} setStep={setTour} setTab={setTab} onDone={endTour} />}
  </div>);
}

function GoalRing({ secs, goal, size = 220, onClick }) {
  const stroke = size * 0.12, r = (size - stroke) / 2, m = size / 2, C = 2 * Math.PI * r, f = Math.min(1, goal ? secs / goal : 0);
  const ang = f * 2 * Math.PI - Math.PI / 2, ex = m + r * Math.cos(ang), ey = m + r * Math.sin(ang), Tag = onClick ? 'button' : 'div';
  return (<Tag className="goalring" onClick={onClick} style={{ width: size, height: size }} {...(onClick ? { 'aria-label': 'Daily goal. Tap to change it' } : {})}>
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
      <circle cx={m} cy={m} r={r} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth={stroke} />
      {f > 0 && <circle cx={m} cy={m} r={r} fill="none" stroke="#7fd860" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - f)} transform={`rotate(-90 ${m} ${m})`} />}
      {f > 0.02 && f < 1 && <g transform={`translate(${ex} ${ey}) rotate(${(ang * 180) / Math.PI + 90})`}><path d="M-7 0H7M2 -5L7 0L2 5" fill="none" stroke="#0f3a12" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></g>}
    </svg>
    <span className="gtxt"><b>{hm(secs)}</b><small>Daily goal {hm(goal)}</small></span></Tag>);
}

function GoalPicker({ goal, onSave, onClose }) {
  const [h, setH] = useState(String(goal / 3600));
  return (<div className="modal" onClick={onClose}><div className="card sheet" onClick={e => e.stopPropagation()}>
    <div className="between"><h2>Daily goal</h2><button className="icon" aria-label="Close" onClick={onClose}><Ic n="x" /></button></div>
    <p className="mut">How long do you want to study each day? Self study and class time both count.</p>
    <div className="pills">{[1, 2, 3, 4, 5, 6, 8, 10].map(n => <button key={n} className={+h === n ? 'on' : ''} onClick={() => setH(String(n))}>{n}h</button>)}</div>
    <input type="number" min="0.25" max="16" step="0.25" value={h} onChange={e => setH(e.target.value)} />
    <button className="btn" disabled={!(+h >= 0.25)} onClick={() => onSave(Math.round(+h * 3600))}>Save goal</button>
  </div></div>);
}

function Timer({ user, setUser, run, start, stop, openScene, live, scene, setScene }) {
  const [type, setType] = useState('self'), [now, setNow] = useState(Date.now()), [picker, setPicker] = useState(false);
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);
  const active = run ? run.type : type, el = run ? Math.floor((now - run.start) / 1000) : 0;
  return (<section className="timerpage"><div className="timer">
    <div className="tmain" data-tour="timer-main">
      <div className="seg">{[['self', 'Focused self study'], ['class', 'Class & other']].map(([k, l]) =>
        <button key={k} disabled={!!run} className={active === k ? 'on' : ''} onClick={() => setType(k)}>{l}</button>)}</div>
      <div className="clock">{fmt(el)}</div>
      {run ? <div className="row"><button className="btn stop" onClick={stop}>Stop & save</button>{scene && <button className="btn ghost" onClick={openScene}>Back to scene</button>}</div>
        : <><button className="btn" onClick={() => start(type)}>Start studying</button>
          <button className="sctoggle" aria-pressed={scene} onClick={() => setScene(!scene)}><Ic n="image" size={16} />Study scene: {scene ? 'On' : 'Off'}</button></>}
    </div>
    <div data-tour="goal"><GoalRing secs={live} goal={user.goal || 7200} onClick={() => setPicker(true)} /></div>
  </div>
  {picker && <GoalPicker goal={user.goal || 7200} onClose={() => setPicker(false)} onSave={async s => { setUser(await api('/me', 'PUT', { goal: s })); setPicker(false); }} />}
  </section>);
}

function Focus({ user, run, stop, onClose }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);
  return (<div className="focus">
    <div className="ftop">
      <div className="pill"><Avatar u={user} size={40} /><span><small>Studying now</small><strong>{user.name}</strong></span>
        <span className="coin"><Ic n="coin" size={16} />{user.coins}</span></div>
      <div className="row"><Flame n={user.streak} lit={user.lit} size={20} />
        <button className="icon round" aria-label="Close scene" onClick={onClose}><Ic n="x" /></button></div>
    </div>
    <div className="fmid">
      <div className="seg">{[['self', 'Focused self study'], ['class', 'Class & other']].map(([k, l]) => <button key={k} disabled className={run.type === k ? 'on' : ''}>{l}</button>)}</div>
      <div className="clock">{fmt(Math.max(0, Math.floor((now - run.start) / 1000)))}</div>
      <button className="glassbtn" onClick={stop}><Ic n="stop" size={18} />Stop & save</button>
    </div></div>);
}

function Confetti({ n = 44 }) {
  const bits = useMemo(() => Array.from({ length: n }, (_, i) => ({ x: Math.random() * 100, dl: Math.random() * 0.7, dur: 1.8 + Math.random() * 1.6, c: ['#c6f432', '#ffd166', '#4c9aff', '#ff7a90', '#fff'][i % 5], r: Math.random() * 360, w: 6 + Math.random() * 6 })), [n]);
  return <div className="confetti">{bits.map((b, i) => <i key={i} style={{ left: b.x + '%', background: b.c, width: b.w, height: b.w * 1.6, animationDelay: b.dl + 's', animationDuration: b.dur + 's', transform: `rotate(${b.r}deg)` }} />)}</div>;
}

function GoalPop({ goal, onClose }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    let raf; const s = performance.now();
    const f = n => { const p = Math.min(1, (n - s) / 2000); setT(1 - Math.pow(1 - p, 3)); if (p < 1) raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf);
  }, []);
  return (<div className="cele z70"><Confetti />
    <div className="ccard"><GoalRing secs={goal * t} goal={goal} size={250} />
      <h2>Daily goal reached</h2><p className="mut">You studied {hm(goal)} today. Brilliant work.</p>
      <button className="btn" onClick={onClose}>Keep going</button></div></div>);
}

const FP = 'M12 1c1 5 7 8 7 16a7 7 0 01-14 0c0-3 1.5-5 3-6.5.3 2 1 3 2 3.5C9.5 9 10 5 12 1z';
const IP = 'M12 17c2 1.5 3 3 3 4.5a3 3 0 01-6 0c0-1.5 1-3 3-4.5z';
function StreakPop({ to, onClose }) {
  const sparks = useMemo(() => Array.from({ length: 16 }, () => ({ x: 30 + Math.random() * 40, d: Math.random() * 2.5, s: 3 + Math.random() * 5, t: 2 + Math.random() * 2 })), []);
  return (<div className="spop" onClick={onClose}><Confetti n={30} />
    <div className="sbox" onClick={e => e.stopPropagation()}>
      <div className="bigflame"><div className="glow" />
        <svg viewBox="2 0 20 26" width="190" height="247"><defs>
          <linearGradient id="sg1" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#ff3d00" /><stop offset=".7" stopColor="#ff9d1a" /><stop offset="1" stopColor="#ffd54a" /></linearGradient>
          <linearGradient id="sg2" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#ff9d1a" /><stop offset="1" stopColor="#ffec9a" /></linearGradient></defs>
          <g className="f1"><path d={FP} fill="url(#sg1)" /></g>
          <g transform="translate(12 24) scale(.6) translate(-12 -24)"><g className="f2"><path d={FP} fill="url(#sg2)" /></g></g>
          <g className="f3"><path d={IP} fill="#fff7c9" /></g></svg>
        {sparks.map((s, i) => <i key={i} className="ember" style={{ left: s.x + '%', width: s.s, height: s.s, animationDelay: s.d + 's', animationDuration: s.t + 's' }} />)}</div>
      <div className="roll"><span className="old">{to - 1}</span><span className="new">{to}</span></div>
      <h2>{to === 1 ? 'Streak started!' : 'day streak!'}</h2>
      <p className="mut">{to === 1 ? 'Study 1 hour every day to keep it burning.' : 'You studied your hour today. Keep the flame alive.'}</p>
      <button className="btn" onClick={onClose}>Continue</button></div></div>);
}

function Celebrate({ d, onClose }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    let raf; const s = performance.now();
    const f = n => { const p = Math.min(1, (n - s) / 1600); setT(1 - Math.pow(1 - p, 3)); if (p < 1) raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf);
  }, []);
  const bits = useMemo(() => Array.from({ length: 44 }, (_, i) => ({ x: Math.random() * 100, dl: Math.random() * 0.7, dur: 1.8 + Math.random() * 1.6, c: ['#c6f432', '#ffd166', '#4c9aff', '#ff7a90', '#fff'][i % 5], r: Math.random() * 360, w: 6 + Math.random() * 6 })), []);
  return (<div className="cele">
    <div className="confetti">{bits.map((b, i) => <i key={i} style={{ left: b.x + '%', background: b.c, width: b.w, height: b.w * 1.6, animationDelay: b.dl + 's', animationDuration: b.dur + 's', transform: `rotate(${b.r}deg)` }} />)}</div>
    <div className="ccard">
      <svg className="tick" viewBox="0 0 52 52"><circle cx="26" cy="26" r="23" /><path d="M15 27l8 8 14-16" /></svg>
      <h2>Session complete</h2>
      <div className="big">{fmt(Math.round(d.seconds * t))}</div>
      <p className="mut">{d.type === 'self' ? 'Focused self study' : 'Class & other'} · {hm(d.seconds)}</p>
      <div className="earn"><Ic n="coin" size={28} /><b>+{Math.round(d.gained * t)}</b><span>coins</span></div>
      {d.streak && !d.streak.kept && <p className="mut">{hm(Math.max(0, d.streak.goal - d.streak.today))} more today to keep your streak</p>}
      <button className="btn" onClick={onClose}>Continue</button>
    </div></div>);
}

const CTYPES = ['WhatsApp', 'Phone', 'Telegram', 'Messenger', 'Facebook', 'Instagram', 'Email', 'Other'];

function Contacts({ items }) {
  const href = c => c.type === 'Email' ? 'mailto:' + c.value : c.type === 'Phone' ? 'tel:' + c.value : /^https?:\/\//.test(c.value) ? c.value : null;
  return (<div className="contacts">{items.map((c, i) => { const h = href(c);
    return <div key={i}><span className="mut">{c.type}</span>{h ? <a href={h} target="_blank" rel="noopener noreferrer">{c.value}</a> : <b>{c.value}</b>}</div>; })}</div>);
}

function Settings({ user, setUser, logout, onClose, onTour }) {
  const [f, setF] = useState({ name: user.name, college: user.college, level: user.level || 'HSC', group: user.group || 'science', batch: user.batch }), [msg, setMsg] = useState('');
  const [cs, setCs] = useState(user.contacts || []);
  const save = async patch => { try { setUser(await api('/me', 'PUT', patch)); setMsg('Saved'); } catch (e) { setMsg(e.message); } };
  const edit = (i, patch) => setCs(cs.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const set = k => e => setF({ ...f, [k]: e.target.value });
  return (<div className="modal" onClick={onClose}><div className="card sheet" onClick={e => e.stopPropagation()}>
    <div className="between"><h2>Settings</h2><button className="icon" aria-label="Close" onClick={onClose}><Ic n="x" /></button></div>
    <PhotoPick cur={user} onChange={avatar => save({ avatar })} />
    <input placeholder="Full name" value={f.name} onChange={set('name')} />
    <input placeholder="College or school" value={f.college} onChange={set('college')} />
    <LevelGroup f={f} setF={setF} />
    <button className="btn" onClick={() => (f.batch ? save(f) : setMsg('Choose your batch'))}>Save changes</button>
    <h3>Revisions counted</h3>
    <p className="mut">How many revision rounds count towards your syllabus percentage.</p>
    <div className="seg">{[0, 1, 2, 3].map(n => <button key={n} className={user.revisions === n ? 'on' : ''} onClick={() => save({ revisions: n })}>{n}</button>)}</div>
    <label className="check"><input type="checkbox" checked={user.suggest} onChange={e => save({ suggest: e.target.checked })} />
      <span>Suggest me to students from my college, and show me students from my college.</span></label>
    <h3>Contacts</h3>
    <label className="check"><input type="checkbox" checked={user.contactsPublic} onChange={e => save({ contactsPublic: e.target.checked })} />
      <span>Show my contacts on my profile. Any student who opens your profile can see them, so only add what you are comfortable sharing.</span></label>
    {cs.map((c, i) => <div className="crow" key={i}>
      <select value={c.type} onChange={e => edit(i, { type: e.target.value })}>{CTYPES.map(t => <option key={t}>{t}</option>)}</select>
      <input value={c.value} placeholder="Number, username or link" onChange={e => edit(i, { value: e.target.value })} />
      <button className="icon" aria-label="Remove contact" onClick={() => setCs(cs.filter((_, j) => j !== i))}><Ic n="x" size={18} /></button></div>)}
    <div className="row">{cs.length < 5 && <button className="btn ghost" onClick={() => setCs([...cs, { type: 'WhatsApp', value: '' }])}>Add contact</button>}
      <button className="btn" onClick={() => save({ contacts: cs })}>Save contacts</button></div>
    {msg && <p className="mut">{msg}</p>}
    <button className="btn ghost" onClick={onTour}>Rules and app tour</button>
    <button className="out" onClick={logout}><Ic n="out" size={18} />Log out</button>
  </div></div>);
}

const REV = ['1st revision', '2nd revision', '3rd revision'];

function Rings({ title, P, R, subjects, big }) {
  const pt = parts(P, R, subjects);
  return (<div className="card panel"><h3>{title}</h3>
    <div className="rings">
      <figure><Donut pct={calc(P, R, subjects)} size={116} stroke={12} color="#fff" /><figcaption>Total complete</figcaption></figure>
      <figure><Donut pct={pt.study} size={62} stroke={6} color="#4c9aff" /><figcaption>1st study</figcaption></figure>
      {pt.revs.map((v, k) => <figure key={k}><Donut pct={v} size={62} stroke={6} color="#4c9aff" /><figcaption>{REV[k]}</figcaption></figure>)}
    </div></div>);
}

const PARTS = ['Concepts', 'Book', 'MCQ', 'CQ'];
const Tick = () => <svg viewBox="0 0 16 16" width="16" height="16"><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
function CheckBox({ on, off, label, onClick }) {
  return <button className={'cb' + (on ? ' on' : '')} disabled={off} aria-pressed={!!on} aria-label={label} onClick={onClick}>{on && <Tick />}</button>;
}
function FillBox({ n, label, onClick, open }) {
  return (<button className={'cb fill' + (n === 4 ? ' on' : '') + (open ? ' open' : '')} aria-expanded={!!open} aria-label={`${label}: ${n} of 4 parts done`} onClick={onClick}>
    <i style={{ height: n * 25 + '%' }} />{n === 4 && <Tick />}</button>);
}
function PartsRow({ p, onToggle }) {
  return (<div className="parts">{PARTS.map((l, i) => <button key={l} className={'part' + (p[i] ? ' on' : '')} aria-pressed={!!p[i]} onClick={() => onToggle(i)}>
    <span className={'cb sm' + (p[i] ? ' on' : '')}>{p[i] && <Tick />}</span>{l}</button>)}</div>);
}

function Progress({ user, setUser }) {
  const subs = subjectsFor(user), R = user.revisions, P = user.progress, Q = user.queue || [];
  const [sel, setSel] = useState(null), [open, setOpen] = useState({});
  const s = subs.find(x => x.id === sel) || subs[0];
  const getP = k => { const x = P[k]; return x?.p ? [...x.p] : x?.d ? [true, true, true, true] : [false, false, false, false]; };
  const getR = k => (P[k]?.r ? [...P[k].r] : [false, false, false]);
  const put = (k, p, r) => {
    const full = p.every(Boolean), n = { p, r: full ? r : [false, false, false], d: full };
    setUser(u => ({ ...u, progress: { ...u.progress, [k]: n } })); api('/progress', 'PUT', { key: k, p, r: n.r });
  };
  const togglePart = (k, i) => { const p = getP(k); p[i] = !p[i]; put(k, p, getR(k)); };
  const toggleRev = (k, i) => { const r = getR(k); r[i] = !r[i]; put(k, getP(k), r); };
  const setQ = keys => { setUser(u => ({ ...u, queue: keys })); api('/queue', 'PUT', { keys }); };
  const toggleQ = k => setQ(Q.includes(k) ? Q.filter(x => x !== k) : Q.length >= 5 ? Q : [...Q, k]);
  const flip = k => setOpen({ ...open, [k]: !open[k] });
  return (<section data-tour="progress-main">
    <div className="between"><h2>Syllabus map</h2><PrintButton /></div>
    <div className="card todo" data-tour="todo">
      <div className="between"><h3>To-do: finish these first</h3><span className="mut">{Q.length}/5</span></div>
      {Q.length === 0 ? <p className="mut">Tap the bookmark next to any chapter to add it here (up to 5). Other students see your unfinished ones as "Currently studying".</p>
        : Q.map(k => { const [sid, i] = k.split('-'), sj = ALL.find(x => x.id === sid); if (!sj?.ch[i]) return null; const n = partsDone(P[k]);
          return (<div key={k}><div className={'tdo' + (n === 4 ? ' done' : '')}>
            <FillBox n={n} open={!!open[k]} label={`Study: ${sj.ch[i]}`} onClick={() => flip(k)} />
            <span><strong>{sj.ch[i]}</strong><small className="mut">{sj.name} · {n}/4 parts</small></span>
            <button className="icon sm" aria-label="Remove from to-do" onClick={() => toggleQ(k)}><Ic n="x" size={16} /></button></div>
            {open[k] && <PartsRow p={getP(k)} onToggle={i2 => togglePart(k, i2)} />}</div>); })}
      {Q.some(k => partsDone(P[k]) === 4) && <button className="link" onClick={() => setQ(Q.filter(k => partsDone(P[k]) < 4))}>Clear completed</button>}
    </div>
    <div className="pills">{subs.map(x => <button key={x.id} className={x.id === s.id ? 'on' : ''} onClick={() => setSel(x.id)}>{x.name}</button>)}</div>
    <div className="two">
      <Rings title="Full syllabus" P={P} R={R} subjects={subs} />
      <Rings title={`${s.name}: progress`} P={P} R={R} subjects={[s]} />
    </div>
    <div className="table">
      <div className="tr th" style={{ '--n': R }}><span>Chapter</span><span>1st study</span>{REV.slice(0, R).map(l => <span key={l}>{l}</span>)}</div>
      {s.ch.map((c, i) => { const key = `${s.id}-${i}`, n = partsDone(P[key]), queued = Q.includes(key); return (
        <div className="chap" key={key} data-tour={i === 0 ? 'firstchap' : undefined}>
          <div className="tr" style={{ '--n': R }}>
            <span className="chn"><button className={'pin' + (queued ? ' on' : '')} aria-pressed={queued} aria-label={queued ? 'Remove from to-do' : 'Add to to-do'} onClick={() => toggleQ(key)}><Ic n="bookmark" size={18} /></button>Chapter {i + 1}: {c}</span>
            <span className="cell"><FillBox n={n} open={!!open[key]} label={`Study: ${c}`} onClick={() => flip(key)} /><small>{n}/4</small></span>
            {Array.from({ length: R }, (_, k) => <span className="cell" key={k}><CheckBox on={!!P[key]?.r?.[k]} off={n < 4} label={`${REV[k]}: ${c}`} onClick={() => toggleRev(key, k)} /><small>Rev {k + 1}</small></span>)}
          </div>
          {open[key] && <PartsRow p={getP(key)} onToggle={i2 => togglePart(key, i2)} />}
        </div>); })}
    </div>
  </section>);
}

const LG = { bronze: '#cd7f32', silver: '#c0c8d4', gold: '#ffd166', platinum: '#7fe0e0', diamond: '#6aa8ff' };
function League({ id, size = 22 }) {
  return (<svg className="lg-ic" viewBox="0 0 24 24" width={size} height={size} role="img" aria-label={id + ' league'}>
    <path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" fill={LG[id] || LG.bronze} />
    <path d="M12 6l1.6 3.4 3.6.4-2.7 2.4.8 3.6L12 14l-3.3 1.8.8-3.6-2.7-2.4 3.6-.4z" fill="rgba(0,0,0,.32)" /></svg>);
}
function Countdown({ to }) {
  const [n, setN] = useState(Date.now());
  useEffect(() => { const i = setInterval(() => setN(Date.now()), 1000); return () => clearInterval(i); }, []);
  const s = Math.max(0, Math.floor((new Date(to) - n) / 1000)), p = v => String(v).padStart(2, '0');
  return <b className="cd">{(s / 86400) | 0}d {p(((s % 86400) / 3600) | 0)}h {p(((s % 3600) / 60) | 0)}m {p(s % 60)}s</b>;
}
const lname = id => id[0].toUpperCase() + id.slice(1);
const chapterName = k => { const [sid, i] = k.split('-'), sj = ALL.find(x => x.id === sid); return sj?.ch[i] ? { ch: sj.ch[i], sub: sj.name } : null; };

function Dashboard({ user, setUser }) {
  const subs = subjectsFor(user);
  const [st, setSt] = useState(null), [by, setBy] = useState('month'), [lg, setLg] = useState(''), [lb, setLb] = useState(null), [sg, setSg] = useState(null), [view, setView] = useState(null);
  useEffect(() => {
    const n = new Date(), d = new Date(n); d.setHours(0, 0, 0, 0);
    const q = `day=${d.toISOString()}&week=${new Date(n - 7 * 864e5).toISOString()}&month=${new Date(n.getFullYear(), n.getMonth(), 1).toISOString()}`;
    api('/sessions/stats?' + q).then(setSt);
  }, []);
  useEffect(() => { api(`/leaderboard?by=${by}&league=${by === 'month' ? lg : ''}`).then(setLb); }, [by, lg]);
  useEffect(() => { api('/suggestions').then(setSg); }, [user.suggest]);
  const open = id => api('/users/' + id).then(setView);
  const enable = async () => setUser(await api('/me', 'PUT', { suggest: true }));
  const Row = ({ r, right }) => (<button className={'lrow' + (r.id === user.id ? ' me' : '')} onClick={() => open(r.id)}>
    <Avatar u={r} size={38} /><span><strong>{r.name}</strong><small className="mut">{r.college} · {r.batch}</small></span><em>{right}</em></button>);
  const LRow = ({ r, i }) => (<div className={'rk r' + (i < 3 ? i + 1 : '')}><b>{i + 1}</b>
    <button className={'lrow' + (r.id === user.id ? ' me' : '')} onClick={() => open(r.id)}>
      <Avatar u={r} size={40} /><span><strong>{r.name}</strong><small className="mut">{r.college}</small></span>
      <em><League id={r.league} size={18} />{by === 'month' ? hm(r.month) : Math.round(r.pct) + '%'}</em></button></div>);
  const cur = lb?.leagues.find(l => l.id === lb.league), nxt = lb?.leagues[lb.leagues.indexOf(cur) + 1];
  const toNext = lb && nxt ? Math.min(100, ((lb.secs - cur.min * 3600) / ((nxt.min - cur.min) * 3600)) * 100) : 100;
  const myLeague = leagueOf(st?.month?.self || 0), grp = GROUPS[user.group || 'science'];
  return (<section data-tour="dash-main">
    <div className="card sum prof"><Avatar u={user} size={76} />
      <div className="pinfo"><h2 className="nm">{user.name}<League id={myLeague} size={24} /></h2><p className="mut">{user.college} · {user.batch} · {grp}</p>
        <div className="row wrapr"><Flame n={user.streak} lit={user.lit} size={24} /><PrintButton /></div></div>
      <Donut pct={calc(user.progress, user.revisions, subs)} size={92} stroke={9} /></div>
    {(user.queue || []).filter(k => partsDone(user.progress[k]) < 4).length > 0 && <div className="card"><h3>Currently studying</h3>
      {user.queue.filter(k => partsDone(user.progress[k]) < 4).map(k => { const c = chapterName(k); return c && <p className="cur" key={k}><strong>{c.ch}</strong><small className="mut">{c.sub}</small></p>; })}</div>}
    {st && <div className="statwrap">
      <div className="stats"><div className="legend"><span><i className="dot s" />Self study</span><span><i className="dot c" />Class & other</span></div>
        {[['Today', 'day'], ['Last 7 days', 'week'], ['This month', 'month']].map(([l, k]) =>
          <div className="card" key={k}><span className="mut">{l}</span><b><i className="dot s" />{hm(st[k].self || 0)}</b><em><i className="dot c" />{hm(st[k].class || 0)}</em></div>)}</div></div>}
    {sg && (sg.enabled ? sg.rows.length > 0 && <div className="card"><h3>Students from your college</h3>
      {sg.rows.map(r => <Row key={r.id} r={r} right={Math.round(r.pct) + '%'} />)}</div>
      : <div className="card between"><span className="mut">Turn on college suggestions to see students from your college.</span><button className="btn" onClick={enable}>Turn on</button></div>)}
    <div className="card lg" data-tour="leaderboard">
      <div className="between"><h3>{user.batch} · {grp}</h3>
        <div className="seg sm">{[['month', 'Monthly'], ['progress', 'Syllabus']].map(([k, l]) => <button key={k} className={by === k ? 'on' : ''} onClick={() => setBy(k)}>{l}</button>)}</div></div>
      {lb && <>
        <div className="hero" style={{ '--lg': LG[lb.league] }}>
          <League id={lb.league} size={64} />
          <div><h2>{lname(lb.league)} League</h2><p className="mut">{hm(lb.secs)} focused this month</p>
            {nxt && <><i className="pb"><b style={{ width: toNext + '%' }} /></i><small className="mut">{hm(lb.next.need)} more to reach {lb.next.name}</small></>}</div>
          <div className="rankbox"><b>#{lb.rank || '–'}</b><span>{lb.topPct ? `Top ${lb.topPct}%` : ''}</span></div>
        </div>
        <p className="between mut"><span>Season ends in</span><Countdown to={lb.seasonEnd} /></p>
        {by === 'month' && <div className="leagues">
          <button className={!lg ? 'on' : ''} onClick={() => setLg('')}>All</button>
          {lb.leagues.map(l => <button key={l.id} title={`${lb.counts[l.id]} students`} className={lg === l.id ? 'on' : ''} onClick={() => setLg(l.id)}><League id={l.id} size={16} />{l.name}<small>{l.min}h+</small></button>)}</div>}
        {lb.rows.length === 0 && <p className="mut">No one is in this league yet.</p>}
        {lb.rows.map((r, i) => <LRow key={r.id} r={r} i={i} />)}
        {lb.mine && <><p className="mut dots">···</p><LRow r={lb.mine} i={lb.mineIdx} /></>}
      </>}
    </div>
    {view && <div className="modal" onClick={() => setView(null)}><div className="card sheet" onClick={e => e.stopPropagation()}>
      <div className="between"><div className="who"><Avatar u={view} size={56} /><div><h2 className="nm">{view.name}<League id={view.league} size={22} /></h2><p className="mut">{view.college} · {view.batch} · {GROUPS[view.group || 'science']}</p></div></div><Donut pct={view.pct} size={84} stroke={9} /></div>
      <div className="row wrapr"><Flame n={view.streak} lit={view.lit} size={22} /><span className="mut">{lname(view.league)} league · {hm(view.month)} this month</span></div>
      {view.studying?.length > 0 && <><h3>Currently studying</h3>{view.studying.map(k => { const c = chapterName(k); return c && <p className="cur" key={k}><strong>{c.ch}</strong><small className="mut">{c.sub}</small></p>; })}</>}
      {view.contacts?.length > 0 && <><h3>Contact</h3><Contacts items={view.contacts} /></>}
      <h3>Progress</h3>
      {subjectsFor(view).map(s => <div className="mini" key={s.id}><span>{s.name}</span><i className="pb"><b style={{ width: (view.subjPct[s.id] || 0) + '%' }} /></i><small>{Math.round(view.subjPct[s.id] || 0)}%</small></div>)}
      <button className="btn" onClick={() => setView(null)}>Close</button></div></div>}
  </section>);
}

function Shop({ user, setUser }) {
  const [bgs, setBgs] = useState(null);
  useEffect(() => { fetch('/api/backgrounds').then(r => r.json()).then(setBgs).catch(() => setBgs([])); }, []);
  const act = async (p, t) => { try { setUser(await api('/shop/' + p, 'POST', { theme: t })); } catch (e) { alert(e.message); } };
  if (!bgs) return null;
  if (!bgs.length) return <div className="card" data-tour="shop-main"><h3>No backgrounds yet</h3><p className="mut">Add files named like default-bg.jpg or level2-bg.mp4 to the server/backgrounds folder. They show up here automatically.</p></div>;
  const using = bgs.some(b => b.id === user.theme) ? user.theme : 'default';
  return (<section className="grid" data-tour="shop-main">{bgs.map(b => (
    <div className="card" key={b.id}>
      <div className="sw"><Media b={b} preview /></div>
      <h3>{b.name}</h3>
      {b.id === 'default' || user.owned.includes(b.id)
        ? using === b.id ? <span className="chip">In use</span> : <button className="btn" onClick={() => act('use', b.id)}>Use background</button>
        : <button className="btn" disabled={user.coins < b.price} onClick={() => act('buy', b.id)}>Buy for <Ic n="coin" size={16} /> {b.price}</button>}
    </div>))}</section>);
}

const RULES = [
  ['Coins', 'Focused self study earns 1 coin per minute. Class and other time earns 1 coin every 2 minutes. Spend coins on new study backgrounds in the Backgrounds tab.'],
  ['Daily streak', 'Study at least 1 hour in a day (self study and class together) and your flame keeps burning. Tap the flame at the top to see a calendar of your days.'],
  ['Daily goal', 'Set how long you want to study each day. The ring on the Timer tab fills as you study, and celebrates when you reach it.'],
  ['Chapters', 'Every chapter has four parts: Concepts, Book, MCQ and CQ. It counts as complete only when all four are done. Then tick your revisions. You choose how many revisions count in Settings.'],
  ['To-do', 'Bookmark up to 5 chapters to finish first. Other students see the unfinished ones as "Currently studying".'],
  ['Leagues', 'Your focused study hours this month decide your league: Bronze, Silver from 20h, Gold from 50h, Platinum from 100h and Diamond from 150h. Rankings are within your batch and group, and reset every month.'],
  ['Privacy', 'Your contacts stay hidden unless you choose to show them, and college suggestions are opt-in. You can change both in Settings.'],
];
const TOUR = [
  { title: 'Welcome to Study Forest', rules: true },
  { tab: 'timer', sel: '[data-tour=timer-main]', title: 'Study timer', text: 'Pick Focused self study or Class & other, then press Start. A calm scene opens while you study. Use the cross at the top right to leave it, and the timer keeps running.' },
  { tab: 'timer', sel: '[data-tour=goal]', title: 'Daily goal ring', text: 'Tap the ring to set how long you want to study each day. It fills as you study.' },
  { tab: 'progress', sel: '[data-tour=firstchap]', title: 'Chapters have four parts', text: 'Tap the box to open Concepts, Book, MCQ and CQ. The box fills as you finish parts, and revisions unlock when all four are done. The bookmark adds the chapter to your to-do list.' },
  { tab: 'progress', sel: '[data-tour=todo]', title: 'Your to-do list', text: 'Keep up to 5 chapters here to focus on first. Classmates can see what you are currently studying.' },
  { tab: 'dash', sel: '[data-tour=leaderboard]', title: 'Leagues and rankings', text: 'Your monthly focused hours place you in a league. Tap a league to see its ranking, and open any student to see their progress.' },
  { tab: 'shop', sel: '[data-tour=shop-main]', title: 'Backgrounds', text: 'Spend your coins on new backgrounds that play while you study.' },
  { tab: 'shop', sel: '[data-tour=streak]', title: 'Daily streak', text: 'Study 1 hour a day to keep it burning. Tap the flame for your streak calendar.' },
  { tab: 'shop', sel: '[data-tour=settings]', title: 'Settings', text: 'Change your profile, revisions counted, contacts and privacy here, and replay this tour any time.' },
  { title: "You're all set", text: 'Press Start on the Timer tab when you are ready. Good luck with your studies.' },
];

function Tour({ step, setStep, setTab, onDone }) {
  const s = TOUR[step], [rect, setRect] = useState(null);
  const measure = () => { const el = s.sel && document.querySelector(s.sel); if (!el) return setRect(null); const b = el.getBoundingClientRect(); setRect({ x: b.left, y: b.top, w: b.width, h: b.height }); };
  useEffect(() => {
    setRect(null); if (s.tab) setTab(s.tab);
    if (!s.sel) return;
    const t = setTimeout(() => { const el = document.querySelector(s.sel); if (el) { el.scrollIntoView({ block: 'center' }); setTimeout(measure, 80); } }, 450);
    addEventListener('resize', measure);
    return () => { clearTimeout(t); removeEventListener('resize', measure); };
  }, [step]);
  const vw = innerWidth, vh = innerHeight, w = Math.min(s.rules ? 440 : 360, vw - 24);
  let st;
  if (!rect || rect.h > vh * 0.55) st = rect ? { left: (vw - w) / 2, bottom: 96, width: w } : { left: (vw - w) / 2, top: '50%', transform: 'translateY(-50%)', width: w };
  else { const below = rect.y + rect.h + 230 < vh; st = { width: w, left: Math.min(Math.max(12, rect.x + rect.w / 2 - w / 2), vw - w - 12), top: below ? rect.y + rect.h + 16 : Math.max(12, rect.y - 226) }; }
  const last = step === TOUR.length - 1;
  return (<div className="tour"><div className="tourclick" />
    {rect ? <div className="spot" style={{ left: rect.x - 6, top: rect.y - 6, width: rect.w + 12, height: rect.h + 12 }} /> : <div className="tourbg" />}
    <div className="tip card" style={st} role="dialog" aria-label={s.title}>
      <h3>{s.title}</h3>
      {s.rules ? <ul className="rules">{RULES.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}</ul> : <p className="mut">{s.text}</p>}
      <div className="between"><span className="mut">{step + 1} / {TOUR.length}</span>
        <div className="row">{!last && <button className="link" onClick={onDone}>Skip</button>}{step > 0 && <button className="btn ghost sm" onClick={() => setStep(step - 1)}>Back</button>}
          <button className="btn sm" onClick={() => (last ? onDone() : setStep(step + 1))}>{last ? 'Finish' : step === 0 ? 'Start tour' : 'Next'}</button></div></div>
    </div></div>);
}

function TreeMark() {
  return <svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true"><path d="M16 3l8 10h-4l6 8h-6l4 5H8l4-5H6l6-8H8z" fill="#1d5a45" /><rect x="14.5" y="26" width="3" height="4" fill="#5a3a2a" /></svg>;
}
function Stamp() {
  return (<svg className="stamp" viewBox="0 0 200 200" role="img" aria-label="Study Forest verified authentic progress data">
    <defs><path id="stc" d="M100 100 m-74 0 a74 74 0 1 1 148 0 a74 74 0 1 1 -148 0" /></defs>
    <circle cx="100" cy="100" r="95" fill="none" stroke="currentColor" strokeWidth="3" />
    <circle cx="100" cy="100" r="88" fill="none" stroke="currentColor" strokeWidth="1" />
    <circle cx="100" cy="100" r="58" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <text fontSize="13" fontWeight="700" fill="currentColor" textLength="458" lengthAdjust="spacing"><textPath href="#stc">STUDY FOREST VERIFIED · AUTHENTIC PROGRESS DATA ·</textPath></text>
    <path d="M100 66l15 19h-7l11 15h-11l7 9H85l7-9H81l11-15h-7z" fill="currentColor" />
    <text x="100" y="128" textAnchor="middle" fontSize="13" fontWeight="700" letterSpacing="3" fill="currentColor">VERIFIED</text>
  </svg>);
}

function Report({ r, onClose }) {
  const date = new Date(r.issued).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const since = r.joined ? new Date(r.joined).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : null;
  const link = `${location.origin}/?u=${r.id}`, h1 = s => (s / 3600).toFixed(1), total = r.self + r.class;
  return createPortal(<div className="rpt-wrap" onClick={onClose}>
    <div className="rpt-bar" onClick={e => e.stopPropagation()}><button className="btn" onClick={() => window.print()}><Ic n="print" size={18} />Print or save as PDF</button><button className="btn ghost" onClick={onClose}>Close</button></div>
    <article className="rpt" onClick={e => e.stopPropagation()}>
      <header className="rh"><div className="brand"><TreeMark /><div><b>Study Forest</b><span>Student progress testimony</span></div></div><time dateTime={r.issued}>{date}</time></header>
      <h1>Statement of Study Progress</h1>
      <p className="lead">This is to certify that <b>{r.name}</b>, a {r.level} {GROUPS[r.group]} student of <b>{r.college}</b> (batch {r.batch}), has kept the study record set out below on Study Forest{since ? `, where they have been a member since ${since}` : ''}. Every figure in this statement was calculated from the logged study sessions and ticked chapters on the student's account.</p>
      <div className="kp">
        <div><b>{h1(total)}<small> h</small></b><span>Total study time</span></div>
        <div><b>{Math.round(r.pct)}<small>%</small></b><span>Syllabus complete</span></div>
        <div><b>{r.chapters.done}<small> / {r.chapters.total}</small></b><span>Chapters completed</span></div>
        <div><b>{r.revisions.done}<small> / {r.revisions.possible}</small></b><span>Revisions done</span></div>
      </div>
      <h2>Study habits</h2>
      <p>Across {r.sessions} study sessions on {r.days} different days, {r.name.split(' ')[0]} studied for {h1(total)} hours in total: {h1(r.self)} hours of focused self study and {h1(r.class)} hours of class and other study. The daily target of one hour was met on {r.goalDays} of those days. The current streak stands at {r.streak} {r.streak === 1 ? 'day' : 'days'} and the longest streak is {r.best}. This month alone, {h1(r.month)} hours of focused self study have been recorded.</p>
      <h2>Syllabus by subject</h2>
      <table className="rt"><thead><tr><th>Subject</th><th>Chapters</th><th>Revisions</th><th>Progress</th></tr></thead><tbody>
        {r.subjects.map(s => <tr key={s.name}><td>{s.name}</td><td>{s.done} of {s.total}</td><td>{s.revs} of {s.total * r.revisionsCounted}</td>
          <td><span className="rbar"><i style={{ width: s.pct + '%' }} /></span><b>{Math.round(s.pct)}%</b></td></tr>)}</tbody></table>
      <p className="note">A chapter counts as completed only when its four parts (concepts, book, MCQ and CQ) are all done. Syllabus percentage gives partial credit for parts finished and includes {r.revisionsCounted} revision {r.revisionsCounted === 1 ? 'round' : 'rounds'} per chapter.</p>
      <footer className="rf"><div className="sig"><span className="line" /><b>Study Forest Records</b><small>Issued on {date}</small><small>Student profile: <a href={link}>{link}</a></small></div><Stamp /></footer>
    </article></div>, document.body);
}

function PrintButton() {
  const [rep, setRep] = useState(null), [busy, setBusy] = useState(false);
  const open = async () => { setBusy(true); try { setRep(await api('/report')); } catch (e) { alert(e.message); } setBusy(false); };
  return (<><button className="btn ghost sm" onClick={open} disabled={busy}><Ic n="print" size={16} />Print report</button>{rep && <Report r={rep} onClose={() => setRep(null)} />}</>);
}

function PublicProfile({ id }) {
  const [p, setP] = useState(null), [err, setErr] = useState('');
  useEffect(() => { fetch('/api/public/' + id).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error); setP(j); }).catch(e => setErr(e.message)); }, [id]);
  if (err) return <main className="center"><div className="card auth"><h2>Profile not found</h2><p className="mut">{err}</p><a className="btn" href="/">Open Study Forest</a></div></main>;
  if (!p) return null;
  return (<main className="center"><div className="card sheet pub">
    <div className="between"><div className="who"><Avatar u={p} size={64} /><div><h2>{p.name}</h2><p className="mut">{p.college} · {p.batch} · {GROUPS[p.group]}</p></div></div><Donut pct={p.pct} size={88} stroke={9} /></div>
    <div className="row"><Flame n={p.streak} lit={p.lit} size={22} /><span className="mut">day streak</span></div>
    {p.studying.length > 0 && <><h3>Currently studying</h3>{p.studying.map(k => { const c = chapterName(k); return c && <p className="cur" key={k}><strong>{c.ch}</strong><small className="mut">{c.sub}</small></p>; })}</>}
    <h3>Progress</h3>
    {p.subjects.map(s => <div className="mini" key={s.name}><span>{s.name}</span><i className="pb"><b style={{ width: s.pct + '%' }} /></i><small>{Math.round(s.pct)}%</small></div>)}
    <a className="btn ghost" href="/">Open Study Forest</a>
  </div></main>);
}
