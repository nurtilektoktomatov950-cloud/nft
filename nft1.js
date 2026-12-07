// GiftBattle — Telegram mini app (Cloudflare Worker + D1). Только игровая валюта, без покупок и вывода.
// Secrets: BOT_TOKEN, WEBHOOK_SECRET. Optional env: OWNER_IDS="id1,id2"
const APP_NAME = 'GiftBattle';
const OWNERS = ['5885442628'];
const START_COINS = 1000;
const SELL_RATE = 0.85;
const RTP_MINES = 0.97, RTP_X = 0.97;
const XS = [2, 3, 10, 50];
const UPG_X = [1.5, 2, 3, 5, 10];

// ---- каталог подарков [название, эмодзи, базовая цена] ----
const GIFTS = [
  ['Сердце','❤️',50],['Леденец','🍭',70],['Мишка','🧸',80],['Печенье-сердце','🍪',90],['Подарок','🎁',100],
  ['Яйцо','🥚',100],['Календарь','📅',100],['Колпак Санты','🎅',110],['Роза','🌹',120],['Носок','🧦',130],
  ['Свеча','🕯️',140],['Бенгальский огонь','🎇',150],['Торт','🎂',160],['Букет','💐',200],['Ракета','🚀',250],
  ['Шампанское','🍾',300],['Кубок','🏆',400],['Кольцо','💍',600],['Алмаз','💎',900],
  ['Шапка шута','🃏',1200],['Испуганный кот','🙀',1500],['Зелье любви','🧪',1800],['Лампа джинна','🪔',2200],
  ['Кукла вуду','🪆',2500],['Электро-череп','💀',3000],['Змея','🐍',3500],['Хрустальный шар','🔮',4000],
  ['Метла ведьмы','🧹',4500],['Проигрыватель','🎵',5000],
  ['Кольцо с гемом','💠',8000],['Швейцарские часы','⌚',10000],['Цилиндр','🎩',12000],['Мини-Оскар','🏅',15000],
  ['Парфюм','🧴',18000],['Шлем неко','🐱',22000],['Осколок звезды','✨',28000],
  ['Вечная роза','🥀',60000],['Персик','🍑',80000],['Сумка добычи','💰',100000],['Кольцо связи','💞',130000],
  ['Алмазное кольцо','💎',160000],['Медальон-сердце','❤️‍🔥',190000],
  ['Кепка Дурова','🧢',400000],['Плюшевый Пепе','🐸',1000000],
];
const SKINS = { n: { name: '', m: 1 }, gold: { name: 'Золотой', m: 1.3 }, void: { name: 'Космос', m: 1.5 }, rad: { name: 'Радиоактивный', m: 1.8 } };
function rarity(v) { return v < 1000 ? 0 : v < 6000 ? 1 : v < 30000 ? 2 : v < 250000 ? 3 : 4; }

// ---- кейсы ----
const CASES = [
  { id: 'free', name: 'Ежедневный', emoji: '🎁', price: 0, skin: 'n', ev: 140, lo: 0, hi: 600, daily: true },
  { id: 'start', name: 'Стартовый', emoji: '📦', price: 500, skin: 'n', ev: 460, lo: 0, hi: 6000 },
  { id: 'gold', name: 'Золотой', emoji: '🪙', price: 3000, skin: 'gold', ev: 2760, lo: 300, hi: 30000 },
  { id: 'void', name: 'Космос', emoji: '🌌', price: 12000, skin: 'void', ev: 11000, lo: 800, hi: 200000 },
  { id: 'rad', name: 'Радиоактив', emoji: '☢️', price: 40000, skin: 'rad', ev: 37000, lo: 2000, hi: 400000 },
  { id: 'myth', name: 'Мифик', emoji: '👑', price: 150000, skin: 'void', ev: 138000, lo: 8000, hi: 1000000 },
];
const catCache = {};
function caseItems(c) {
  if (catCache[c.id]) return catCache[c.id];
  const m = SKINS[c.skin].m;
  const cand = [];
  GIFTS.forEach((g, i) => { const v = Math.round(g[2] * m); if (g[2] >= c.lo && g[2] <= c.hi) cand.push({ g: i, v }); });
  const evAt = a => { let s = 0, w = 0; for (const x of cand) { const q = Math.pow(x.v, -a); s += q * x.v; w += q; } return s / w; };
  let lo = -4, hi = 9;
  for (let k = 0; k < 80; k++) { const mid = (lo + hi) / 2; if (evAt(mid) > c.ev) lo = mid; else hi = mid; }
  const a = (lo + hi) / 2; let W = 0;
  for (const x of cand) { x.w = Math.pow(x.v, -a); W += x.w; }
  for (const x of cand) x.p = x.w / W;
  cand.sort((p, q) => p.v - q.v);
  return (catCache[c.id] = cand);
}

// ---- прокачка кликера ----
const UP = {
  tap: { name: 'Сила клика', base: 60, f: 1.55, max: 60 },
  en: { name: 'Энергия', base: 80, f: 1.5, max: 60 },
  regen: { name: 'Восстановление', base: 120, f: 1.6, max: 40 },
  inc: { name: 'Пассивный доход', base: 400, f: 1.7, max: 50 },
};
const upCost = (k, lvl) => Math.floor(UP[k].base * Math.pow(UP[k].f, lvl));
const tapPower = u => 1 + u.tap_lvl;
const enMax = u => 500 + u.en_lvl * 100;
const regen = u => 1 + u.regen_lvl * 0.5;
const incHour = u => u.inc_lvl * 60;
const INC_CAP_H = 4;
const levelOf = earned => Math.floor(Math.sqrt(Math.max(0, earned) / 400)) + 1;

// ---- утилиты ----
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const now = () => Date.now();
function rnd() { const a = new Uint32Array(2); crypto.getRandomValues(a); return (a[0] * 2097152 + (a[1] >>> 11)) / 9007199254740992; }
function rint(n) { return Math.floor(rnd() * n); }
function pick(items) { let r = rnd(), s = 0; for (const x of items) { s += x.p; if (r < s) return x; } return items[items.length - 1]; }
const num = (v, d = 0) => { v = Number(v); return Number.isFinite(v) ? v : d; };
const esc = s => String(s || '').replace(/[<>&]/g, '');

async function hmac(key, msg) {
  const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? new TextEncoder().encode(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg)));
}
const hex = u => [...u].map(b => b.toString(16).padStart(2, '0')).join('');
async function verifyInit(env, init) {
  try {
    const p = new URLSearchParams(init); const h = p.get('hash'); if (!h) return null;
    p.delete('hash');
    const s = [...p.entries()].map(([k, v]) => k + '=' + v).sort().join('\n');
    const secret = await hmac('WebAppData', env.BOT_TOKEN);
    if (hex(await hmac(secret, s)) !== h) return null;
    if (now() / 1000 - num(p.get('auth_date')) > 7 * 86400) return null;
    const u = JSON.parse(p.get('user') || 'null'); if (!u || !u.id) return null;
    return { id: String(u.id), name: [u.first_name, u.last_name].filter(Boolean).join(' ').slice(0, 40) || 'Игрок', uname: (u.username || '').toLowerCase(), sp: p.get('start_param') || '' };
  } catch { return null; }
}

async function tg(env, m, body) {
  try { const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${m}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); return await r.json(); } catch { return null; }
}
const appBtn = (url, t = '🎮 Открыть') => ({ inline_keyboard: [[{ text: t, web_app: { url } }]] });

let inited = false;
async function init(env) {
  if (inited) return;
  const q = [
    `CREATE TABLE IF NOT EXISTS n_users(id TEXT PRIMARY KEY, name TEXT, uname TEXT, coins INTEGER DEFAULT 1000, earned INTEGER DEFAULT 0, tap_lvl INTEGER DEFAULT 0, en_lvl INTEGER DEFAULT 0, regen_lvl INTEGER DEFAULT 0, inc_lvl INTEGER DEFAULT 0, energy REAL DEFAULT 500, en_ts INTEGER DEFAULT 0, tap_ts INTEGER DEFAULT 0, inc_ts INTEGER DEFAULT 0, daily_ts INTEGER DEFAULT 0, opened INTEGER DEFAULT 0, best INTEGER DEFAULT 0, tapped INTEGER DEFAULT 0, wins INTEGER DEFAULT 0, ref_by TEXT DEFAULT '', ref_paid INTEGER DEFAULT 0, ts INTEGER DEFAULT 0)`,
    `CREATE TABLE IF NOT EXISTS n_items(id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT, g INTEGER, skin TEXT, v INTEGER, ts INTEGER)`,
    `CREATE INDEX IF NOT EXISTS n_items_uid ON n_items(uid)`,
    `CREATE TABLE IF NOT EXISTS n_mines(uid TEXT PRIMARY KEY, bet INTEGER, m INTEGER, mines TEXT, rev TEXT, ts INTEGER)`,
    `CREATE TABLE IF NOT EXISTS n_trades(id INTEGER PRIMARY KEY AUTOINCREMENT, a TEXT, b TEXT, give TEXT, want TEXT, st TEXT, ts INTEGER)`,
  ];
  for (const s of q) await env.DB.prepare(s).run();
  inited = true;
}

async function getUser(env, au) {
  let u = await env.DB.prepare('SELECT * FROM n_users WHERE id=?').bind(au.id).first();
  const t = now();
  if (!u) {
    let ref = ''; if (/^ref_\d+$/.test(au.sp) && au.sp.slice(4) !== au.id) ref = au.sp.slice(4);
    await env.DB.prepare('INSERT OR IGNORE INTO n_users(id,name,uname,coins,energy,en_ts,inc_ts,ref_by,ts) VALUES(?,?,?,?,?,?,?,?,?)').bind(au.id, au.name, au.uname, START_COINS, 500, t, t, ref, t).run();
    u = await env.DB.prepare('SELECT * FROM n_users WHERE id=?').bind(au.id).first();
  } else if (u.name !== au.name || u.uname !== au.uname) {
    await env.DB.prepare('UPDATE n_users SET name=?,uname=? WHERE id=?').bind(au.name, au.uname, au.id).run();
    u.name = au.name; u.uname = au.uname;
  }
  if (!u.ref_by && /^ref_\d+$/.test(au.sp) && au.sp.slice(4) !== au.id && !u.ref_paid && u.earned < 500) {
    await env.DB.prepare("UPDATE n_users SET ref_by=? WHERE id=? AND ref_by=''").bind(au.sp.slice(4), au.id).run(); u.ref_by = au.sp.slice(4);
  }
  if (u.ref_by && !u.ref_paid && u.earned >= 3000) {
    const r = await env.DB.prepare('UPDATE n_users SET ref_paid=1 WHERE id=? AND ref_paid=0').bind(u.id).run();
    if (r.meta && r.meta.changes) {
      await env.DB.batch([
        env.DB.prepare('UPDATE n_users SET coins=coins+2500 WHERE id=?').bind(u.id),
        env.DB.prepare('UPDATE n_users SET coins=coins+2500 WHERE id=?').bind(u.ref_by),
      ]);
      u.coins += 2500; u.ref_paid = 1;
    }
  }
  return u;
}
const curEnergy = (u, t = now()) => Math.min(enMax(u), u.energy + regen(u) * Math.max(0, t - u.en_ts) / 1000);
const incPending = (u, t = now()) => Math.floor(incHour(u) * Math.min(INC_CAP_H, Math.max(0, t - u.inc_ts) / 3600000));

function pubUser(u) {
  const t = now();
  return {
    id: u.id, name: u.name, uname: u.uname, coins: u.coins, earned: u.earned, level: levelOf(u.earned), opened: u.opened, best: u.best, tapped: u.tapped, wins: u.wins,
    tap: u.tap_lvl, en: u.en_lvl, regen: u.regen_lvl, inc: u.inc_lvl,
    power: tapPower(u), energy: Math.floor(curEnergy(u, t)), enMax: enMax(u), regenS: regen(u), incH: incHour(u), pending: incPending(u, t), incCap: INC_CAP_H,
    dailyIn: Math.max(0, u.daily_ts + 86400000 - t),
    costs: Object.fromEntries(Object.keys(UP).map(k => [k, num(u[k + '_lvl']) >= UP[k].max ? 0 : upCost(k, u[k + '_lvl'])])),
    ref: u.ref_by ? 1 : 0, now: t,
  };
}
const itemOut = r => ({ id: r.id, g: r.g, skin: r.skin, v: r.v });
async function items(env, uid) { return (await env.DB.prepare('SELECT id,g,skin,v FROM n_items WHERE uid=? ORDER BY v DESC,id DESC LIMIT 600').bind(uid).all()).results || []; }
async function spend(env, uid, n) { const r = await env.DB.prepare('UPDATE n_users SET coins=coins-? WHERE id=? AND coins>=?').bind(n, uid, n).run(); return !!(r.meta && r.meta.changes); }
async function addCoins(env, uid, n, earn = true) { await env.DB.prepare('UPDATE n_users SET coins=coins+?, earned=earned+? WHERE id=?').bind(n, earn ? n : 0, uid).run(); }
async function addItem(env, uid, g, skin, v) { const r = await env.DB.prepare('INSERT INTO n_items(uid,g,skin,v,ts) VALUES(?,?,?,?,?)').bind(uid, g, skin, v, now()).run(); return r.meta.last_row_id; }

// ---- мины ----
const MINE_CELLS = 25;
function minesMult(m, k) { let x = 1; for (let i = 0; i < k; i++) x *= (MINE_CELLS - i) / (MINE_CELLS - m - i); return Math.floor(x * RTP_MINES * 100) / 100; }
function parseJ(s, d) { try { return JSON.parse(s); } catch { return d; } }

// ---- API ----
async function api(env, req, path, origin) {
  const body = await req.json().catch(() => ({}));
  const au = await verifyInit(env, req.headers.get('x-init') || '');
  if (!au) return J({ err: 'auth' }, 401);
  await init(env);
  const u = await getUser(env, au);
  const t = now();
  const A = path;

  if (A === 'state') {
    const inv = await items(env, u.id);
    const m = await env.DB.prepare('SELECT * FROM n_mines WHERE uid=?').bind(u.id).first();
    const tr = await env.DB.prepare("SELECT COUNT(*) c FROM n_trades WHERE b=? AND st='open'").bind(u.id).first();
    return J({ u: pubUser(u), inv: inv.map(itemOut), mines: m ? { bet: m.bet, m: m.m, rev: parseJ(m.rev, []), mult: minesMult(m.m, parseJ(m.rev, []).length) } : null, tradesIn: tr ? tr.c : 0 });
  }

  if (A === 'tap') {
    let n = Math.floor(num(body.n)); if (n < 1) return J({ err: 'bad' }, 400);
    const en = curEnergy(u, t);
    const dt = Math.max(1, (t - u.tap_ts) / 1000);
    n = Math.min(n, Math.floor(en), Math.floor(14 * dt) + 20);
    if (n < 1) return J({ u: pubUser(u), got: 0 });
    const gain = n * tapPower(u);
    await env.DB.prepare('UPDATE n_users SET coins=coins+?, earned=earned+?, tapped=tapped+?, energy=?, en_ts=?, tap_ts=? WHERE id=?').bind(gain, gain, n, en - n, t, t, u.id).run();
    u.coins += gain; u.earned += gain; u.tapped += n; u.energy = en - n; u.en_ts = t; u.tap_ts = t;
    return J({ u: pubUser(u), got: gain });
  }

  if (A === 'claim') {
    const p = incPending(u, t);
    if (p < 1) return J({ u: pubUser(u), got: 0 });
    await env.DB.prepare('UPDATE n_users SET coins=coins+?, earned=earned+?, inc_ts=? WHERE id=?').bind(p, p, t, u.id).run();
    u.coins += p; u.earned += p; u.inc_ts = t;
    return J({ u: pubUser(u), got: p });
  }

  if (A === 'upgrade') {
    const k = String(body.k); if (!UP[k]) return J({ err: 'bad' }, 400);
    const lvl = u[k + '_lvl']; if (lvl >= UP[k].max) return J({ err: 'Максимальный уровень' });
    const c = upCost(k, lvl);
    if (!(await spend(env, u.id, c))) return J({ err: 'Не хватает монет' });
    if (k === 'en' || k === 'regen') { const en = curEnergy(u, t); await env.DB.prepare(`UPDATE n_users SET ${k}_lvl=${k}_lvl+1, energy=?, en_ts=? WHERE id=?`).bind(en, t, u.id).run(); u.energy = en; u.en_ts = t; }
    else if (k === 'inc') { const p = incPending(u, t); await env.DB.prepare('UPDATE n_users SET inc_lvl=inc_lvl+1, coins=coins+?, earned=earned+?, inc_ts=? WHERE id=?').bind(p, p, t, u.id).run(); u.coins += p; u.earned += p; u.inc_ts = t; }
    else await env.DB.prepare(`UPDATE n_users SET ${k}_lvl=${k}_lvl+1 WHERE id=?`).bind(u.id).run();
    u.coins -= c; u[k + '_lvl']++;
    return J({ u: pubUser(u) });
  }

  if (A === 'meta') {
    if (!botName) botName = (await tg(env, 'getMe', {}))?.result?.username || '';
    return J({
      app: APP_NAME, bot: botName, gifts: GIFTS.map(g => [g[0], g[1], g[2]]), skins: SKINS, xs: XS, upgX: UPG_X, sellRate: SELL_RATE,
      cases: CASES.map(c => ({ id: c.id, name: c.name, emoji: c.emoji, price: c.price, skin: c.skin, daily: !!c.daily, items: caseItems(c).map(x => ({ g: x.g, v: x.v, p: x.p })) })),
      up: Object.fromEntries(Object.entries(UP).map(([k, v]) => [k, v.name])),
    });
  }

  if (A === 'open') {
    const c = CASES.find(x => x.id === body.c); if (!c) return J({ err: 'bad' }, 400);
    let cnt = Math.max(1, Math.min(5, Math.floor(num(body.n, 1))));
    if (c.daily) {
      cnt = 1;
      const r = await env.DB.prepare('UPDATE n_users SET daily_ts=? WHERE id=? AND daily_ts<=?').bind(t, u.id, t - 86400000).run();
      if (!(r.meta && r.meta.changes)) return J({ err: 'Бесплатный кейс уже открыт', dailyIn: Math.max(0, u.daily_ts + 86400000 - t) });
    } else {
      const cost = c.price * cnt;
      if (!(await spend(env, u.id, cost))) return J({ err: 'Не хватает монет' });
      u.coins -= cost;
    }
    const pool = caseItems(c), out = []; let best = 0;
    for (let i = 0; i < cnt; i++) {
      const w = pick(pool);
      const id = await addItem(env, u.id, w.g, c.skin, w.v);
      out.push({ id, g: w.g, skin: c.skin, v: w.v }); if (w.v > best) best = w.v;
    }
    await env.DB.prepare('UPDATE n_users SET opened=opened+?, best=MAX(best,?) WHERE id=?').bind(cnt, best, u.id).run();
    u.opened += cnt; u.best = Math.max(u.best, best);
    if (c.daily) u.daily_ts = t;
    return J({ u: pubUser(u), out });
  }

  if (A === 'sell') {
    const ids = [...new Set((Array.isArray(body.ids) ? body.ids : []).map(x => Math.floor(num(x))).filter(x => x > 0))].slice(0, 300);
    if (!ids.length) return J({ err: 'bad' }, 400);
    const rows = (await env.DB.prepare(`SELECT id,v FROM n_items WHERE uid=? AND id IN (${ids.map(() => '?').join(',')})`).bind(u.id, ...ids).all()).results || [];
    if (!rows.length) return J({ err: 'Нет предметов' });
    let sum = 0; for (const r of rows) sum += Math.floor(r.v * SELL_RATE);
    await env.DB.batch([
      env.DB.prepare(`DELETE FROM n_items WHERE uid=? AND id IN (${rows.map(() => '?').join(',')})`).bind(u.id, ...rows.map(r => r.id)),
      env.DB.prepare('UPDATE n_users SET coins=coins+? WHERE id=?').bind(sum, u.id),
    ]);
    u.coins += sum;
    return J({ u: pubUser(u), sold: rows.map(r => r.id), got: sum });
  }

  // ---- мины ----
  if (A === 'mines_start') {
    const bet = Math.floor(num(body.bet)), m = Math.floor(num(body.m));
    if (bet < 10 || bet > 200000) return J({ err: 'Ставка 10 – 200 000' });
    if (m < 1 || m > 24) return J({ err: 'Мин от 1 до 24' });
    const ex = await env.DB.prepare('SELECT uid FROM n_mines WHERE uid=?').bind(u.id).first();
    if (ex) return J({ err: 'Сначала закончи текущую игру' });
    if (!(await spend(env, u.id, bet))) return J({ err: 'Не хватает монет' });
    const cells = [...Array(MINE_CELLS).keys()]; for (let i = cells.length - 1; i > 0; i--) { const j = rint(i + 1);[cells[i], cells[j]] = [cells[j], cells[i]]; }
    await env.DB.prepare('INSERT OR REPLACE INTO n_mines(uid,bet,m,mines,rev,ts) VALUES(?,?,?,?,?,?)').bind(u.id, bet, m, JSON.stringify(cells.slice(0, m)), '[]', t).run();
    u.coins -= bet;
    return J({ u: pubUser(u), mines: { bet, m, rev: [], mult: 1 } });
  }
  if (A === 'mines_pick') {
    const g = await env.DB.prepare('SELECT * FROM n_mines WHERE uid=?').bind(u.id).first();
    if (!g) return J({ err: 'Нет активной игры' });
    const i = Math.floor(num(body.i, -1)); if (i < 0 || i >= MINE_CELLS) return J({ err: 'bad' }, 400);
    const mines = parseJ(g.mines, []), rev = parseJ(g.rev, []);
    if (rev.includes(i)) return J({ err: 'Уже открыто' });
    if (mines.includes(i)) {
      await env.DB.prepare('DELETE FROM n_mines WHERE uid=?').bind(u.id).run();
      return J({ u: pubUser(u), boom: true, mines, rev, lost: g.bet });
    }
    rev.push(i);
    const mult = minesMult(g.m, rev.length);
    if (rev.length >= MINE_CELLS - g.m) {
      const win = Math.floor(g.bet * mult);
      await env.DB.batch([env.DB.prepare('DELETE FROM n_mines WHERE uid=?').bind(u.id), env.DB.prepare('UPDATE n_users SET coins=coins+?, earned=earned+?, wins=wins+1 WHERE id=?').bind(win, Math.max(0, win - g.bet), u.id)]);
      u.coins += win;
      return J({ u: pubUser(u), done: true, win, mult, mines, rev });
    }
    await env.DB.prepare('UPDATE n_mines SET rev=? WHERE uid=?').bind(JSON.stringify(rev), u.id).run();
    return J({ u: pubUser(u), safe: true, rev, mult, next: minesMult(g.m, rev.length + 1) });
  }
  if (A === 'mines_cash') {
    const g = await env.DB.prepare('SELECT * FROM n_mines WHERE uid=?').bind(u.id).first();
    if (!g) return J({ err: 'Нет активной игры' });
    const rev = parseJ(g.rev, []); if (!rev.length) return J({ err: 'Открой хотя бы одну клетку' });
    const mult = minesMult(g.m, rev.length), win = Math.floor(g.bet * mult);
    await env.DB.batch([env.DB.prepare('DELETE FROM n_mines WHERE uid=?').bind(u.id), env.DB.prepare('UPDATE n_users SET coins=coins+?, earned=earned+?, wins=wins+1 WHERE id=?').bind(win, Math.max(0, win - g.bet), u.id)]);
    u.coins += win;
    return J({ u: pubUser(u), win, mult, mines: parseJ(g.mines, []), rev });
  }

  // ---- иксы ----
  if (A === 'x') {
    const bet = Math.floor(num(body.bet)), x = num(body.x);
    if (!XS.includes(x)) return J({ err: 'bad' }, 400);
    if (bet < 10 || bet > 200000) return J({ err: 'Ставка 10 – 200 000' });
    if (!(await spend(env, u.id, bet))) return J({ err: 'Не хватает монет' });
    const p = RTP_X / x, win = rnd() < p;
    let shown = x;
    if (!win) { const other = [0, ...XS.filter(v => v !== x)]; shown = other[rint(other.length)]; }
    const pay = win ? bet * x : 0;
    if (win) await env.DB.prepare('UPDATE n_users SET coins=coins+?, earned=earned+?, wins=wins+1 WHERE id=?').bind(pay, pay - bet, u.id).run();
    u.coins += pay - bet;
    return J({ u: pubUser(u), win, shown, pay, chance: p });
  }

  // ---- апгрейд предмета ----
  if (A === 'upgrade_item') {
    const id = Math.floor(num(body.id)), x = num(body.x);
    if (!UPG_X.includes(x)) return J({ err: 'bad' }, 400);
    const it = await env.DB.prepare('SELECT * FROM n_items WHERE id=? AND uid=?').bind(id, u.id).first();
    if (!it) return J({ err: 'Нет предмета' });
    const target = it.v * x;
    let best = -1, bd = Infinity;
    GIFTS.forEach((g, i) => { if (g[2] > it.v) { const d = Math.abs(g[2] - target); if (d < bd) { bd = d; best = i; } } });
    if (best < 0) return J({ err: 'Выше апгрейда нет' });
    const tv = GIFTS[best][2];
    const chance = Math.min(0.9, 0.95 * it.v / tv);
    const win = rnd() < chance;
    await env.DB.prepare('DELETE FROM n_items WHERE id=? AND uid=?').bind(id, u.id).run();
    let got = null;
    if (win) { const nid = await addItem(env, u.id, best, 'n', tv); got = { id: nid, g: best, skin: 'n', v: tv }; await env.DB.prepare('UPDATE n_users SET wins=wins+1, best=MAX(best,?) WHERE id=?').bind(tv, u.id).run(); }
    return J({ u: pubUser(u), win, chance, got, target: { g: best, v: tv }, lost: id });
  }

  // ---- друзья / трейды ----
  if (A === 'find') {
    const q = String(body.q || '').trim().replace(/^@/, '').toLowerCase();
    if (!q) return J({ err: 'Введи @ник или ID' });
    const r = /^\d+$/.test(q) ? await env.DB.prepare('SELECT id,name,uname,earned FROM n_users WHERE id=?').bind(q).first() : await env.DB.prepare('SELECT id,name,uname,earned FROM n_users WHERE uname=?').bind(q).first();
    if (!r) return J({ err: 'Игрок не найден. Он должен хотя бы раз открыть игру' });
    return J({ p: { id: r.id, name: r.name, uname: r.uname, level: levelOf(r.earned) }, inv: (await items(env, r.id)).map(itemOut) });
  }
  if (A === 'gift') {
    const to = String(body.to || ''), ids = [...new Set((body.ids || []).map(x => Math.floor(num(x))).filter(x => x > 0))].slice(0, 50);
    if (!ids.length || to === u.id) return J({ err: 'bad' }, 400);
    const r = await env.DB.prepare('SELECT id,name FROM n_users WHERE id=?').bind(to).first(); if (!r) return J({ err: 'Игрок не найден' });
    const rows = (await env.DB.prepare(`SELECT id,g,skin,v FROM n_items WHERE uid=? AND id IN (${ids.map(() => '?').join(',')})`).bind(u.id, ...ids).all()).results || [];
    if (rows.length !== ids.length) return J({ err: 'Предметы не найдены' });
    await env.DB.prepare(`UPDATE n_items SET uid=? WHERE uid=? AND id IN (${ids.map(() => '?').join(',')})`).bind(to, u.id, ...ids).run();
    const names = rows.slice(0, 5).map(x => GIFTS[x.g][1] + ' ' + GIFTS[x.g][0]).join(', ') + (rows.length > 5 ? ` и ещё ${rows.length - 5}` : '');
    await tg(env, 'sendMessage', { chat_id: to, text: `🎁 ${esc(u.name)} подарил тебе: ${names}`, reply_markup: appBtn(origin) });
    return J({ ok: true, sent: ids });
  }
  if (A === 'trade_offer') {
    const to = String(body.to || ''), give = [...new Set((body.give || []).map(x => Math.floor(num(x))))].filter(x => x > 0).slice(0, 10), want = [...new Set((body.want || []).map(x => Math.floor(num(x))))].filter(x => x > 0).slice(0, 10);
    if (to === u.id || !give.length || !want.length) return J({ err: 'Выбери предметы с обеих сторон' });
    const r = await env.DB.prepare('SELECT id FROM n_users WHERE id=?').bind(to).first(); if (!r) return J({ err: 'Игрок не найден' });
    const own = async (uid, ids) => ((await env.DB.prepare(`SELECT COUNT(*) c FROM n_items WHERE uid=? AND id IN (${ids.map(() => '?').join(',')})`).bind(uid, ...ids).first()).c === ids.length);
    if (!(await own(u.id, give)) || !(await own(to, want))) return J({ err: 'Предметы изменились, обнови' });
    const cnt = await env.DB.prepare("SELECT COUNT(*) c FROM n_trades WHERE a=? AND st='open'").bind(u.id).first();
    if (cnt.c >= 10) return J({ err: 'Слишком много открытых обменов' });
    await env.DB.prepare("INSERT INTO n_trades(a,b,give,want,st,ts) VALUES(?,?,?,?,'open',?)").bind(u.id, to, JSON.stringify(give), JSON.stringify(want), t).run();
    await tg(env, 'sendMessage', { chat_id: to, text: `🔄 ${esc(u.name)} предлагает обмен. Открой игру → Обмены`, reply_markup: appBtn(origin) });
    return J({ ok: true });
  }
  if (A === 'trades') {
    const rows = (await env.DB.prepare("SELECT t.*, ua.name an, ub.name bn FROM n_trades t LEFT JOIN n_users ua ON ua.id=t.a LEFT JOIN n_users ub ON ub.id=t.b WHERE (t.a=? OR t.b=?) AND t.st='open' ORDER BY t.id DESC LIMIT 30").bind(u.id, u.id).all()).results || [];
    const need = new Set(); rows.forEach(r => { parseJ(r.give, []).concat(parseJ(r.want, [])).forEach(i => need.add(i)); });
    const map = {};
    if (need.size) for (const r of (await env.DB.prepare(`SELECT id,g,skin,v FROM n_items WHERE id IN (${[...need].map(() => '?').join(',')})`).bind(...need).all()).results || []) map[r.id] = itemOut(r);
    return J({ list: rows.map(r => ({ id: r.id, mine: r.a === u.id, from: r.an, to: r.bn, give: parseJ(r.give, []).map(i => map[i]).filter(Boolean), want: parseJ(r.want, []).map(i => map[i]).filter(Boolean) })) });
  }
  if (A === 'trade_act') {
    const id = Math.floor(num(body.id)), act = body.act;
    const tr = await env.DB.prepare("SELECT * FROM n_trades WHERE id=? AND st='open'").bind(id).first();
    if (!tr || (tr.a !== u.id && tr.b !== u.id)) return J({ err: 'Обмен не найден' });
    if (act === 'cancel' || act === 'decline') {
      if (act === 'cancel' && tr.a !== u.id) return J({ err: 'bad' }, 400);
      if (act === 'decline' && tr.b !== u.id) return J({ err: 'bad' }, 400);
      await env.DB.prepare("UPDATE n_trades SET st=? WHERE id=?").bind(act === 'cancel' ? 'cancel' : 'decline', id).run();
      if (act === 'decline') await tg(env, 'sendMessage', { chat_id: tr.a, text: `❌ ${esc(u.name)} отклонил твой обмен` });
      return J({ ok: true });
    }
    if (act !== 'accept' || tr.b !== u.id) return J({ err: 'bad' }, 400);
    const give = parseJ(tr.give, []), want = parseJ(tr.want, []);
    const ph = a => a.map(() => '?').join(',');
    const c1 = (await env.DB.prepare(`SELECT COUNT(*) c FROM n_items WHERE uid=? AND id IN (${ph(give)})`).bind(tr.a, ...give).first()).c;
    const c2 = (await env.DB.prepare(`SELECT COUNT(*) c FROM n_items WHERE uid=? AND id IN (${ph(want)})`).bind(tr.b, ...want).first()).c;
    if (c1 !== give.length || c2 !== want.length) { await env.DB.prepare("UPDATE n_trades SET st='dead' WHERE id=?").bind(id).run(); return J({ err: 'Предметы уже изменились, обмен отменён' }); }
    const lock = await env.DB.prepare("UPDATE n_trades SET st='done' WHERE id=? AND st='open'").bind(id).run();
    if (!(lock.meta && lock.meta.changes)) return J({ err: 'Уже обработан' });
    await env.DB.batch([
      env.DB.prepare(`UPDATE n_items SET uid=? WHERE uid=? AND id IN (${ph(give)})`).bind(tr.b, tr.a, ...give),
      env.DB.prepare(`UPDATE n_items SET uid=? WHERE uid=? AND id IN (${ph(want)})`).bind(tr.a, tr.b, ...want),
    ]);
    await tg(env, 'sendMessage', { chat_id: tr.a, text: `✅ ${esc(u.name)} принял твой обмен!`, reply_markup: appBtn(origin) });
    return J({ ok: true });
  }

  if (A === 'top') return J({ top: await topList(env), me: u.id });
  if (A === 'profile') {
    const id = String(body.id || u.id);
    const r = await env.DB.prepare('SELECT * FROM n_users WHERE id=?').bind(id).first(); if (!r) return J({ err: 'Нет игрока' });
    const inv = await items(env, id); let worth = r.coins; inv.forEach(x => worth += x.v);
    return J({ p: { id: r.id, name: r.name, uname: r.uname, level: levelOf(r.earned), earned: r.earned, opened: r.opened, best: r.best, wins: r.wins, tapped: r.tapped, worth, count: inv.length }, top: inv.slice(0, 8).map(itemOut) });
  }
  return J({ err: 'unknown' }, 404);
}

let botName = '';
let topCache = { t: 0, v: [] };
async function topList(env) {
  if (now() - topCache.t < 60000) return topCache.v;
  const rows = (await env.DB.prepare('SELECT u.id,u.name,u.uname,u.earned, u.coins + COALESCE(SUM(i.v),0) w FROM n_users u LEFT JOIN n_items i ON i.uid=u.id GROUP BY u.id ORDER BY w DESC LIMIT 20').all()).results || [];
  topCache = { t: now(), v: rows.map(r => ({ id: r.id, name: r.name, uname: r.uname, level: levelOf(r.earned), w: r.w })) };
  return topCache.v;
}

// ---- бот ----
async function webhook(env, req, origin) {
  if (req.headers.get('x-telegram-bot-api-secret-token') !== env.WEBHOOK_SECRET) return new Response('no', { status: 403 });
  const up = await req.json().catch(() => null); const m = up && up.message; if (!m || !m.from || m.chat.type !== 'private') return new Response('ok');
  await init(env);
  const txt = String(m.text || '').trim(), uid = String(m.from.id);
  const owners = OWNERS.concat(String(env.OWNER_IDS || '').split(',').map(s => s.trim()).filter(Boolean));
  const isOwner = owners.includes(uid);
  const name = [m.from.first_name, m.from.last_name].filter(Boolean).join(' ').slice(0, 40) || 'Игрок';
  if (/^\/start/i.test(txt)) {
    const sp = (txt.split(/\s+/)[1] || '');
    if (/^ref_\d+$/.test(sp) && sp.slice(4) !== uid) {
      await env.DB.prepare('INSERT OR IGNORE INTO n_users(id,name,uname,coins,energy,en_ts,inc_ts,ref_by,ts) VALUES(?,?,?,?,?,?,?,?,?)').bind(uid, name, (m.from.username || '').toLowerCase(), START_COINS, 500, now(), now(), sp.slice(4), now()).run();
    }
    await tg(env, 'sendMessage', { chat_id: uid, text: `🎮 <b>${APP_NAME}</b>\n\nКликай, открывай кейсы, играй в мины и иксы, собирай коллекцию подарков и меняйся с друзьями.\n\nВсё на игровую валюту: никаких покупок и вывода денег.`, parse_mode: 'HTML', reply_markup: appBtn(origin, '🎮 Играть') });
    return new Response('ok');
  }
  if (/^\/ref/i.test(txt)) {
    const me = (await tg(env, 'getMe', {}))?.result?.username || '';
    await tg(env, 'sendMessage', { chat_id: uid, text: `👥 Твоя ссылка:\nhttps://t.me/${me}?start=ref_${uid}\n\nКогда друг наберёт 3000 монет, вы оба получите +2500.` });
    return new Response('ok');
  }
  if (isOwner && /^\/stat/i.test(txt)) {
    const a = await env.DB.prepare('SELECT COUNT(*) c, COALESCE(SUM(coins),0) s FROM n_users').first(), b = await env.DB.prepare('SELECT COUNT(*) c FROM n_items').first();
    await tg(env, 'sendMessage', { chat_id: uid, text: `👥 Игроков: ${a.c}\n🪙 Монет у всех: ${a.s}\n🎁 Предметов: ${b.c}` });
    return new Response('ok');
  }
  if (isOwner && /^\/give\s+\d+\s+\d+/i.test(txt)) {
    const [, id, n] = txt.split(/\s+/); await env.DB.prepare('UPDATE n_users SET coins=coins+? WHERE id=?').bind(Math.min(num(n), 1e9), id).run();
    await tg(env, 'sendMessage', { chat_id: uid, text: 'Готово' }); return new Response('ok');
  }
  await tg(env, 'sendMessage', { chat_id: uid, text: 'Нажми кнопку, чтобы открыть игру 👇', reply_markup: appBtn(origin, '🎮 Играть') });
  return new Response('ok');
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = url.origin, p = url.pathname;
    try {
      if (p === '/' || p === '/index.html') return new Response(HTML, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' } });
      if (p.startsWith('/api/') && req.method === 'POST') return await api(env, req, p.slice(5), origin);
      if (p === '/webhook' && req.method === 'POST') return await webhook(env, req, origin);
      if (p === '/setup') {
        if (url.searchParams.get('key') !== env.WEBHOOK_SECRET) return new Response('no', { status: 403 });
        const r1 = await tg(env, 'setWebhook', { url: origin + '/webhook', secret_token: env.WEBHOOK_SECRET, allowed_updates: ['message'] });
        const r2 = await tg(env, 'setChatMenuButton', { menu_button: { type: 'web_app', text: 'Играть', web_app: { url: origin } } });
        const r3 = await tg(env, 'setMyCommands', { commands: [{ command: 'start', description: 'Открыть игру' }, { command: 'ref', description: 'Моя реферальная ссылка' }] });
        return J({ webhook: r1, menu: r2, cmds: r3 });
      }
      return new Response('not found', { status: 404 });
    } catch (e) { return J({ err: 'server', msg: String(e && e.message || e) }, 500); }
  },
};
export const __test = { GIFTS, CASES, caseItems, minesMult, UP, upCost, SKINS };
const HTML = "\u003c!doctype html>\n\u003chtml lang=\"ru\">\u003chead>\u003cmeta charset=\"utf-8\">\n\u003cmeta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no\">\n\u003ctitle>GiftBattle\u003c/title>\n\u003cscript src=\"https://telegram.org/js/telegram-web-app.js\">\u003c/script>\n\u003cstyle>\n:root{--bg:#0b0b14;--t:#f4f4fb;--m:#9a9ab5;--g:rgba(255,255,255,.07);--gb:rgba(255,255,255,.14);--ac:#7c5cff;--ac2:#27d3ff;--ok:#3ddc84;--bad:#ff5a6a;--r0:#9aa3b2;--r1:#4aa3ff;--r2:#b266ff;--r3:#ffb020;--r4:#ff4d6d}\n*{box-sizing:border-box;-webkit-tap-highlight-color:transparent;user-select:none}\nhtml,body{margin:0;height:100%;background:var(--bg);color:var(--t);font:15px/1.35 -apple-system,Segoe UI,Roboto,system-ui,sans-serif;overflow:hidden}\n.aurora{position:fixed;inset:0;z-index:0;overflow:hidden}\n.aurora i{position:absolute;width:70vmax;height:70vmax;border-radius:50%;filter:blur(70px);opacity:.45;animation:fl 18s ease-in-out infinite alternate}\n.aurora i:nth-child(1){background:#5b3cff;left:-30vmax;top:-30vmax}\n.aurora i:nth-child(2){background:#00b4ff;right:-35vmax;top:20vh;animation-delay:-6s}\n.aurora i:nth-child(3){background:#ff3d9a;left:-20vmax;bottom:-40vmax;animation-delay:-11s;opacity:.3}\n@keyframes fl{to{transform:translate(8vmax,6vmax) scale(1.15)}}\n#app{position:relative;z-index:1;height:100%;display:flex;flex-direction:column}\n.top{display:flex;gap:10px;align-items:center;padding:calc(10px + env(safe-area-inset-top)) 14px 8px}\n.pill{background:var(--g);border:1px solid var(--gb);backdrop-filter:blur(18px) saturate(1.5);-webkit-backdrop-filter:blur(18px) saturate(1.5);border-radius:99px;padding:8px 14px;font-weight:700}\n.coins{flex:1;display:flex;align-items:center;gap:8px;font-size:18px}\n.lvl{font-size:13px;color:var(--m)}\nmain{flex:1;overflow-y:auto;overflow-x:hidden;padding:6px 14px calc(110px + env(safe-area-inset-bottom));-webkit-overflow-scrolling:touch}\n.page{animation:in .35s cubic-bezier(.2,.8,.2,1)}\n@keyframes in{from{opacity:0;transform:translateY(14px)}}\n.card{background:var(--g);border:1px solid var(--gb);backdrop-filter:blur(18px) saturate(1.4);-webkit-backdrop-filter:blur(18px) saturate(1.4);border-radius:22px;padding:14px;margin-bottom:12px}\nh2{margin:6px 2px 10px;font-size:20px}h3{margin:0 0 8px;font-size:16px}\n.sub{color:var(--m);font-size:13px}\n.row{display:flex;gap:10px;align-items:center}.sp{flex:1}\n.btn{border:0;border-radius:16px;padding:13px 16px;font-weight:700;font-size:15px;color:#fff;background:linear-gradient(135deg,var(--ac),var(--ac2));box-shadow:0 8px 24px rgba(92,80,255,.35);transition:transform .15s,opacity .2s;width:100%}\n.btn:active{transform:scale(.96)}.btn.dis{opacity:.4;pointer-events:none}\n.btn.gl{background:var(--g);border:1px solid var(--gb);box-shadow:none}\n.btn.ok{background:linear-gradient(135deg,#1fbf75,#8be04a);box-shadow:0 8px 24px rgba(40,200,120,.3)}\n.btn.bad{background:linear-gradient(135deg,#ff5a6a,#ff8a5a)}\n.btn.sm{padding:9px 12px;font-size:13px;width:auto;border-radius:13px}\n.chips{display:flex;gap:8px;flex-wrap:wrap}\n.chip{padding:9px 14px;border-radius:14px;background:var(--g);border:1px solid var(--gb);font-weight:700;transition:all .2s}\n.chip.on{background:linear-gradient(135deg,var(--ac),var(--ac2));border-color:transparent;box-shadow:0 6px 18px rgba(92,80,255,.35)}\ninput[type=text],input[type=number],input:not([type]){width:100%;background:rgba(0,0,0,.28);border:1px solid var(--gb);border-radius:14px;padding:12px 14px;color:var(--t);font-size:16px;outline:0;user-select:text}\ninput[type=range]{width:100%;accent-color:var(--ac)}\n.nav{position:fixed;left:14px;right:14px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:20;display:flex;padding:6px;border-radius:30px;background:rgba(30,30,50,.45);border:1px solid rgba(255,255,255,.18);backdrop-filter:blur(26px) saturate(1.8);-webkit-backdrop-filter:blur(26px) saturate(1.8);box-shadow:0 10px 40px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.2)}\n.nav .ind{position:absolute;top:6px;bottom:6px;border-radius:24px;background:linear-gradient(135deg,rgba(124,92,255,.75),rgba(39,211,255,.55));box-shadow:0 4px 18px rgba(92,80,255,.5);transition:left .38s cubic-bezier(.3,1.3,.5,1),width .3s}\n.nav button{position:relative;flex:1;background:0;border:0;color:var(--m);padding:8px 0 6px;font-size:11px;font-weight:600;display:flex;flex-direction:column;align-items:center;gap:2px;transition:color .25s}\n.nav button b{font-size:22px;line-height:1;transition:transform .3s cubic-bezier(.3,1.5,.5,1)}\n.nav button.on{color:#fff}.nav button.on b{transform:translateY(-2px) scale(1.15)}\n.nav .dot{position:absolute;top:4px;right:calc(50% - 22px);background:var(--bad);color:#fff;border-radius:9px;font-size:10px;padding:1px 5px}\n/* clicker */\n.tapwrap{display:flex;flex-direction:column;align-items:center;padding:8px 0 4px}\n.tap{width:230px;height:230px;border-radius:50%;border:0;font-size:110px;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 35% 30%,#ffe58a,#ffb020 45%,#c77700);box-shadow:0 0 0 10px rgba(255,200,60,.12),0 0 60px rgba(255,180,30,.45),inset 0 -10px 30px rgba(0,0,0,.25);transition:transform .08s;touch-action:manipulation}\n.tap:active,.tap.p{transform:scale(.93)}\n.bar{height:12px;border-radius:9px;background:rgba(255,255,255,.1);overflow:hidden;width:100%}\n.bar>i{display:block;height:100%;background:linear-gradient(90deg,var(--ac2),var(--ac));border-radius:9px;transition:width .2s}\n.fl{position:fixed;font-weight:800;font-size:22px;color:#ffe58a;pointer-events:none;z-index:50;text-shadow:0 2px 8px rgba(0,0,0,.5);animation:up .9s ease-out forwards}\n@keyframes up{to{transform:translateY(-90px);opacity:0}}\n/* items */\n.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}\n.it{position:relative;border-radius:18px;padding:10px 6px 8px;text-align:center;background:linear-gradient(160deg,rgba(255,255,255,.1),rgba(255,255,255,.03));border:1px solid var(--rc);box-shadow:0 0 18px -6px var(--rc),inset 0 0 22px -14px var(--rc);transition:transform .2s,box-shadow .2s;overflow:hidden}\n.it .e{font-size:38px;line-height:1.15;filter:drop-shadow(0 4px 8px rgba(0,0,0,.4))}\n.it .n{font-size:11px;font-weight:700;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.it .v{font-size:11px;color:var(--m)}\n.it.sel{transform:scale(.94);outline:2px solid #fff}\n.it.sel::after{content:'✓';position:absolute;top:5px;right:7px;font-weight:800;color:#fff;background:var(--ac);border-radius:50%;width:18px;height:18px;font-size:12px;line-height:18px}\n.r0{--rc:rgba(154,163,178,.55)}.r1{--rc:rgba(74,163,255,.8)}.r2{--rc:rgba(178,102,255,.85)}.r3{--rc:rgba(255,176,32,.9)}.r4{--rc:rgba(255,77,109,.95)}\n.k-rad{background:linear-gradient(160deg,rgba(120,255,60,.28),rgba(20,60,10,.35));animation:rad 2s ease-in-out infinite alternate;--rc:rgba(120,255,60,.95)}\n.k-rad .e{filter:drop-shadow(0 0 10px #7dff3c) hue-rotate(0deg)}\n@keyframes rad{to{box-shadow:0 0 28px 0 rgba(120,255,60,.75),inset 0 0 26px -8px rgba(120,255,60,.6)}}\n.k-void{background:linear-gradient(160deg,rgba(120,80,255,.3),rgba(10,10,40,.5));--rc:rgba(150,110,255,.95)}\n.k-gold{background:linear-gradient(160deg,rgba(255,200,60,.28),rgba(80,50,0,.35));--rc:rgba(255,200,60,.95)}\n.tag{position:absolute;left:5px;top:4px;font-size:10px}\n/* cases */\n.cases{display:grid;grid-template-columns:1fr 1fr;gap:12px}\n.case{border-radius:22px;padding:16px 10px;text-align:center;background:linear-gradient(160deg,rgba(255,255,255,.12),rgba(255,255,255,.03));border:1px solid var(--gb);transition:transform .2s}\n.case:active{transform:scale(.96)}\n.case .e{font-size:56px;animation:bob 3s ease-in-out infinite}\n@keyframes bob{50%{transform:translateY(-5px) rotate(-3deg)}}\n.case.rad{border-color:rgba(120,255,60,.7);box-shadow:0 0 30px -8px rgba(120,255,60,.7)}\n.sheet{position:fixed;inset:0;z-index:40;display:flex;align-items:flex-end;background:rgba(0,0,0,.55);animation:fade .25s}\n@keyframes fade{from{opacity:0}}\n.sheet>div{width:100%;max-height:92%;overflow-y:auto;background:rgba(24,24,40,.78);backdrop-filter:blur(30px) saturate(1.6);-webkit-backdrop-filter:blur(30px) saturate(1.6);border:1px solid rgba(255,255,255,.18);border-radius:28px 28px 0 0;padding:18px 16px calc(22px + env(safe-area-inset-bottom));animation:sl .38s cubic-bezier(.2,.9,.2,1)}\n@keyframes sl{from{transform:translateY(100%)}}\n.roul{position:relative;overflow:hidden;border-radius:18px;background:rgba(0,0,0,.3);border:1px solid var(--gb);padding:10px 0;margin:10px 0}\n.roul::before{content:'';position:absolute;left:50%;top:0;bottom:0;width:3px;margin-left:-1.5px;background:#fff;z-index:2;box-shadow:0 0 12px #fff}\n.strip{display:flex;gap:8px;will-change:transform}\n.strip .it{flex:0 0 92px}\n.pop{animation:pop .5s cubic-bezier(.3,1.6,.5,1) backwards}\n@keyframes pop{from{transform:scale(.3);opacity:0}}\n/* mines */\n.mg{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}\n.mc{aspect-ratio:1;border-radius:16px;border:1px solid var(--gb);background:linear-gradient(160deg,rgba(255,255,255,.14),rgba(255,255,255,.04));font-size:28px;display:flex;align-items:center;justify-content:center;transition:transform .15s,background .3s;color:#fff}\n.mc:active{transform:scale(.9)}\n.mc.s{background:linear-gradient(160deg,rgba(60,220,130,.5),rgba(20,90,50,.5));animation:pop .4s}\n.mc.b{background:linear-gradient(160deg,rgba(255,90,106,.6),rgba(100,10,30,.6));animation:pop .4s}\n.mc.g{opacity:.55}\n.big{font-size:34px;font-weight:800;text-align:center;margin:4px 0}\n.wheel{display:flex;gap:8px;margin:10px 0}\n.wheel div{flex:1;text-align:center;padding:18px 0;border-radius:16px;background:var(--g);border:1px solid var(--gb);font-weight:800;font-size:18px;transition:all .12s}\n.wheel div.h{background:linear-gradient(135deg,var(--ac),var(--ac2));transform:scale(1.07)}\n.wheel div.w{background:linear-gradient(135deg,#1fbf75,#8be04a);transform:scale(1.12)}\n.wheel div.l{background:linear-gradient(135deg,#ff5a6a,#ff8a5a)}\n.xb{flex:1;padding:12px 0;border-radius:16px;background:var(--g);border:1px solid var(--gb);text-align:center;font-weight:800;font-size:18px;transition:all .2s}\n.xb small{display:block;font-size:11px;color:var(--m);font-weight:600}\n.xb.on{background:linear-gradient(135deg,var(--ac),var(--ac2));border-color:transparent;transform:scale(1.05)}\n.ring{width:150px;height:150px;border-radius:50%;margin:8px auto;display:flex;align-items:center;justify-content:center;font-size:44px;position:relative}\n.ring svg{position:absolute;inset:0;transform:rotate(-90deg)}\n.seg{display:flex;background:var(--g);border:1px solid var(--gb);border-radius:16px;padding:4px;margin-bottom:12px}\n.seg button{flex:1;border:0;background:0;color:var(--m);padding:9px;border-radius:12px;font-weight:700;transition:all .25s}\n.seg button.on{background:linear-gradient(135deg,var(--ac),var(--ac2));color:#fff}\n.toast{position:fixed;left:50%;top:calc(14px + env(safe-area-inset-top));transform:translateX(-50%);z-index:90;padding:11px 18px;border-radius:16px;background:rgba(30,30,50,.85);backdrop-filter:blur(20px);border:1px solid var(--gb);font-weight:600;animation:tt 2.4s forwards;max-width:90%;text-align:center}\n@keyframes tt{0%{opacity:0;transform:translate(-50%,-14px)}10%,85%{opacity:1;transform:translate(-50%,0)}100%{opacity:0}}\n.up{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--gb)}.up:first-child{border-top:0}\n.av{width:62px;height:62px;border-radius:50%;background:linear-gradient(135deg,var(--ac),var(--ac2));display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:800}\n.stat{display:grid;grid-template-columns:1fr 1fr;gap:10px}.stat div{background:rgba(0,0,0,.2);border-radius:16px;padding:10px 12px}.stat b{display:block;font-size:17px}\n.top-r{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--gb)}.top-r:first-child{border-top:0}\n.mini{display:flex;gap:6px;flex-wrap:wrap}.mini .it{flex:0 0 58px;padding:5px 2px}.mini .it .e{font-size:26px}.mini .it .n,.mini .it .v{display:none}\n.actbar{position:fixed;left:14px;right:14px;bottom:calc(88px + env(safe-area-inset-bottom));z-index:19;display:flex;gap:8px;padding:8px;border-radius:22px;background:rgba(30,30,50,.6);border:1px solid var(--gb);backdrop-filter:blur(22px);animation:in .3s}\n\u003c/style>\u003c/head>\u003cbody>\n\u003cdiv class=\"aurora\">\u003ci>\u003c/i>\u003ci>\u003c/i>\u003ci>\u003c/i>\u003c/div>\n\u003cdiv id=\"app\">\n  \u003cdiv class=\"top\">\u003cdiv class=\"pill coins\">\u003cspan>🪙\u003c/span>\u003cspan id=\"bal\">0\u003c/span>\u003c/div>\u003cdiv class=\"pill lvl\" id=\"lv\">Ур. 1\u003c/div>\u003c/div>\n  \u003cmain id=\"main\">\u003c/main>\n\u003c/div>\n\u003cdiv class=\"nav\" id=\"nav\">\u003cdiv class=\"ind\" id=\"ind\">\u003c/div>\u003c/div>\n\u003cdiv id=\"layer\">\u003c/div>\n\u003cscript>\nconst tg=window.Telegram&&Telegram.WebApp;if(tg){try{tg.ready();tg.expand();tg.setHeaderColor('#0b0b14');tg.setBackgroundColor('#0b0b14');tg.disableVerticalSwipes&&tg.disableVerticalSwipes()}catch(e){}}\nconst hap=(k='light')=>{try{tg.HapticFeedback.impactOccurred(k)}catch(e){}};\nconst hapN=k=>{try{tg.HapticFeedback.notificationOccurred(k)}catch(e){}};\nconst $=s=>document.querySelector(s);\nconst S={u:null,inv:[],meta:null,mines:null,tab:'tap',sel:new Set(),sub:'items',tradesIn:0};\nconst fmt=n=>{n=Math.floor(n);if(n>=1e6)return(n/1e6).toFixed(n>=1e7?1:2).replace(/\\.?0+$/,'')+'M';if(n>=1e4)return(n/1e3).toFixed(1).replace(/\\.0$/,'')+'K';return String(n).replace(/\\B(?=(\\d{3})+(?!\\d))/g,' ')};\nconst full=n=>String(Math.floor(n)).replace(/\\B(?=(\\d{3})+(?!\\d))/g,' ');\nconst esc=s=>String(s==null?'':s).replace(/[&\u003c>\"]/g,c=>({'&':'&amp;','\u003c':'&lt;','>':'&gt;','\"':'&quot;'}[c]));\nfunction toast(t){const d=document.createElement('div');d.className='toast';d.textContent=t;document.body.appendChild(d);setTimeout(()=>d.remove(),2500)}\nasync function api(p,b={}){\n  try{const r=await fetch('/api/'+p,{method:'POST',headers:{'content-type':'application/json','x-init':tg?tg.initData:''},body:JSON.stringify(b)});\n    const j=await r.json();if(j.u)setU(j.u);if(j.err){if(j.err==='auth')toast('Открой игру через бота');else toast(j.err);hapN('error')}return j}\n  catch(e){toast('Нет связи');return{err:'net'}}}\nfunction setU(u){S.u=u;$('#bal').textContent=full(u.coins);$('#lv').textContent='Ур. '+u.level}\nconst rar=v=>v\u003c1000?0:v\u003c6000?1:v\u003c30000?2:v\u003c250000?3:4;\nconst G=i=>S.meta.gifts[i];\nfunction itemEl(it,o={}){const g=G(it.g),sk=it.skin,sn=S.meta.skins[sk].name;\n  return `\u003cdiv class=\"it r${rar(it.v)} ${sk!='n'?'k-'+sk:''} ${o.sel&&S.sel.has(it.id)?'sel':''} ${o.cls||''}\" data-id=\"${it.id}\" style=\"${o.st||''}\">${sk=='rad'?'\u003cspan class=\"tag\">☢️\u003c/span>':''}\u003cdiv class=\"e\">${g[1]}\u003c/div>\u003cdiv class=\"n\">${esc(g[0])}\u003c/div>\u003cdiv class=\"v\">${sn?esc(sn)+' · ':''}${fmt(it.v)}\u003c/div>\u003c/div>`}\nconst TABS=[['tap','🪙','Клик'],['cases','📦','Кейсы'],['games','🎲','Игры'],['inv','🎒','Склад'],['me','👤','Профиль']];\nfunction buildNav(){const n=$('#nav');TABS.forEach(t=>{const b=document.createElement('button');b.dataset.t=t[0];b.innerHTML=`\u003cb>${t[1]}\u003c/b>${t[2]}`;b.onclick=()=>go(t[0]);n.appendChild(b)});}\nfunction moveInd(){const i=TABS.findIndex(t=>t[0]===S.tab),n=$('#nav'),w=(n.clientWidth-12)/TABS.length,ind=$('#ind');ind.style.width=w+'px';ind.style.left=(6+i*w)+'px';n.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.t===S.tab));\n  n.querySelectorAll('.dot').forEach(d=>d.remove());if(S.tradesIn){const b=n.querySelector('[data-t=inv]');const d=document.createElement('span');d.className='dot';d.textContent=S.tradesIn;b.appendChild(d)}}\nlet flushing=null,pend=0;\nasync function flushTaps(){if(!pend)return;const n=pend;pend=0;const r=await api('tap',{n});if(r.u&&S.tab==='tap')updTap()}\nfunction go(t){flushTaps();S.tab=t;S.sel.clear();S.sub='items';sub=null;gameView=null;moveInd();hap();render()}\nlet sub=null,gameView=null;\nfunction render(){const m=$('#main');m.scrollTop=0;({tap:vTap,cases:vCases,games:vGames,inv:vInv,me:vMe})[S.tab](m);clearAct()}\n/* ---------- кликер ---------- */\nfunction vTap(m){const u=S.u;\n  m.innerHTML=`\u003cdiv class=\"page\">\u003cdiv class=\"card tapwrap\">\u003cbutton class=\"tap\" id=\"tp\">🪙\u003c/button>\n  \u003cdiv class=\"row\" style=\"width:100%;margin-top:14px\">\u003cspan class=\"sub\">⚡ Энергия\u003c/span>\u003cspan class=\"sp\">\u003c/span>\u003cb id=\"en\">\u003c/b>\u003c/div>\u003cdiv class=\"bar\">\u003ci id=\"enb\">\u003c/i>\u003c/div>\n  \u003cdiv class=\"sub\" style=\"margin-top:8px\">+\u003cb id=\"pw\">\u003c/b> за клик · восстановление \u003cb id=\"rg\">\u003c/b>/с\u003c/div>\u003c/div>\n  \u003cdiv class=\"card\" id=\"inc\">\u003c/div>\n  \u003cdiv class=\"card\">\u003ch3>Прокачка\u003c/h3>\u003cdiv id=\"ups\">\u003c/div>\u003c/div>\u003c/div>`;\n  const tp=$('#tp');\n  const hit=(e,tt)=>{e.preventDefault&&e.preventDefault();const u=S.u;if(u.energy\u003c1){hapN('warning');return}\n    u.energy-=1;u.coins+=u.power;pend++;$('#bal').textContent=full(u.coins);hap('light');\n    tp.classList.add('p');setTimeout(()=>tp.classList.remove('p'),70);\n    const t=tt||e;const f=document.createElement('div');f.className='fl';f.textContent='+'+u.power;f.style.left=(t.clientX-12+(Math.random()*30-15))+'px';f.style.top=(t.clientY-40)+'px';document.body.appendChild(f);setTimeout(()=>f.remove(),900);updEn();\n    clearTimeout(flushing);flushing=setTimeout(flushTaps,1500);if(pend>=40)flushTaps()};\n  tp.addEventListener('touchstart',e=>{e.preventDefault();for(const t of e.changedTouches)hit({},t)},{passive:false});tp.addEventListener('mousedown',e=>{if(!('ontouchstart' in window))hit(e,e)});\n  updTap()}\nfunction updEn(){const u=S.u;if(!$('#en'))return;$('#en').textContent=Math.floor(u.energy)+' / '+u.enMax;$('#enb').style.width=Math.min(100,u.energy/u.enMax*100)+'%'}\nfunction updTap(){const u=S.u;if(!$('#tp'))return;updEn();$('#pw').textContent=u.power;$('#rg').textContent=u.regenS;\n  $('#inc').innerHTML=`\u003cdiv class=\"row\">\u003cdiv>\u003ch3>Пассивный доход\u003c/h3>\u003cdiv class=\"sub\">${u.incH?fmt(u.incH)+' монет в час · копится до '+u.incCap+' ч':'Купи прокачку ниже, и монеты будут капать сами'}\u003c/div>\u003c/div>\u003cspan class=\"sp\">\u003c/span>\u003cbutton class=\"btn sm ${u.pending\u003c1?'dis':'ok'}\" id=\"cl\">Собрать ${fmt(u.pending)}\u003c/button>\u003c/div>`;\n  $('#cl').onclick=async()=>{const r=await api('claim');if(r.got){hapN('success');toast('+'+full(r.got)+' 🪙')}updTap()};\n  const nm=S.meta.up,ic={tap:'👆',en:'⚡',regen:'🔋',inc:'🏭'},lv={tap:u.tap,en:u.en,regen:u.regen,inc:u.inc};\n  $('#ups').innerHTML=Object.keys(nm).map(k=>`\u003cdiv class=\"up\">\u003cdiv style=\"font-size:26px\">${ic[k]}\u003c/div>\u003cdiv class=\"sp\">\u003cb>${nm[k]}\u003c/b>\u003cdiv class=\"sub\">Уровень ${lv[k]}\u003c/div>\u003c/div>${u.costs[k]?`\u003cbutton class=\"btn sm ${u.coins\u003cu.costs[k]?'dis':''}\" data-k=\"${k}\">${fmt(u.costs[k])} 🪙\u003c/button>`:'\u003cspan class=\"sub\">MAX\u003c/span>'}\u003c/div>`).join('');\n  document.querySelectorAll('#ups [data-k]').forEach(b=>b.onclick=async()=>{await flushTaps();const r=await api('upgrade',{k:b.dataset.k});if(!r.err){hapN('success');updTap()}})}\nsetInterval(()=>{if(!S.u)return;const u=S.u;u.energy=Math.min(u.enMax,u.energy+u.regenS/4);if(S.tab==='tap')updEn()},250);\nsetInterval(()=>{if(S.u&&S.tab==='tap'&&S.u.incH){const u=S.u;u.pending=Math.min(u.incH*u.incCap,u.pending+u.incH/3600*5)|0;if($('#cl')){$('#cl').textContent='Собрать '+fmt(u.pending);$('#cl').className='btn sm '+(u.pending\u003c1?'dis':'ok')}}},5000);\n/* ---------- кейсы ---------- */\nfunction vCases(m){const u=S.u;\n  m.innerHTML=`\u003cdiv class=\"page\">\u003ch2>Кейсы\u003c/h2>\u003cdiv class=\"cases\">${S.meta.cases.map(c=>{const free=c.daily;const lock=free&&u.dailyIn>0;\n    return `\u003cdiv class=\"case ${c.id=='rad'?'rad':''}\" data-c=\"${c.id}\">\u003cdiv class=\"e\">${c.emoji}\u003c/div>\u003cb>${esc(c.name)}\u003c/b>\u003cdiv class=\"sub\">${free?(lock?'через '+tm(u.dailyIn):'🎁 Бесплатно'):fmt(c.price)+' 🪙'}\u003c/div>\u003c/div>`}).join('')}\u003c/div>\u003c/div>`;\n  m.querySelectorAll('.case').forEach(e=>e.onclick=()=>{hap();caseSheet(e.dataset.c)})}\nconst tm=ms=>{const s=Math.ceil(ms/1000),h=Math.floor(s/3600),mi=Math.floor(s%3600/60);return h?h+'ч '+mi+'м':mi+'м '+(s%60)+'с'};\nfunction sheet(html,close=true){const l=$('#layer');l.innerHTML=`\u003cdiv class=\"sheet\">\u003cdiv id=\"sh\">${html}\u003c/div>\u003c/div>`;if(close)l.firstChild.onclick=e=>{if(e.target===l.firstChild)closeSheet()}}\nfunction closeSheet(){$('#layer').innerHTML=''}\nfunction caseSheet(id){const c=S.meta.cases.find(x=>x.id===id),u=S.u;let cnt=1;\n  const body=()=>{const free=c.daily,lock=free&&u.dailyIn>0,cost=c.price*cnt;\n    return `\u003cdiv class=\"row\">\u003cdiv style=\"font-size:48px\">${c.emoji}\u003c/div>\u003cdiv class=\"sp\">\u003ch3 style=\"margin:0\">${esc(c.name)}\u003c/h3>\u003cdiv class=\"sub\">${free?'Раз в 24 часа':fmt(c.price)+' 🪙 за кейс'}\u003c/div>\u003c/div>\u003cbutton class=\"btn gl sm\" onclick=\"closeSheet()\">✕\u003c/button>\u003c/div>\n    ${free?'':`\u003cdiv class=\"chips\" style=\"margin:12px 0\">${[1,2,3,4,5].map(n=>`\u003cdiv class=\"chip ${n==cnt?'on':''}\" data-n=\"${n}\">×${n}\u003c/div>`).join('')}\u003c/div>`}\n    \u003cbutton class=\"btn ${lock||(!free&&u.coins\u003ccost)?'dis':''}\" id=\"op\">${lock?'Откроется через '+tm(u.dailyIn):free?'Открыть бесплатно':'Открыть ×'+cnt+' · '+fmt(cost)+' 🪙'}\u003c/button>\n    \u003ch3 style=\"margin-top:16px\">Что внутри\u003c/h3>\u003cdiv class=\"grid\">${c.items.slice().reverse().map(x=>`\u003cdiv class=\"it r${rar(x.v)} ${c.skin!='n'?'k-'+c.skin:''}\">\u003cdiv class=\"e\">${G(x.g)[1]}\u003c/div>\u003cdiv class=\"n\">${esc(G(x.g)[0])}\u003c/div>\u003cdiv class=\"v\">${fmt(x.v)} · ${x.p>=.01?(x.p*100).toFixed(1):(x.p*100).toFixed(2)}%\u003c/div>\u003c/div>`).join('')}\u003c/div>`};\n  const draw=()=>{sheet(body());document.querySelectorAll('#sh .chip').forEach(e=>e.onclick=()=>{cnt=+e.dataset.n;hap();draw()});$('#op').onclick=()=>openCase(c,cnt)};draw()}\nasync function openCase(c,cnt){const r=await api('open',{c:c.id,n:cnt});if(r.err){if(r.dailyIn!=null){S.u.dailyIn=r.dailyIn}return}\n  S.u.dailyIn=r.u.dailyIn;S.inv=r.out.concat(S.inv);hap('heavy');\n  const pool=c.items;const pickRand=()=>{let x=Math.random(),s=0;for(const i of pool){s+=i.p;if(x\u003cs)return i}return pool[pool.length-1]};\n  if(cnt===1){const it=r.out[0],N=44,W=34,arr=[];for(let i=0;i\u003cN;i++){const p=i===W?{g:it.g,v:it.v}:pickRand();arr.push({id:i,g:p.g,skin:c.skin,v:p.v})}\n    sheet(`\u003cdiv class=\"row\">\u003ch3 style=\"margin:0\" class=\"sp\">${esc(c.name)}\u003c/h3>\u003c/div>\u003cdiv class=\"roul\">\u003cdiv class=\"strip\" id=\"st\">${arr.map(a=>itemEl(a)).join('')}\u003c/div>\u003c/div>\u003cdiv class=\"sub\" style=\"text-align:center\">Крутим…\u003c/div>`,false);\n    const st=$('#st'),box=st.parentElement;const w=92+8,off=W*w+46-box.clientWidth/2+(Math.random()*50-25);\n    st.style.transition='none';st.style.transform='translateX(0)';st.getBoundingClientRect();\n    st.style.transition='transform 5.2s cubic-bezier(.08,.75,.12,1)';st.style.transform=`translateX(${-off}px)`;\n    let tk=setInterval(()=>hap('light'),180);\n    setTimeout(()=>{clearInterval(tk);hapN('success');result(r.out,c)},5400)}\n  else{sheet(`\u003ch3>${esc(c.name)} ×${cnt}\u003c/h3>\u003cdiv class=\"grid\" id=\"rg\">${r.out.map((it,i)=>itemEl(it,{cls:'pop',st:`animation-delay:${i*0.35}s`})).join('')}\u003c/div>\u003cdiv id=\"rs\">\u003c/div>`,false);\n    r.out.forEach((_,i)=>setTimeout(()=>hap('medium'),i*350));\n    setTimeout(()=>result(r.out,c,true),cnt*350+500)}}\nfunction result(out,c,keep){const tot=out.reduce((s,x)=>s+x.v,0),sell=Math.floor(tot*S.meta.sellRate);\n  const html=(keep?'':`\u003ch3 style=\"text-align:center\">Выпало!\u003c/h3>\u003cdiv class=\"grid\" style=\"grid-template-columns:repeat(${Math.min(3,out.length)},1fr)\">${out.map(it=>itemEl(it,{cls:'pop'})).join('')}\u003c/div>`);\n  const tail=`\u003cdiv class=\"sub\" style=\"text-align:center;margin:12px 0\">Стоимость: \u003cb>${full(tot)}\u003c/b> 🪙\u003c/div>\u003cdiv class=\"row\">\u003cbutton class=\"btn gl\" onclick=\"closeSheet();render()\">Оставить\u003c/button>\u003cbutton class=\"btn ok\" id=\"sl\">Продать за ${fmt(sell)}\u003c/button>\u003c/div>\u003cdiv style=\"height:8px\">\u003c/div>\u003cbutton class=\"btn gl\" id=\"ag\">Ещё раз\u003c/button>`;\n  if(keep)$('#rs').innerHTML=tail;else $('#sh').innerHTML=html+tail;\n  $('#sl').onclick=async()=>{const ids=out.map(x=>x.id);const r=await api('sell',{ids});if(r.sold){S.inv=S.inv.filter(x=>!r.sold.includes(x.id));toast('+'+full(r.got)+' 🪙');hapN('success')}closeSheet();render()};\n  $('#ag').onclick=()=>{closeSheet();caseSheet(c.id)};render0()}\nfunction render0(){if(S.tab==='cases'){vCases($('#main'))}}\n/* ---------- игры ---------- */\nfunction vGames(m){\n  if(gameView==='mines')return vMines(m);if(gameView==='x')return vX(m);if(gameView==='up')return vUp(m);\n  m.innerHTML=`\u003cdiv class=\"page\">\u003ch2>Игры\u003c/h2>\n  \u003cdiv class=\"card\" data-g=\"mines\">\u003cdiv class=\"row\">\u003cdiv style=\"font-size:42px\">💣\u003c/div>\u003cdiv class=\"sp\">\u003ch3 style=\"margin:0\">Мины\u003c/h3>\u003cdiv class=\"sub\">Открывай клетки, расти иксы, забирай вовремя\u003c/div>\u003c/div>\u003c/div>\u003c/div>\n  \u003cdiv class=\"card\" data-g=\"x\">\u003cdiv class=\"row\">\u003cdiv style=\"font-size:42px\">🎯\u003c/div>\u003cdiv class=\"sp\">\u003ch3 style=\"margin:0\">Иксы\u003c/h3>\u003cdiv class=\"sub\">Выбери x2, x3, x10 или x50\u003c/div>\u003c/div>\u003c/div>\u003c/div>\n  \u003cdiv class=\"card\" data-g=\"up\">\u003cdiv class=\"row\">\u003cdiv style=\"font-size:42px\">⚡\u003c/div>\u003cdiv class=\"sp\">\u003ch3 style=\"margin:0\">Апгрейд\u003c/h3>\u003cdiv class=\"sub\">Улучши подарок до более дорогого\u003c/div>\u003c/div>\u003c/div>\u003c/div>\n  \u003cdiv class=\"sub\" style=\"text-align:center\">Игровые монеты нельзя купить или вывести. Это просто игра.\u003c/div>\u003c/div>`;\n  m.querySelectorAll('[data-g]').forEach(e=>e.onclick=()=>{hap();gameView=e.dataset.g;render()})}\nconst back=()=>`\u003cbutton class=\"btn gl sm\" onclick=\"gameView=null;render()\" style=\"margin-bottom:10px\">← Назад\u003c/button>`;\nlet mBet=100,mM=3,xBet=100,xSel=2,uSel=null,uX=2;\nfunction betBox(id,val){return `\u003cdiv class=\"card\">\u003cdiv class=\"sub\" style=\"margin-bottom:6px\">Ставка\u003c/div>\u003cinput type=\"number\" inputmode=\"numeric\" id=\"${id}\" value=\"${val}\">\u003cdiv class=\"chips\" style=\"margin-top:8px\">${[['Мин',0],['½',1],['×2',2],['Макс',3]].map(a=>`\u003cdiv class=\"chip\" data-b=\"${a[1]}\">${a[0]}\u003c/div>`).join('')}\u003c/div>\u003c/div>`}\nfunction betChips(id,get,set){document.querySelectorAll('[data-b]').forEach(e=>e.onclick=()=>{const i=$('#'+id);let v=+i.value||0,k=+e.dataset.b;v=k==0?10:k==1?Math.max(10,Math.floor(v/2)):k==2?v*2:S.u.coins;v=Math.max(10,Math.min(200000,Math.floor(v),Math.max(10,S.u.coins)));i.value=v;set(v);hap()});$('#'+id).oninput=e=>set(+e.target.value)}\nfunction vMines(m){const mg=S.mines;\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003ch2>💣 Мины\u003c/h2>\n  ${mg?'':betBox('bet',mBet)+`\u003cdiv class=\"card\">\u003cdiv class=\"row\">\u003cspan class=\"sub\">Количество мин\u003c/span>\u003cspan class=\"sp\">\u003c/span>\u003cb id=\"mv\">${mM}\u003c/b>\u003c/div>\u003cinput type=\"range\" min=\"1\" max=\"24\" value=\"${mM}\" id=\"mr\">\u003cdiv class=\"chips\" style=\"margin-top:8px\">${[1,3,5,10,20,24].map(n=>`\u003cdiv class=\"chip\" data-m=\"${n}\">${n}\u003c/div>`).join('')}\u003c/div>\u003c/div>`}\n  \u003cbutton class=\"btn ${mg?(mg.rev.length?'ok':'dis'):''}\" id=\"mgo\" style=\"margin-bottom:12px\">${mg?'Забрать выигрыш':'Начать игру'}\u003c/button>\n  \u003cdiv class=\"card\">\u003cdiv class=\"big\" id=\"mm\">${mg?'×'+mg.mult.toFixed(2):'×1.00'}\u003c/div>\u003cdiv class=\"sub\" style=\"text-align:center;margin-bottom:10px\" id=\"mi\">${mg?`Ставка ${full(mg.bet)} · мин ${mg.m} · забрать ${full(Math.floor(mg.bet*mg.mult))} 🪙`:'Выбери ставку и мины'}\u003c/div>\n  \u003cdiv class=\"mg\" id=\"mgd\">${Array.from({length:25},(_,i)=>`\u003cbutton class=\"mc ${mg&&mg.rev.includes(i)?'s':''}\" data-i=\"${i}\">${mg&&mg.rev.includes(i)?'💎':''}\u003c/button>`).join('')}\u003c/div>\u003c/div>\n\u003c/div>`;\n  if(!mg){betChips('bet',0,v=>mBet=v);const r=$('#mr');r.oninput=()=>{mM=+r.value;$('#mv').textContent=mM};document.querySelectorAll('[data-m]').forEach(e=>e.onclick=()=>{mM=+e.dataset.m;r.value=mM;$('#mv').textContent=mM;hap()})}\n  $('#mgo').onclick=async()=>{if(!S.mines){mBet=Math.floor(+$('#bet').value);const r=await api('mines_start',{bet:mBet,m:mM});if(!r.err){S.mines=r.mines;hap('medium');vMines($('#main'))}}\n    else{const r=await api('mines_cash');if(!r.err){hapN('success');S.mines=null;reveal(r.mines,r.rev);$('#mm').textContent='+'+full(r.win)+' 🪙';$('#mi').textContent='Забрал ×'+r.mult.toFixed(2);endBtn()}}};\n  document.querySelectorAll('.mc').forEach(b=>b.onclick=async()=>{if(!S.mines||b.classList.contains('s'))return;const r=await api('mines_pick',{i:+b.dataset.i});if(r.err){if(r.err==='Нет активной игры'){S.mines=null;vMines($('#main'))}return}\n    if(r.boom){hapN('error');S.mines=null;b.className='mc b';b.textContent='💥';reveal(r.mines,r.rev,b);$('#mm').textContent='−'+full(r.lost);$('#mi').textContent='Мина! Попробуй ещё';endBtn()}\n    else if(r.done){hapN('success');S.mines=null;b.className='mc s';b.textContent='💎';$('#mm').textContent='+'+full(r.win)+' 🪙';$('#mi').textContent='Все клетки открыты!';reveal(r.mines,r.rev);endBtn()}\n    else{hap('medium');b.className='mc s';b.textContent='💎';S.mines.rev=r.rev;S.mines.mult=r.mult;$('#mm').textContent='×'+r.mult.toFixed(2);$('#mi').textContent=`Следующая ×${r.next.toFixed(2)} · забрать ${full(Math.floor(S.mines?S.mines.bet*r.mult:0))} 🪙`;$('#mgo').classList.remove('dis');$('#mgo').classList.add('ok')}})}\nfunction reveal(mines,rev,skip){document.querySelectorAll('.mc').forEach(b=>{const i=+b.dataset.i;if(b===skip)return;if(mines.includes(i)){b.className='mc b g';b.textContent='💣'}else if(!rev.includes(i)){b.className='mc g'}})}\nfunction endBtn(){const b=$('#mgo');b.className='btn';b.textContent='Новая игра';b.onclick=()=>vMines($('#main'))}\nfunction vX(m){const u=S.u,ch=x=>(97/x).toFixed(1).replace(/\\.0$/,'');\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003ch2>🎯 Иксы\u003c/h2>${betBox('bet',xBet)}\n  \u003cdiv class=\"card\">\u003cdiv class=\"sub\" style=\"margin-bottom:8px\">Выбери икс. Если выпадет он, получишь ставку × икс\u003c/div>\u003cdiv class=\"row\">${S.meta.xs.map(x=>`\u003cdiv class=\"xb ${x==xSel?'on':''}\" data-x=\"${x}\">x${x}\u003csmall>${ch(x)}%\u003c/small>\u003c/div>`).join('')}\u003c/div>\n  \u003cdiv class=\"wheel\" id=\"wh\">${[0].concat(S.meta.xs).map(x=>`\u003cdiv data-v=\"${x}\">${x?'x'+x:'💨'}\u003c/div>`).join('')}\u003c/div>\u003cdiv class=\"sub\" style=\"text-align:center\" id=\"xi\">Выигрыш: ${full(xBet*xSel)} 🪙\u003c/div>\u003c/div>\n  \u003cbutton class=\"btn\" id=\"go\">Играть\u003c/button>\u003c/div>`;\n  betChips('bet',0,v=>{xBet=v;$('#xi').textContent='Выигрыш: '+full(xBet*xSel)+' 🪙'});\n  document.querySelectorAll('.xb').forEach(e=>e.onclick=()=>{xSel=+e.dataset.x;document.querySelectorAll('.xb').forEach(z=>z.classList.toggle('on',z===e));$('#xi').textContent='Выигрыш: '+full((+$('#bet').value||0)*xSel)+' 🪙';hap()});\n  $('#go').onclick=async()=>{xBet=Math.floor(+$('#bet').value);$('#go').classList.add('dis');const r=await api('x',{bet:xBet,x:xSel});if(r.err){$('#go').classList.remove('dis');return}\n    const tiles=[...document.querySelectorAll('#wh div')];tiles.forEach(t=>t.className='');const L=tiles.length,target=tiles.findIndex(t=>+t.dataset.v===r.shown),total=2*L+target+1;let n=0;\n    const step=()=>{tiles.forEach(t=>t.classList.remove('h'));tiles[n%L].classList.add('h');hap('light');n++;\n      if(n\u003ctotal)setTimeout(step,50+n*n*0.5);else{tiles.forEach(t=>t.classList.remove('h'));tiles[target].classList.add(r.win?'w':'l');$('#xi').innerHTML=r.win?`\u003cb style=\"color:var(--ok)\">+${full(r.pay-xBet)} 🪙 · ×${xSel}!\u003c/b>`:`\u003cb style=\"color:var(--bad)\">−${full(xBet)} 🪙\u003c/b>`;hapN(r.win?'success':'error');$('#go').classList.remove('dis')}};\n    step()}}\nfunction vUp(m){const inv=S.inv;\n  const info=()=>{if(uSel==null)return'';const it=inv.find(x=>x.id===uSel);if(!it)return'';const tv=it.v*uX;let best=-1,bd=1e18;S.meta.gifts.forEach((g,i)=>{if(g[2]>it.v){const d=Math.abs(g[2]-tv);if(d\u003cbd){bd=d;best=i}}});if(best\u003c0)return'\u003cdiv class=\"sub\">Выше апгрейда нет\u003c/div>';const v=S.meta.gifts[best][2],ch=Math.min(.9,.95*it.v/v);\n    return `\u003cdiv class=\"row\" style=\"justify-content:center;gap:18px\">\u003cdiv style=\"font-size:46px\">${G(it.g)[1]}\u003c/div>\u003cdiv style=\"font-size:26px\">➜\u003c/div>\u003cdiv style=\"font-size:46px\">${S.meta.gifts[best][1]}\u003c/div>\u003c/div>\u003cdiv class=\"sub\" style=\"text-align:center\">${esc(S.meta.gifts[best][0])} · ${fmt(v)} 🪙\u003c/div>\u003cdiv class=\"big\" style=\"font-size:26px\">Шанс ${(ch*100).toFixed(1)}%\u003c/div>`};\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003ch2>⚡ Апгрейд\u003c/h2>\n  \u003cdiv class=\"card\" id=\"ui\">${info()||'\u003cdiv class=\"sub\" style=\"text-align:center\">Выбери подарок ниже\u003c/div>'}\u003c/div>\n  \u003cdiv class=\"chips\" style=\"margin-bottom:12px\">${S.meta.upgX.map(x=>`\u003cdiv class=\"chip ${x==uX?'on':''}\" data-x=\"${x}\">×${x}\u003c/div>`).join('')}\u003c/div>\n  \u003cbutton class=\"btn ${uSel==null?'dis':''}\" id=\"go\">Улучшить\u003c/button>\u003ch3 style=\"margin-top:16px\">Твои подарки\u003c/h3>\n  ${inv.length?`\u003cdiv class=\"grid\" id=\"ig\">${inv.map(it=>itemEl(it,{cls:it.id===uSel?'sel':''})).join('')}\u003c/div>`:'\u003cdiv class=\"sub\">Пока пусто. Открой кейс!\u003c/div>'}\u003c/div>`;\n  document.querySelectorAll('.chip[data-x]').forEach(e=>e.onclick=()=>{uX=+e.dataset.x;vUp($('#main'))});\n  document.querySelectorAll('#ig .it').forEach(e=>e.onclick=()=>{uSel=+e.dataset.id;hap();const mm=$('#main'),sc=mm.scrollTop;vUp(mm);mm.scrollTop=sc});\n  $('#go').onclick=async()=>{if(uSel==null)return;const r=await api('upgrade_item',{id:uSel,x:uX});if(r.err)return;\n    const id=uSel;uSel=null;S.inv=S.inv.filter(x=>x.id!==id);if(r.got)S.inv.unshift(r.got);\n    $('#ui').innerHTML=`\u003cdiv class=\"ring\" id=\"rg\">\u003csvg viewBox=\"0 0 100 100\">\u003ccircle cx=\"50\" cy=\"50\" r=\"44\" fill=\"none\" stroke=\"rgba(255,255,255,.12)\" stroke-width=\"7\"/>\u003ccircle id=\"arc\" cx=\"50\" cy=\"50\" r=\"44\" fill=\"none\" stroke=\"${r.win?'#3ddc84':'#ff5a6a'}\" stroke-width=\"7\" stroke-linecap=\"round\" stroke-dasharray=\"276\" stroke-dashoffset=\"276\" style=\"transition:stroke-dashoffset 2.2s cubic-bezier(.2,.8,.2,1)\"/>\u003c/svg>\u003cspan id=\"rr\">⚡\u003c/span>\u003c/div>\u003cdiv class=\"sub\" style=\"text-align:center\">Шанс ${(r.chance*100).toFixed(1)}%\u003c/div>`;\n    let k=0;const tk=setInterval(()=>{hap('light');$('#rr').textContent=['⚡','✨','🔥','💫'][k++%4]},150);\n    requestAnimationFrame(()=>{$('#arc').style.strokeDashoffset=String(276*(1-Math.max(.06,r.win?1:Math.random()*r.chance*.9+.05)))});\n    setTimeout(()=>{clearInterval(tk);hapN(r.win?'success':'error');$('#rr').textContent=r.win?S.meta.gifts[r.got.g][1]:'💔';$('#ui').insertAdjacentHTML('beforeend',r.win?`\u003cdiv class=\"big\" style=\"color:var(--ok)\">Получилось!\u003c/div>\u003cdiv class=\"sub\" style=\"text-align:center\">${esc(S.meta.gifts[r.got.g][0])} · ${fmt(r.got.v)} 🪙\u003c/div>`:`\u003cdiv class=\"big\" style=\"color:var(--bad)\">Не вышло\u003c/div>`);setTimeout(()=>vUp($('#main')),2200)},2400)}}\n/* ---------- склад ---------- */\nfunction clearAct(){const a=$('#act');if(a)a.remove()}\nfunction vInv(m){\n  m.innerHTML=`\u003cdiv class=\"page\">\u003ch2>Склад\u003c/h2>\u003cdiv class=\"seg\">\u003cbutton data-s=\"items\" class=\"${S.sub=='items'?'on':''}\">Предметы\u003c/button>\u003cbutton data-s=\"tr\" class=\"${S.sub=='tr'?'on':''}\">Обмены${S.tradesIn?' ('+S.tradesIn+')':''}\u003c/button>\u003c/div>\u003cdiv id=\"ic\">\u003c/div>\u003c/div>`;\n  m.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{S.sub=b.dataset.s;S.sel.clear();hap();vInv(m)});\n  S.sub==='items'?invItems():invTrades()}\nfunction invItems(){const c=$('#ic');\n  if(!S.inv.length){c.innerHTML='\u003cdiv class=\"card sub\" style=\"text-align:center\">Склад пуст. Открой кейс или улучши предметы.\u003c/div>';return}\n  const worth=S.inv.reduce((s,x)=>s+x.v,0);\n  c.innerHTML=`\u003cdiv class=\"sub\" style=\"margin:0 2px 8px\">${S.inv.length} предметов · общая цена ${fmt(worth)} 🪙 · нажми, чтобы выбрать\u003c/div>\u003cdiv class=\"grid\" id=\"ig\">${S.inv.map(it=>itemEl(it,{sel:1})).join('')}\u003c/div>`;\n  c.querySelectorAll('.it').forEach(e=>e.onclick=()=>{const id=+e.dataset.id;S.sel.has(id)?S.sel.delete(id):S.sel.add(id);e.classList.toggle('sel');hap();actbar()});actbar()}\nfunction actbar(){clearAct();if(!S.sel.size||S.tab!=='inv'||S.sub!=='items')return;const ids=[...S.sel],its=S.inv.filter(x=>S.sel.has(x.id)),sum=Math.floor(its.reduce((s,x)=>s+x.v,0)*S.meta.sellRate);\n  const d=document.createElement('div');d.id='act';d.className='actbar';d.innerHTML=`\u003cbutton class=\"btn ok sm sp\" id=\"a1\">Продать ${fmt(sum)}\u003c/button>\u003cbutton class=\"btn sm sp\" id=\"a2\">Подарить\u003c/button>\u003cbutton class=\"btn gl sm\" id=\"a3\">✕\u003c/button>`;document.body.appendChild(d);\n  $('#a3').onclick=()=>{S.sel.clear();invItems()};\n  $('#a1').onclick=async()=>{const r=await api('sell',{ids});if(r.sold){S.inv=S.inv.filter(x=>!r.sold.includes(x.id));S.sel.clear();hapN('success');toast('+'+full(r.got)+' 🪙');invItems()}};\n  $('#a2').onclick=()=>giftSheet(ids)}\nfunction friendBox(cb,txt){sheet(`\u003cdiv class=\"row\">\u003ch3 class=\"sp\" style=\"margin:0\">${txt}\u003c/h3>\u003cbutton class=\"btn gl sm\" onclick=\"closeSheet()\">✕\u003c/button>\u003c/div>\u003cdiv style=\"height:10px\">\u003c/div>\u003cinput type=\"text\" id=\"fq\" placeholder=\"@ник или ID друга\" autocapitalize=\"none\">\u003cdiv style=\"height:10px\">\u003c/div>\u003cbutton class=\"btn\" id=\"fb\">Найти\u003c/button>\u003cdiv id=\"fr\">\u003c/div>`);\n  $('#fb').onclick=async()=>{const q=$('#fq').value;const r=await api('find',{q});if(r.err)return;cb(r)}}\nfunction giftSheet(ids){friendBox(r=>{const p=r.p;$('#fr').innerHTML=`\u003cdiv class=\"card\" style=\"margin-top:12px\">\u003cdiv class=\"row\">\u003cdiv class=\"av\" style=\"width:46px;height:46px;font-size:20px\">${esc(p.name[0]||'?')}\u003c/div>\u003cdiv class=\"sp\">\u003cb>${esc(p.name)}\u003c/b>\u003cdiv class=\"sub\">${p.uname?'@'+esc(p.uname)+' · ':''}Ур. ${p.level}\u003c/div>\u003c/div>\u003c/div>\u003c/div>\u003cbutton class=\"btn ok\" id=\"gs\">Подарить ${ids.length} шт.\u003c/button>`;\n  $('#gs').onclick=async()=>{const g=await api('gift',{to:p.id,ids});if(g.sent){S.inv=S.inv.filter(x=>!g.sent.includes(x.id));S.sel.clear();hapN('success');closeSheet();toast('Подарок отправлен 🎁');invItems()}}},'Кому подарить?')}\nlet tmpWant=new Set(),tmpGive=new Set();\nfunction invTrades(){const c=$('#ic');c.innerHTML=`\u003cbutton class=\"btn\" id=\"nt\">+ Новый обмен\u003c/button>\u003cdiv style=\"height:12px\">\u003c/div>\u003cdiv id=\"tl\">\u003cdiv class=\"sub\">Загрузка…\u003c/div>\u003c/div>`;\n  $('#nt').onclick=()=>tradeNew();\n  api('trades').then(r=>{if(!r.list)return;S.tradesIn=r.list.filter(x=>!x.mine).length;moveInd();$('#tl').innerHTML=r.list.length?r.list.map(t=>`\u003cdiv class=\"card\">\u003cdiv class=\"sub\">${t.mine?'Ты → '+esc(t.to):esc(t.from)+' → тебе'}\u003c/div>\u003cdiv class=\"row\" style=\"align-items:flex-start;margin:8px 0\">\u003cdiv class=\"sp\">\u003cdiv class=\"sub\">${t.mine?'Отдаёшь':'Отдаёт он'}\u003c/div>\u003cdiv class=\"mini\">${t.give.map(i=>itemEl(i)).join('')}\u003c/div>\u003c/div>\u003cdiv style=\"font-size:22px;align-self:center\">⇄\u003c/div>\u003cdiv class=\"sp\">\u003cdiv class=\"sub\">${t.mine?'Хочешь':'Просит у тебя'}\u003c/div>\u003cdiv class=\"mini\">${t.want.map(i=>itemEl(i)).join('')}\u003c/div>\u003c/div>\u003c/div>\n  \u003cdiv class=\"row\">${t.mine?`\u003cbutton class=\"btn gl sm sp\" data-a=\"cancel\" data-i=\"${t.id}\">Отменить\u003c/button>`:`\u003cbutton class=\"btn bad sm sp\" data-a=\"decline\" data-i=\"${t.id}\">Отклонить\u003c/button>\u003cbutton class=\"btn ok sm sp\" data-a=\"accept\" data-i=\"${t.id}\">Принять\u003c/button>`}\u003c/div>\u003c/div>`).join(''):'\u003cdiv class=\"card sub\" style=\"text-align:center\">Обменов нет\u003c/div>';\n    document.querySelectorAll('#tl [data-a]').forEach(b=>b.onclick=async()=>{const a=await api('trade_act',{id:+b.dataset.i,act:b.dataset.a});if(!a.err){hapN('success');const s=await api('state');if(s.inv)S.inv=s.inv;S.tradesIn=s.tradesIn||0;moveInd();invTrades()}})})}\nfunction tradeNew(){tmpWant.clear();tmpGive.clear();friendBox(r=>{\n  const p=r.p,box=()=>{$('#fr').innerHTML=`\u003cdiv class=\"card\" style=\"margin-top:12px\">\u003cb>${esc(p.name)}\u003c/b> \u003cspan class=\"sub\">Ур. ${p.level}\u003c/span>\u003c/div>\u003cdiv class=\"sub\" style=\"margin:8px 2px\">Что хочешь получить\u003c/div>\u003cdiv class=\"grid\" id=\"w\">${r.inv.slice(0,60).map(it=>itemEl(it).replace('class=\"it',`class=\"it ${tmpWant.has(it.id)?'sel':''}`)).join('')||'\u003cdiv class=\"sub\">У него пусто\u003c/div>'}\u003c/div>\u003cdiv class=\"sub\" style=\"margin:12px 2px 8px\">Что отдашь\u003c/div>\u003cdiv class=\"grid\" id=\"g\">${S.inv.slice(0,60).map(it=>itemEl(it).replace('class=\"it',`class=\"it ${tmpGive.has(it.id)?'sel':''}`)).join('')||'\u003cdiv class=\"sub\">У тебя пусто\u003c/div>'}\u003c/div>\u003cdiv style=\"height:12px\">\u003c/div>\u003cbutton class=\"btn ${tmpWant.size&&tmpGive.size?'':'dis'}\" id=\"sd\">Предложить обмен\u003c/button>`;\n    document.querySelectorAll('#w .it').forEach(e=>e.onclick=()=>{const id=+e.dataset.id;tmpWant.has(id)?tmpWant.delete(id):tmpWant.add(id);e.classList.toggle('sel');hap();$('#sd').className='btn '+(tmpWant.size&&tmpGive.size?'':'dis')});\n    document.querySelectorAll('#g .it').forEach(e=>e.onclick=()=>{const id=+e.dataset.id;tmpGive.has(id)?tmpGive.delete(id):tmpGive.add(id);e.classList.toggle('sel');hap();$('#sd').className='btn '+(tmpWant.size&&tmpGive.size?'':'dis')});\n    $('#sd').onclick=async()=>{const t=await api('trade_offer',{to:p.id,give:[...tmpGive],want:[...tmpWant]});if(t.ok){hapN('success');closeSheet();toast('Предложение отправлено');invTrades()}}};box()},'Обмен с игроком')}\n/* ---------- профиль ---------- */\nasync function vMe(m){const u=S.u;m.innerHTML='\u003cdiv class=\"page\">\u003cdiv class=\"sub\">Загрузка…\u003c/div>\u003c/div>';\n  const [p,t]=await Promise.all([api('profile',{id:u.id}),api('top')]);if(!p.p||S.tab!=='me')return;const q=p.p;\n  m.innerHTML=`\u003cdiv class=\"page\">\u003cdiv class=\"card\">\u003cdiv class=\"row\">\u003cdiv class=\"av\">${esc((q.name[0]||'?').toUpperCase())}\u003c/div>\u003cdiv class=\"sp\">\u003ch3 style=\"margin:0\">${esc(q.name)}\u003c/h3>\u003cdiv class=\"sub\">${q.uname?'@'+esc(q.uname)+' · ':''}Уровень ${q.level}\u003c/div>\u003c/div>\u003c/div>\n  \u003cdiv class=\"stat\" style=\"margin-top:12px\">\u003cdiv>\u003cspan class=\"sub\">Состояние\u003c/span>\u003cb>${fmt(q.worth)} 🪙\u003c/b>\u003c/div>\u003cdiv>\u003cspan class=\"sub\">Заработано\u003c/span>\u003cb>${fmt(q.earned)} 🪙\u003c/b>\u003c/div>\u003cdiv>\u003cspan class=\"sub\">Кейсов открыто\u003c/span>\u003cb>${q.opened}\u003c/b>\u003c/div>\u003cdiv>\u003cspan class=\"sub\">Лучший дроп\u003c/span>\u003cb>${fmt(q.best)} 🪙\u003c/b>\u003c/div>\u003cdiv>\u003cspan class=\"sub\">Побед\u003c/span>\u003cb>${q.wins}\u003c/b>\u003c/div>\u003cdiv>\u003cspan class=\"sub\">Кликов\u003c/span>\u003cb>${fmt(q.tapped)}\u003c/b>\u003c/div>\u003c/div>\n  ${p.top.length?`\u003cdiv class=\"sub\" style=\"margin:12px 0 6px\">Лучшие предметы\u003c/div>\u003cdiv class=\"mini\">${p.top.map(i=>itemEl(i)).join('')}\u003c/div>`:''}\u003c/div>\n  \u003cbutton class=\"btn\" id=\"inv\">👥 Пригласить друга\u003c/button>\u003cdiv class=\"sub\" style=\"text-align:center;margin:6px 0 14px\">Когда друг наберёт 3000 монет, вы оба получите +2500\u003c/div>\n  \u003cdiv class=\"card\">\u003ch3>🏆 Топ игроков\u003c/h3>${t.top.map((r,i)=>`\u003cdiv class=\"top-r\">\u003cb style=\"width:26px\">${i\u003c3?['🥇','🥈','🥉'][i]:i+1}\u003c/b>\u003cdiv class=\"sp\">\u003cb>${esc(r.name)}\u003c/b>\u003cdiv class=\"sub\">Ур. ${r.level}\u003c/div>\u003c/div>\u003cb>${fmt(r.w)} 🪙\u003c/b>\u003c/div>`).join('')}\u003c/div>\u003c/div>`;\n  $('#inv').onclick=()=>{const l=`https://t.me/${S.meta.bot}?start=ref_${u.id}`;const tx='Залетай в игру: кейсы, мины, подарки!';const url='https://t.me/share/url?url='+encodeURIComponent(l)+'&text='+encodeURIComponent(tx);tg&&tg.openTelegramLink?tg.openTelegramLink(url):window.open(url)}}\n/* ---------- старт ---------- */\n(async()=>{buildNav();moveInd();\n  const [mt,st]=await Promise.all([api('meta'),api('state')]);\n  if(!mt.gifts||!st.u){$('#main').innerHTML='\u003cdiv class=\"card\" style=\"margin-top:30px;text-align:center\">\u003ch3>Открой игру через бота\u003c/h3>\u003cdiv class=\"sub\">Эта страница работает только внутри Telegram\u003c/div>\u003c/div>';return}\n  S.meta=mt;S.inv=st.inv;S.mines=st.mines;S.tradesIn=st.tradesIn||0;moveInd();render();\n  setInterval(()=>{if(S.u&&S.u.dailyIn>0)S.u.dailyIn=Math.max(0,S.u.dailyIn-1000)},1000);\n  window.addEventListener('resize',moveInd);document.addEventListener('visibilitychange',()=>{if(document.hidden)flushTaps()});\n})();\n\u003c/script>\u003c/body>\u003c/html>\n";
