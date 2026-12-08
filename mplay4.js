// MPlay — Telegram mini app (Cloudflare Worker + D1). Только игровая валюта, без покупок и вывода.
// Secrets: BOT_TOKEN, WEBHOOK_SECRET. Optional env: OWNER_IDS="id1,id2"
const APP_NAME = 'MPlay';
const OWNERS = ['5885442628'];
const ownerList = env => OWNERS.concat(String(env.OWNER_IDS || '').split(',').map(s => s.trim()).filter(Boolean));
const START_COINS = 1000;
const SELL_RATE = 0.85;
const RTP_MINES = 0.97, RTP_X = 0.97;
const XS = [2, 3, 10, 50];
const UPG_X = [1.5, 2, 3, 5, 10];

// ---- каталог подарков [название, эмодзи, базовая цена] ----
const GIFTS = [
  ['Сердце','❤️',50],['Леденец','🍭',70],['Мишка','🧸',80],['Печенье-сердце','🍪',90],['Подарок','🎁',100],
  ['Яйцо','🥚',100],['Календарь','📅',100],['Колпак Санты','🎅',110],['Роза','🌹',120],['Новогодний носок','🧦',130],
  ['Свеча','🕯️',140],['Фейерверк','🎇',150],['Торт','🎂',160],['Букет','💐',200],['Ракета','🚀',250],
  ['Шампанское','🍾',300],['Кубок','🏆',400],['Кольцо','💍',600],['Алмаз','💎',900],
  ['Шапка шута','🃏',1200],['Кот-паникёр','🙀',1500],['Зелье любви','🧪',1800],['Лампа джинна','🪔',2200],
  ['Кукла вуду','🪆',2500],['Неоновый череп','💀',3000],['Змея','🐍',3500],['Магический шар','🔮',4000],
  ['Ведьмина метла','🧹',4500],['Винил','🎵',5000],
  ['Кольцо с гемом','💠',8000],['Швейцарские часы','⌚',10000],['Цилиндр','🎩',12000],['Мини-Оскар','🏅',15000],
  ['Флакон','🧴',18000],['Шлем кота','🐱',22000],['Звёздный кристалл','✨',28000],
  ['Вечная роза','🥀',60000],['Золотой персик','🍑',80000],['Сундук','💰',100000],['Кольцо любви','💞',130000],
  ['Алмазное кольцо','💎',160000],['Медальон-сердце','❤️‍🔥',190000],
  ['Кепка Босса','🧢',400000],['Лягушонок','🐸',1000000],
];
const SKINS = { n: { name: '', m: 1 }, gold: { name: 'Золотой', m: 1.3 }, void: { name: 'Космос', m: 1.5 }, rad: { name: 'Радиоактивный', m: 1.8 } };
function rarity(v) { return v < 1000 ? 0 : v < 6000 ? 1 : v < 30000 ? 2 : v < 250000 ? 3 : 4; }

// ---- кейсы ----
const CASES = [
  { id: 'free', name: 'Ежедневный', emoji: '🎁', price: 0, base: 150, ev: 140, skin: 'n', col: '#ffb02e', daily: true },
  { id: 'c100', name: 'Малыш', emoji: '🍬', price: 100, skin: 'n', col: '#ff7ab8' },
  { id: 'c250', name: 'Новичок', emoji: '🧸', price: 250, skin: 'n', col: '#ff9f5a' },
  { id: 'start', name: 'Стартовый', emoji: '📦', price: 500, skin: 'n', col: '#c58b55' },
  { id: 'c1k', name: 'Бронзовый', emoji: '🥉', price: 1000, skin: 'n', col: '#cd7f32' },
  { id: 'c2k', name: 'Серебряный', emoji: '🥈', price: 2000, skin: 'n', col: '#b8c4d6' },
  { id: 'gold', name: 'Золотой', emoji: '🪙', price: 3000, skin: 'gold', col: '#ffc933' },
  { id: 'c6k', name: 'Изумруд', emoji: '💚', price: 6000, skin: 'n', col: '#2fe38a' },
  { id: 'void', name: 'Космос', emoji: '🌌', price: 12000, skin: 'void', col: '#8a6bff' },
  { id: 'c25k', name: 'Лунный', emoji: '🌙', price: 25000, skin: 'n', col: '#5fb4ff' },
  { id: 'rad', name: 'Радиоактив', emoji: '☢️', price: 40000, skin: 'rad', col: '#9dff2e' },
  { id: 'c80k', name: 'Лава', emoji: '🌋', price: 80000, skin: 'n', col: '#ff5a36' },
  { id: 'myth', name: 'Мифик', emoji: '👑', price: 150000, skin: 'void', col: '#ff4fd8' },
];
// ступени: [во сколько раз дороже цены кейса, базовый шанс]
const TIERS = [[0.12, 0.38], [0.3, 0.28], [0.6, 0.18], [1.2, 0.10], [2.5, 0.045], [7, 0.012], [30, 0.003]];
const CASE_RTP = 0.88;
const catCache = {};
function caseItems(c) {
  if (catCache[c.id]) return catCache[c.id];
  const m = SKINS[c.skin].m, base = c.base || c.price, targetEV = c.ev || base * CASE_RTP;
  const map = new Map();
  for (const [mult, p] of TIERS) {
    const want = base * mult / m; let bi = 0, bd = Infinity;
    GIFTS.forEach((g, i) => { const d = Math.abs(Math.log(g[2] / want)); if (d < bd) { bd = d; bi = i; } });
    if (map.has(bi)) map.get(bi).p0 += p; else map.set(bi, { g: bi, v: Math.round(GIFTS[bi][2] * m), p0: p });
  }
  const cand = [...map.values()];
  const evAt = b => { let s = 0, w = 0; for (const x of cand) { const q = x.p0 * Math.pow(x.v, -b); s += q * x.v; w += q; } return s / w; };
  let lo = -3, hi = 6;
  for (let k = 0; k < 80; k++) { const mid = (lo + hi) / 2; if (evAt(mid) > targetEV) lo = mid; else hi = mid; }
  const b = (lo + hi) / 2; let W = 0;
  for (const x of cand) { x.w = x.p0 * Math.pow(x.v, -b); W += x.w; }
  for (const x of cand) x.p = x.w / W;
  cand.sort((p, q) => p.v - q.v);
  return (catCache[c.id] = cand);
}

// ---- прокачка кликера ----
const UP = {
  tap: { name: 'Сила клика', base: 150, f: 1.9, max: 25 },
  en: { name: 'Энергия', base: 200, f: 1.7, max: 30 },
  regen: { name: 'Восстановление', base: 300, f: 1.9, max: 20 },
};
const upCost = (k, lvl) => Math.floor(UP[k].base * Math.pow(UP[k].f, lvl));
const tapPower = u => 1 + Math.floor(u.tap_lvl / 2);
const enMax = u => 300 + u.en_lvl * 40;
const regen = u => 0.3 + u.regen_lvl * 0.1;
const tpt = u => 1;
const incHour = u => 0;
const INC_CAP_H = 4;
const BONUS = [1000, 2000, 3000, 4000, 5000, 6000, 7000];
const dayIdx = t => Math.floor((t + 6 * 3600000) / 86400000);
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
  q.push(
    `CREATE TABLE IF NOT EXISTS n_crash(id INTEGER PRIMARY KEY, bet_start INTEGER, fly_start INTEGER, end_ts INTEGER, x REAL)`,
    `CREATE TABLE IF NOT EXISTS n_cbets(round INTEGER, uid TEXT, bet INTEGER, auto REAL DEFAULT 0, cash REAL DEFAULT 0, pay INTEGER DEFAULT 0, settled INTEGER DEFAULT 0, PRIMARY KEY(round,uid))`,
    `CREATE INDEX IF NOT EXISTS n_cb_s ON n_cbets(settled)`,
    `CREATE TABLE IF NOT EXISTS n_xh(id INTEGER PRIMARY KEY AUTOINCREMENT, o INTEGER, ts INTEGER)`,
    `CREATE TABLE IF NOT EXISTS n_duels(id INTEGER PRIMARY KEY AUTOINCREMENT, a TEXT, bet INTEGER, b TEXT DEFAULT '', win TEXT DEFAULT '', st TEXT DEFAULT 'open', ts INTEGER)`,
    `CREATE TABLE IF NOT EXISTS n_battles(id INTEGER PRIMARY KEY AUTOINCREMENT, a TEXT, b TEXT DEFAULT '', cases TEXT, cost INTEGER, win TEXT DEFAULT '', st TEXT DEFAULT 'open', ts INTEGER)`,
    `CREATE TABLE IF NOT EXISTS n_chat(id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT, name TEXT, text TEXT, kind TEXT DEFAULT 't', ref INTEGER DEFAULT 0, ts INTEGER)`,
    `CREATE TABLE IF NOT EXISTS n_ice(id INTEGER PRIMARY KEY AUTOINCREMENT, a TEXT, b TEXT DEFAULT '', bet INTEGER, win TEXT DEFAULT '', st TEXT DEFAULT 'open', start_ts INTEGER DEFAULT 0, ts INTEGER)`,
    `CREATE TABLE IF NOT EXISTS n_ir(id INTEGER PRIMARY KEY AUTOINCREMENT, st TEXT DEFAULT 'wait', start_ts INTEGER DEFAULT 0, win TEXT DEFAULT '', pot INTEGER DEFAULT 0, ts INTEGER)`,
    `CREATE TABLE IF NOT EXISTS n_ib(round INTEGER, uid TEXT, bet INTEGER, ts INTEGER, PRIMARY KEY(round,uid))`,
    `CREATE TABLE IF NOT EXISTS n_xr(id INTEGER PRIMARY KEY AUTOINCREMENT, bet_start INTEGER, spin_start INTEGER, end_ts INTEGER, res INTEGER, settled INTEGER DEFAULT 0)`,
    `CREATE TABLE IF NOT EXISTS n_xb(round INTEGER, uid TEXT, x INTEGER, bet INTEGER, PRIMARY KEY(round,uid,x))`,
    `CREATE TABLE IF NOT EXISTS n_cfg(k TEXT PRIMARY KEY, v TEXT)`,
    `CREATE TABLE IF NOT EXISTS n_base(uid TEXT, k TEXT, pk INTEGER, base INTEGER, PRIMARY KEY(uid,k))`,
    `CREATE TABLE IF NOT EXISTS n_tower(uid TEXT PRIMARY KEY, bet INTEGER, risk INTEGER, rows TEXT, picks TEXT, ts INTEGER)`,
  );
  for (const s of q) await env.DB.prepare(s).run();
  for (const s of ['ALTER TABLE n_users ADD COLUMN multi_lvl INTEGER DEFAULT 0', 'ALTER TABLE n_users ADD COLUMN muted INTEGER DEFAULT 0', 'ALTER TABLE n_users ADD COLUMN lost INTEGER DEFAULT 0', 'ALTER TABLE n_users ADD COLUMN login_day INTEGER DEFAULT 0', 'ALTER TABLE n_users ADD COLUMN streak INTEGER DEFAULT 0', 'ALTER TABLE n_ice ADD COLUMN jb INTEGER DEFAULT 0']) { try { await env.DB.prepare(s).run(); } catch {} }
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
    tap: u.tap_lvl, en: u.en_lvl, regen: u.regen_lvl, inc: u.inc_lvl, multi: u.multi_lvl || 0, tpt: tpt(u),
    power: tapPower(u), energy: Math.floor(curEnergy(u, t)), enMax: enMax(u), regenS: regen(u), incH: incHour(u), pending: incPending(u, t), incCap: INC_CAP_H,
    dailyIn: Math.max(0, u.daily_ts + 86400000 - t), lost: u.lost || 0, bonus: bonusInfo(u, t),
    costs: Object.fromEntries(Object.keys(UP).map(k => [k, num(u[k + '_lvl']) >= UP[k].max ? 0 : upCost(k, num(u[k + '_lvl']))])),
    ref: u.ref_by ? 1 : 0, now: t,
  };
}
function bonusInfo(u, t) {
  const d = dayIdx(t), ld = u.login_day || 0, st = u.streak || 0;
  const can = ld !== d, ns = can ? (ld === d - 1 ? st + 1 : 1) : st;
  return { can, streak: can ? (ld === d - 1 ? st : 0) : st, reward: BONUS[(Math.max(1, ns) - 1) % 7], day: ((Math.max(1, ns) - 1) % 7) + 1, rewards: BONUS };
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

// ---- вспомогательное ----
function xOutcome(r) { let c = 0; for (const x of XS) { c += RTP_X / x; if (r < c) return x; } return 0; }
async function xHist(env) { return ((await env.DB.prepare('SELECT o FROM n_xh ORDER BY id DESC LIMIT 10').all()).results || []).map(r => r.o); }
async function refCut(env, u, loss) {
  if (!(loss > 0)) return;
  if (u.id) await env.DB.prepare('UPDATE n_users SET lost=lost+? WHERE id=?').bind(loss, u.id).run();
  if (!u.ref_by) return;
  const c = Math.floor(loss * 0.1); if (c < 1) return;
  await env.DB.prepare('UPDATE n_users SET coins=coins+? WHERE id=?').bind(c, u.ref_by).run();
}
const CR = { BET: 8000, PAUSE: 4000, A: 0.05, B: 0.012, MAXX: 10000 };
const crLn = ms => { const t = Math.max(0, ms) / 1000; return CR.A * t + CR.B * t * t; };
const crInv = L => (-CR.A + Math.sqrt(CR.A * CR.A + 4 * CR.B * L)) / (2 * CR.B);
const crMult = ms => Math.floor(Math.exp(crLn(ms)) * 100) / 100;
async function crashX(env, id) {
  const sig = await hmac('crash:' + (env.WEBHOOK_SECRET || 'k'), String(id));
  let u = 0; for (let i = 0; i < 6; i++) u = u * 256 + sig[i]; u /= 2 ** 48;
  return Math.max(1, Math.min(CR.MAXX, Math.floor(97 / (1 - u)) / 100));
}
const crEnd = (fly, x) => fly + Math.ceil(crInv(Math.log(x)) * 1000);
async function crashRound(env, t) {
  let r = await env.DB.prepare('SELECT * FROM n_crash ORDER BY id DESC LIMIT 1').first();
  if (!r || t >= r.end_ts + CR.PAUSE) {
    // ракета «летает всегда»: догоняем пропущенные раунды по расписанию
    const st = []; let id = r ? r.id : 0, start = r ? r.end_ts + CR.PAUSE : t;
    if (r && t - start > 3600000) start = t;
    for (let n = 0; n < 80; n++) {
      id++; let x = await crashX(env, id); const fly = start + CR.BET; let end = crEnd(fly, x);
      if (t < end + CR.PAUSE) {
        const ov = await env.DB.prepare("SELECT v FROM n_cfg WHERE k='nextx'").first();
        if (ov) { x = Math.max(1, Math.min(CR.MAXX, num(ov.v, x))); end = crEnd(fly, x); st.push(env.DB.prepare("DELETE FROM n_cfg WHERE k='nextx'")); }
      }
      st.push(env.DB.prepare('INSERT OR IGNORE INTO n_crash(id,bet_start,fly_start,end_ts,x) VALUES(?,?,?,?,?)').bind(id, start, fly, end, x));
      if (t < end + CR.PAUSE) break; start = end + CR.PAUSE;
    }
    await env.DB.batch(st);
    r = await env.DB.prepare('SELECT * FROM n_crash ORDER BY id DESC LIMIT 1').first();
  }
  return r;
}
async function crashSettle(env, t) {
  const rows = (await env.DB.prepare('SELECT b.round,b.uid,b.bet,b.auto,c.x,u.ref_by FROM n_cbets b JOIN n_crash c ON c.id=b.round JOIN n_users u ON u.id=b.uid WHERE b.settled=0 AND c.end_ts<=? LIMIT 200').bind(t).all()).results || [];
  for (const b of rows) {
    if (b.auto > 0 && b.auto <= b.x) {
      const pay = Math.floor(b.bet * b.auto);
      const r = await env.DB.prepare('UPDATE n_cbets SET settled=1,cash=?,pay=? WHERE round=? AND uid=? AND settled=0').bind(b.auto, pay, b.round, b.uid).run();
      if (r.meta && r.meta.changes) await env.DB.prepare('UPDATE n_users SET coins=coins+?, earned=earned+?, wins=wins+1 WHERE id=?').bind(pay, Math.max(0, pay - b.bet), b.uid).run();
    } else {
      const r = await env.DB.prepare('UPDATE n_cbets SET settled=1 WHERE round=? AND uid=? AND settled=0').bind(b.round, b.uid).run();
      if (r.meta && r.meta.changes) await refCut(env, { id: b.uid, ref_by: b.ref_by }, b.bet);
    }
  }
}
let iceCache = { t: 0, v: null, id: 0, rev: false };
let crCache = { ts: 0, r: null, players: [], hist: [] };
async function crashView(env, t) {
  if (!crCache.r || t - crCache.ts > 700 || t >= crCache.r.end_ts + CR.PAUSE) {
    const r = await crashRound(env, t);
    if (t >= r.end_ts) await crashSettle(env, t);
    const players = ((await env.DB.prepare('SELECT b.uid,b.bet,b.cash,b.pay,u.name FROM n_cbets b JOIN n_users u ON u.id=b.uid WHERE b.round=? ORDER BY b.bet DESC LIMIT 40').bind(r.id).all()).results || []).map(p => ({ id: p.uid, n: p.name, b: p.bet, c: p.cash, p: p.pay }));
    const hist = ((await env.DB.prepare('SELECT x FROM n_crash WHERE end_ts<=? ORDER BY id DESC LIMIT 6').bind(t).all()).results || []).map(h => h.x);
    crCache = { ts: t, r, players, hist };
  }
  const r = crCache.r, ended = t >= r.end_ts;
  return { now: t, round: r.id, phase: t < r.fly_start ? 'bet' : ended ? 'crashed' : 'fly', betStart: r.bet_start, flyStart: r.fly_start, x: ended ? r.x : null, a: CR.A, b: CR.B, players: crCache.players, hist: crCache.hist, nextIn: ended ? Math.max(0, r.end_ts + CR.PAUSE - t) : 0 };
}
const TOWER = [{ rows: 10, mines: 1 }, { rows: 8, mines: 2 }, { rows: 5, mines: 3 }];
const towerMult = (risk, k) => k === 0 ? 1 : Math.floor(Math.min(1000, 0.97 * Math.pow(4 / (4 - TOWER[risk].mines), k)) * 100) / 100;
const chatLast = new Map();
const badText = s => /(https?:\/\/|t\.me|www\.|\.(com|ru|kg|net|org)\b)/i.test(s);

const perKeys = t => { const d = Math.floor((t + 6 * 3600000) / 86400000), dt = new Date(t + 6 * 3600000); return { day: d, week: Math.floor((d + 3) / 7), month: dt.getUTCFullYear() * 12 + dt.getUTCMonth() }; };
async function touchBase(env, u, t) {
  const keys = perKeys(t), have = {};
  for (const r of (await env.DB.prepare('SELECT k,pk FROM n_base WHERE uid=?').bind(u.id).all()).results || []) have[r.k] = r.pk;
  const st = [];
  for (const k of Object.keys(keys)) if (have[k] !== keys[k]) st.push(env.DB.prepare('INSERT OR REPLACE INTO n_base(uid,k,pk,base) VALUES(?,?,?,?)').bind(u.id, k, keys[k], u.earned));
  if (st.length) await env.DB.batch(st);
}
const topCaches = {};
async function topPeriod(env, p, t) {
  const c = topCaches[p]; if (c && t - c.t < 60000) return c.v;
  const ow = ownerList(env), ph = ow.map(() => '?').join(',');
  let rows;
  if (p === 'all') rows = ((await env.DB.prepare(`SELECT u.id,u.name,u.earned, u.coins + COALESCE(SUM(i.v),0) w FROM n_users u LEFT JOIN n_items i ON i.uid=u.id WHERE u.id NOT IN (${ph}) GROUP BY u.id ORDER BY w DESC LIMIT 20`).bind(...ow).all()).results || []).map(r => ({ id: r.id, name: r.name, level: levelOf(r.earned), w: r.w }));
  else { const pk = perKeys(t)[p]; rows = ((await env.DB.prepare(`SELECT u.id,u.name,u.earned, u.earned-b.base g FROM n_base b JOIN n_users u ON u.id=b.uid WHERE b.k=? AND b.pk=? AND u.id NOT IN (${ph}) ORDER BY g DESC LIMIT 20`).bind(p, pk, ...ow).all()).results || []).filter(r => r.g > 0).map(r => ({ id: r.id, name: r.name, level: levelOf(r.earned), w: r.g })); }
  topCaches[p] = { t, v: rows }; return rows;
}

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
    await crashSettle(env, t); await touchBase(env, u, t);
    const inv = await items(env, u.id);
    const m = await env.DB.prepare('SELECT * FROM n_mines WHERE uid=?').bind(u.id).first();
    const tr = await env.DB.prepare("SELECT COUNT(*) c FROM n_trades WHERE b=? AND st='open'").bind(u.id).first();
    const tw = await env.DB.prepare('SELECT * FROM n_tower WHERE uid=?').bind(u.id).first();
    return J({ u: pubUser(u), inv: inv.map(itemOut), mines: m ? { bet: m.bet, m: m.m, rev: parseJ(m.rev, []), mult: minesMult(m.m, parseJ(m.rev, []).length) } : null, tradesIn: tr ? tr.c : 0, tower: tw ? { bet: tw.bet, risk: tw.risk, rows: TOWER[tw.risk].rows, picks: parseJ(tw.picks, []), mult: towerMult(tw.risk, Math.max(0, parseJ(tw.picks, []).length)) , next: towerMult(tw.risk, parseJ(tw.picks, []).length + 1) } : null });
  }

  if (A === 'tap') {
    let n = Math.floor(num(body.n)); if (n < 1) return J({ err: 'bad' }, 400);
    const en = curEnergy(u, t), k = tpt(u);
    const dt = Math.max(1, (t - u.tap_ts) / 1000);
    n = Math.min(n, Math.floor(en / k), Math.floor(8 * dt) + 12);
    if (n < 1) return J({ u: pubUser(u), got: 0 });
    const gain = n * k * tapPower(u), cost = n * k;
    await env.DB.prepare('UPDATE n_users SET coins=coins+?, earned=earned+?, tapped=tapped+?, energy=?, en_ts=?, tap_ts=? WHERE id=?').bind(gain, gain, cost, en - cost, t, t, u.id).run();
    u.coins += gain; u.earned += gain; u.tapped += cost; u.energy = en - cost; u.en_ts = t; u.tap_ts = t;
    return J({ u: pubUser(u), got: gain });
  }

  if (A === 'bonus') {
    const bi = bonusInfo(u, t); if (!bi.can) return J({ err: 'Сегодня бонус уже получен', u: pubUser(u) });
    const d = dayIdx(t), ns = u.login_day === d - 1 ? (u.streak || 0) + 1 : 1, rw = BONUS[(ns - 1) % 7];
    const r = await env.DB.prepare('UPDATE n_users SET login_day=?, streak=?, coins=coins+?, earned=earned+? WHERE id=? AND login_day<>?').bind(d, ns, rw, rw, u.id, d).run();
    if (!(r.meta && r.meta.changes)) return J({ err: 'Сегодня бонус уже получен', u: pubUser(u) });
    u.coins += rw; u.earned += rw; u.login_day = d; u.streak = ns;
    return J({ u: pubUser(u), got: rw, streak: ns });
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
    const lvl = num(u[k + '_lvl']); if (lvl >= UP[k].max) return J({ err: 'Максимальный уровень' });
    const c = upCost(k, lvl);
    if (!(await spend(env, u.id, c))) return J({ err: 'Не хватает монет' });
    if (k === 'en' || k === 'regen') { const en = curEnergy(u, t); await env.DB.prepare(`UPDATE n_users SET ${k}_lvl=${k}_lvl+1, energy=?, en_ts=? WHERE id=?`).bind(en, t, u.id).run(); u.energy = en; u.en_ts = t; }
    else if (k === 'inc') { const p = incPending(u, t); await env.DB.prepare('UPDATE n_users SET inc_lvl=inc_lvl+1, coins=coins+?, earned=earned+?, inc_ts=? WHERE id=?').bind(p, p, t, u.id).run(); u.coins += p; u.earned += p; u.inc_ts = t; }
    else await env.DB.prepare(`UPDATE n_users SET ${k}_lvl=${k}_lvl+1 WHERE id=?`).bind(u.id).run();
    u.coins -= c; u[k + '_lvl'] = lvl + 1;
    return J({ u: pubUser(u) });
  }

  if (A === 'meta') {
    if (!botName) botName = (await tg(env, 'getMe', {}))?.result?.username || '';
    return J({
      app: APP_NAME, bot: botName, gifts: GIFTS.map(g => [g[0], g[1], g[2]]), skins: SKINS, xs: XS, upgX: UPG_X, sellRate: SELL_RATE,
      cases: CASES.map(c => ({ id: c.id, name: c.name, emoji: c.emoji, price: c.price, skin: c.skin, col: c.col, daily: !!c.daily, items: caseItems(c).map(x => ({ g: x.g, v: x.v, p: x.p })) })),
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
      await refCut(env, u, g.bet);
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

  // ---- иксы (колесо) ----
  if (A === 'x') {
    const bet = Math.floor(num(body.bet)), x = num(body.x);
    if (!XS.includes(x)) return J({ err: 'bad' }, 400);
    if (bet < 10 || bet > 200000) return J({ err: 'Ставка 10 – 200 000' });
    if (!(await spend(env, u.id, bet))) return J({ err: 'Не хватает монет' });
    const o = xOutcome(rnd()), win = o === x, pay = win ? bet * x : 0;
    await env.DB.prepare('INSERT INTO n_xh(o,ts) VALUES(?,?)').bind(o, t).run();
    if (win) await env.DB.prepare('UPDATE n_users SET coins=coins+?, earned=earned+?, wins=wins+1 WHERE id=?').bind(pay, pay - bet, u.id).run();
    else await refCut(env, u, bet);
    u.coins += pay - bet;
    return J({ u: pubUser(u), win, shown: o, pay, chance: RTP_X / x, hist: await xHist(env) });
  }
  if (A === 'x_hist') return J({ hist: await xHist(env) });

  // ---- иксы онлайн (общие раунды) ----
  if (A === 'xo' || A === 'xo_bet') {
    const XR = { BET: 10000, SPIN: 6000, SHOW: 4000 };
    const one = async (q, ...a) => env.DB.prepare(q).bind(...a).first();
    const xres = async id => { const sig = await hmac('xr:' + (env.WEBHOOK_SECRET || 'k'), String(id)); let v = 0; for (let i = 0; i < 6; i++) v = v * 256 + sig[i]; return xOutcome(v / 2 ** 48); };
    const getR = async () => {
      let r = await one('SELECT * FROM n_xr ORDER BY id DESC LIMIT 1');
      if (!r || t >= r.end_ts + XR.SHOW) {
        const st = []; let id = r ? r.id : 0, start = r ? r.end_ts + XR.SHOW : t; if (r && t - start > 3600000) start = t;
        for (let n = 0; n < 80; n++) {
          id++; const sp = start + XR.BET, end = sp + XR.SPIN, last = t < end + XR.SHOW;
          st.push(env.DB.prepare('INSERT OR IGNORE INTO n_xr(id,bet_start,spin_start,end_ts,res,settled) VALUES(?,?,?,?,?,?)').bind(id, start, sp, end, await xres(id), last ? 0 : 1));
          if (last) break; start = end + XR.SHOW;
        }
        await env.DB.batch(st); r = await one('SELECT * FROM n_xr ORDER BY id DESC LIMIT 1');
      }
      return r;
    };
    const settle = async () => {
      const rs = (await env.DB.prepare('SELECT * FROM n_xr WHERE settled=0 AND end_ts<=? LIMIT 5').bind(t).all()).results || [];
      for (const r of rs) {
        const l = await env.DB.prepare('UPDATE n_xr SET settled=1 WHERE id=? AND settled=0').bind(r.id).run(); if (!(l.meta && l.meta.changes)) continue;
        const bs = (await env.DB.prepare('SELECT b.uid,b.x,b.bet,u.ref_by FROM n_xb b JOIN n_users u ON u.id=b.uid WHERE b.round=?').bind(r.id).all()).results || [];
        for (const b of bs) {
          if (b.x === r.res) { const pay = b.bet * b.x; await env.DB.prepare('UPDATE n_users SET coins=coins+?, earned=earned+?, wins=wins+1 WHERE id=?').bind(pay, pay - b.bet, b.uid).run(); }
          else await refCut(env, { id: b.uid, ref_by: b.ref_by }, b.bet);
        }
      }
    };
    if (A === 'xo') {
      const r = await getR(); await settle();
      const bs = (await env.DB.prepare('SELECT b.uid,b.x,b.bet,u.name FROM n_xb b JOIN n_users u ON u.id=b.uid WHERE b.round=? ORDER BY b.bet DESC LIMIT 60').bind(r.id).all()).results || [];
      const tot = {}; for (const x of XS) tot[x] = 0; const allb = (await env.DB.prepare('SELECT x,SUM(bet) s,COUNT(*) c FROM n_xb WHERE round=? GROUP BY x').bind(r.id).all()).results || []; const cnt = {}; for (const a of allb) { tot[a.x] = a.s; cnt[a.x] = a.c; }
      const mine = {}; for (const b of bs) if (b.uid === u.id) mine[b.x] = b.bet;
      const hist = ((await env.DB.prepare('SELECT res FROM n_xr WHERE end_ts<=? ORDER BY id DESC LIMIT 10').bind(t).all()).results || []).map(h => h.res);
      const u2 = await one('SELECT coins FROM n_users WHERE id=?', u.id); u.coins = u2.coins;
      return J({ round: r.id, betStart: r.bet_start, spinStart: r.spin_start, endTs: r.end_ts, now: t, show: XR.SHOW, res: t >= r.spin_start ? r.res : null, tot, cnt, mine, players: bs.map(b => ({ n: b.name, x: b.x, b: b.bet, me: b.uid === u.id })), hist, u: pubUser(u) });
    }
    const r = await getR(); const x = Math.floor(num(body.x)), bet = Math.floor(num(body.bet));
    if (!XS.includes(x)) return J({ err: 'bad' }, 400);
    if (t >= r.spin_start) return J({ err: 'Ставки закрыты, колесо крутится' });
    if (bet < 10 || bet > 200000) return J({ err: 'Ставка 10 – 200 000' });
    const mine = await one('SELECT bet FROM n_xb WHERE round=? AND uid=? AND x=?', r.id, u.id, x);
    if (mine && mine.bet + bet > 200000) return J({ err: 'Максимум 200 000 на один икс' });
    if (!(await spend(env, u.id, bet))) return J({ err: 'Не хватает монет' });
    await env.DB.prepare('INSERT INTO n_xb(round,uid,x,bet) VALUES(?,?,?,?) ON CONFLICT(round,uid,x) DO UPDATE SET bet=bet+excluded.bet').bind(r.id, u.id, x, bet).run();
    u.coins -= bet; return J({ ok: true, u: pubUser(u) });
  }

  // ---- перевод монет ----
  if (A === 'send_coins') {
    const to = String(body.to || ''), amt = Math.floor(num(body.amount));
    if (to === u.id) return J({ err: 'Нельзя отправить себе' });
    if (amt < 10 || amt > 1000000) return J({ err: 'Сумма 10 – 1 000 000' });
    const rcp = await env.DB.prepare('SELECT id,name FROM n_users WHERE id=?').bind(to).first(); if (!rcp) return J({ err: 'Игрок не найден' });
    if (u.earned < 3000) return J({ err: 'Переводы открываются после 3 000 заработанных монет' });
    const key = 'snd:' + u.id + ':' + dayIdx(t), used = await env.DB.prepare('SELECT v FROM n_cfg WHERE k=?').bind(key).first(), sum = used ? Number(used.v) : 0;
    if (sum + amt > 300000) return J({ err: 'Лимит переводов 300 000 в день' });
    if (!(await spend(env, u.id, amt))) return J({ err: 'Не хватает монет' });
    await env.DB.prepare('INSERT OR REPLACE INTO n_cfg(k,v) VALUES(?,?)').bind(key, String(sum + amt)).run();
    await addCoins(env, to, amt, false); u.coins -= amt;
    await tg(env, 'sendMessage', { chat_id: to, text: `💸 ${esc(u.name)} отправил тебе ${amt} 🪙`, reply_markup: appBtn(origin) });
    return J({ ok: true, u: pubUser(u), to: rcp.name });
  }

  // ---- апгрейд предмета ----
  if (A === 'upgrade_item') {
    const id = Math.floor(num(body.id)), x = num(body.x);
    if (!UPG_X.includes(x) && body.want == null) return J({ err: 'bad' }, 400);
    const it = await env.DB.prepare('SELECT * FROM n_items WHERE id=? AND uid=?').bind(id, u.id).first();
    if (!it) return J({ err: 'Нет предмета' });
    const target = it.v * x;
    let best = -1, bd = Infinity;
    const wantI = body.want == null ? -1 : Math.floor(num(body.want, -1));
    if (wantI >= 0) { if (!GIFTS[wantI] || GIFTS[wantI][2] <= it.v || GIFTS[wantI][2] > it.v * 50) return J({ err: 'Этот приз недоступен для апгрейда' }); best = wantI; }
    else GIFTS.forEach((g, i) => { if (g[2] > it.v) { const d = Math.abs(g[2] - target); if (d < bd) { bd = d; best = i; } } });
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

  if (A === 'top') { const p = ['day', 'week', 'month', 'all'].includes(body.p) ? body.p : 'all'; return J({ top: await topPeriod(env, p, t), me: u.id, p }); }
  if (A === 'profile') {
    const id = String(body.id || u.id);
    const r = await env.DB.prepare('SELECT * FROM n_users WHERE id=?').bind(id).first(); if (!r) return J({ err: 'Нет игрока' });
    const inv = await items(env, id); let worth = r.coins; inv.forEach(x => worth += x.v);
    return J({ p: { id: r.id, name: r.name, uname: r.uname, level: levelOf(r.earned), earned: r.earned, lost: r.lost || 0, streak: r.streak || 0, opened: r.opened, best: r.best, wins: r.wins, tapped: r.tapped, worth, count: inv.length }, top: inv.slice(0, 8).map(itemOut) });
  }

  // ---- краш ----
  if (A === 'crash') {
    const v = await crashView(env, t);
    const me = await env.DB.prepare('SELECT bet,auto,cash,pay FROM n_cbets WHERE round=? AND uid=?').bind(v.round, u.id).first();
    const u2 = await env.DB.prepare('SELECT coins FROM n_users WHERE id=?').bind(u.id).first(); u.coins = u2.coins;
    return J({ ...v, me: me || null, u: pubUser(u) });
  }
  if (A === 'crash_bet') {
    const r = await crashRound(env, t);
    if (t >= r.fly_start) return J({ err: 'Ставки закрыты, жди следующий раунд' });
    const bet = Math.floor(num(body.bet)); let auto = num(body.auto);
    if (bet < 10 || bet > 200000) return J({ err: 'Ставка 10 – 200 000' });
    if (auto && (auto < 1.1 || auto > CR.MAXX)) return J({ err: 'Авто-вывод от 1.1 до 10000' });
    if (!(await spend(env, u.id, bet))) return J({ err: 'Не хватает монет' });
    const ins = await env.DB.prepare('INSERT OR IGNORE INTO n_cbets(round,uid,bet,auto) VALUES(?,?,?,?)').bind(r.id, u.id, bet, auto || 0).run();
    if (!(ins.meta && ins.meta.changes)) { await addCoins(env, u.id, bet, false); return J({ err: 'Ты уже поставил в этом раунде' }); }
    crCache.ts = 0; u.coins -= bet;
    return J({ u: pubUser(u), me: { bet, auto: auto || 0, cash: 0, pay: 0 } });
  }
  if (A === 'crash_cash') {
    const r = await crashRound(env, t);
    if (t < r.fly_start || t >= r.end_ts) return J({ err: 'Ракета уже взорвалась' });
    const b = await env.DB.prepare('SELECT * FROM n_cbets WHERE round=? AND uid=?').bind(r.id, u.id).first();
    if (!b || b.settled || b.cash) return J({ err: 'Нет активной ставки' });
    const m = Math.min(crMult(t - r.fly_start), r.x), pay = Math.floor(b.bet * m);
    const up = await env.DB.prepare('UPDATE n_cbets SET cash=?,pay=?,settled=1 WHERE round=? AND uid=? AND settled=0').bind(m, pay, r.id, u.id).run();
    if (!(up.meta && up.meta.changes)) return J({ err: 'Уже обработано' });
    await env.DB.prepare('UPDATE n_users SET coins=coins+?, earned=earned+?, wins=wins+1 WHERE id=?').bind(pay, Math.max(0, pay - b.bet), u.id).run();
    crCache.ts = 0; u.coins += pay;
    return J({ u: pubUser(u), m, pay });
  }

  // ---- апгрейд монет ----
  if (A === 'upgrade_coins') {
    const bet = Math.floor(num(body.bet));
    if (bet < 10 || bet > 200000) return J({ err: 'Ставка 10 – 200 000' });
    let mult = num(body.x), wantI = body.want == null ? -1 : Math.floor(num(body.want, -1)), tv = 0;
    if (wantI >= 0) { if (!GIFTS[wantI]) return J({ err: 'bad' }, 400); tv = GIFTS[wantI][2]; }
    else { const tg2 = num(body.target); tv = tg2 > 0 ? Math.floor(tg2) : Math.floor(bet * mult); }
    if (!(tv > bet * 1.05)) return J({ err: 'Желаемый приз должен быть больше ставки' });
    if (tv > bet * 50) return J({ err: 'Максимум ×50 от ставки' });
    if (!(await spend(env, u.id, bet))) return J({ err: 'Не хватает монет' });
    const chance = Math.min(0.9, 0.95 * bet / tv), win = rnd() < chance; let pay = 0, got = null;
    if (win) {
      if (wantI >= 0) { const nid = await addItem(env, u.id, wantI, 'n', tv); got = { id: nid, g: wantI, skin: 'n', v: tv }; await env.DB.prepare('UPDATE n_users SET wins=wins+1, best=MAX(best,?) WHERE id=?').bind(tv, u.id).run(); }
      else { pay = tv; await env.DB.prepare('UPDATE n_users SET coins=coins+?, earned=earned+?, wins=wins+1 WHERE id=?').bind(pay, pay - bet, u.id).run(); }
    } else await refCut(env, u, bet);
    u.coins += pay - bet;
    return J({ u: pubUser(u), win, chance, pay, got, target: tv });
  }

  // ---- башня ----
  if (A === 'tower_start') {
    const bet = Math.floor(num(body.bet)), risk = Math.floor(num(body.risk, -1));
    if (!TOWER[risk]) return J({ err: 'bad' }, 400);
    if (bet < 10 || bet > 200000) return J({ err: 'Ставка 10 – 200 000' });
    if (await env.DB.prepare('SELECT uid FROM n_tower WHERE uid=?').bind(u.id).first()) return J({ err: 'Сначала закончи текущую игру' });
    if (!(await spend(env, u.id, bet))) return J({ err: 'Не хватает монет' });
    const rows = [];
    for (let r = 0; r < TOWER[risk].rows; r++) { const cells = [0, 1, 2, 3]; for (let i = 3; i > 0; i--) { const j = rint(i + 1);[cells[i], cells[j]] = [cells[j], cells[i]]; } rows.push(cells.slice(0, TOWER[risk].mines)); }
    await env.DB.prepare('INSERT OR REPLACE INTO n_tower(uid,bet,risk,rows,picks,ts) VALUES(?,?,?,?,?,?)').bind(u.id, bet, risk, JSON.stringify(rows), '[]', t).run();
    u.coins -= bet;
    return J({ u: pubUser(u), tower: { bet, risk, rows: TOWER[risk].rows, picks: [], mult: 1, next: towerMult(risk, 1) } });
  }
  if (A === 'tower_pick' || A === 'tower_cash') {
    const g = await env.DB.prepare('SELECT * FROM n_tower WHERE uid=?').bind(u.id).first();
    if (!g) return J({ err: 'Нет активной игры' });
    const rows = parseJ(g.rows, []), picks = parseJ(g.picks, []), R = rows.length;
    if (A === 'tower_cash') {
      if (!picks.length) return J({ err: 'Сделай хотя бы один шаг' });
      const mult = towerMult(g.risk, picks.length), win = Math.floor(g.bet * mult);
      await env.DB.batch([env.DB.prepare('DELETE FROM n_tower WHERE uid=?').bind(u.id), env.DB.prepare('UPDATE n_users SET coins=coins+?, earned=earned+?, wins=wins+1 WHERE id=?').bind(win, Math.max(0, win - g.bet), u.id)]);
      u.coins += win; return J({ u: pubUser(u), win, mult, rows, picks });
    }
    const i = Math.floor(num(body.i, -1)); if (i < 0 || i > 3) return J({ err: 'bad' }, 400);
    const row = picks.length;
    if (rows[row].includes(i)) {
      await env.DB.prepare('DELETE FROM n_tower WHERE uid=?').bind(u.id).run(); await refCut(env, u, g.bet);
      return J({ u: pubUser(u), boom: true, rows, picks: picks.concat([i]), lost: g.bet });
    }
    picks.push(i);
    const mult = towerMult(g.risk, picks.length);
    if (picks.length >= R || mult >= 1000) {
      const win = Math.floor(g.bet * mult);
      await env.DB.batch([env.DB.prepare('DELETE FROM n_tower WHERE uid=?').bind(u.id), env.DB.prepare('UPDATE n_users SET coins=coins+?, earned=earned+?, wins=wins+1 WHERE id=?').bind(win, Math.max(0, win - g.bet), u.id)]);
      u.coins += win; return J({ u: pubUser(u), done: true, win, mult, rows, picks });
    }
    await env.DB.prepare('UPDATE n_tower SET picks=? WHERE uid=?').bind(JSON.stringify(picks), u.id).run();
    return J({ u: pubUser(u), safe: true, picks, mult, next: towerMult(g.risk, picks.length + 1) });
  }

  // ---- дуэли ----
  if (A === 'duel_create') {
    const bet = Math.floor(num(body.bet));
    if (bet < 10 || bet > 200000) return J({ err: 'Ставка 10 – 200 000' });
    const cnt = await env.DB.prepare("SELECT COUNT(*) c FROM n_duels WHERE a=? AND st='open'").bind(u.id).first();
    if (cnt.c >= 3) return J({ err: 'Максимум 3 открытые дуэли' });
    if (!(await spend(env, u.id, bet))) return J({ err: 'Не хватает монет' });
    const r = await env.DB.prepare("INSERT INTO n_duels(a,bet,ts) VALUES(?,?,?)").bind(u.id, bet, t).run();
    const id = r.meta.last_row_id; u.coins -= bet;
    if (body.chat) await env.DB.prepare("INSERT INTO n_chat(uid,name,text,kind,ref,ts) VALUES(?,?,?,'duel',?,?)").bind(u.id, u.name, 'Вызывает на дуэль', id, t).run();
    return J({ u: pubUser(u), id });
  }
  if (A === 'duel_list') {
    const old = (await env.DB.prepare("SELECT id,a,bet FROM n_duels WHERE st='open' AND ts<?").bind(t - 3600000).all()).results || [];
    for (const d of old) { const l = await env.DB.prepare("UPDATE n_duels SET st='exp' WHERE id=? AND st='open'").bind(d.id).run(); if (l.meta && l.meta.changes) await addCoins(env, d.a, d.bet, false); }
    const rows = (await env.DB.prepare("SELECT d.id,d.a,d.bet,d.ts,u.name FROM n_duels d JOIN n_users u ON u.id=d.a WHERE d.st='open' ORDER BY d.id DESC LIMIT 30").all()).results || [];
    const hist = (await env.DB.prepare("SELECT d.id,d.bet,d.win,ua.name an,ub.name bn FROM n_duels d JOIN n_users ua ON ua.id=d.a JOIN n_users ub ON ub.id=d.b WHERE d.st='done' ORDER BY d.id DESC LIMIT 5").all()).results || [];
    const u2 = await env.DB.prepare('SELECT coins FROM n_users WHERE id=?').bind(u.id).first(); u.coins = u2.coins;
    return J({ list: rows.map(r => ({ id: r.id, bet: r.bet, name: r.name, mine: r.a === u.id })), hist: hist.map(h => ({ bet: h.bet, w: h.win === undefined ? '' : (h.win), an: h.an, bn: h.bn })), u: pubUser(u) });
  }
  if (A === 'duel_cancel') {
    const id = Math.floor(num(body.id)); const d = await env.DB.prepare("SELECT * FROM n_duels WHERE id=? AND a=? AND st='open'").bind(id, u.id).first();
    if (!d) return J({ err: 'Дуэль не найдена' });
    const l = await env.DB.prepare("UPDATE n_duels SET st='cancel' WHERE id=? AND st='open'").bind(id).run();
    if (l.meta && l.meta.changes) { await addCoins(env, u.id, d.bet, false); u.coins += d.bet; }
    return J({ u: pubUser(u), ok: true });
  }
  if (A === 'duel_join') {
    const id = Math.floor(num(body.id)); const d = await env.DB.prepare("SELECT d.*,ua.name an FROM n_duels d JOIN n_users ua ON ua.id=d.a WHERE d.id=? AND d.st='open'").bind(id).first();
    if (!d) return J({ err: 'Дуэль уже занята или отменена' });
    if (d.a === u.id) return J({ err: 'Это твоя дуэль' });
    const lock = await env.DB.prepare("UPDATE n_duels SET st='busy' WHERE id=? AND st='open'").bind(id).run();
    if (!(lock.meta && lock.meta.changes)) return J({ err: 'Дуэль уже занята' });
    if (!(await spend(env, u.id, d.bet))) { await env.DB.prepare("UPDATE n_duels SET st='open' WHERE id=?").bind(id).run(); return J({ err: 'Не хватает монет' }); }
    const aWins = rnd() < 0.5, winner = aWins ? d.a : u.id, pot = Math.floor(d.bet * 2 * 0.95);
    await env.DB.batch([env.DB.prepare("UPDATE n_duels SET st='done', b=?, win=? WHERE id=?").bind(u.id, winner, id), env.DB.prepare('UPDATE n_users SET coins=coins+?, earned=earned+?, wins=wins+1 WHERE id=?').bind(pot, pot - d.bet, winner)]);
    const youWin = winner === u.id; u.coins += youWin ? pot - d.bet : -d.bet;
    await tg(env, 'sendMessage', { chat_id: d.a, text: aWins ? `⚔️ Дуэль на ${d.bet} 🪙: ты победил ${esc(u.name)} и забрал ${pot}!` : `⚔️ Дуэль на ${d.bet} 🪙: ${esc(u.name)} оказался удачливее`, reply_markup: appBtn(origin) });
    return J({ u: pubUser(u), win: youWin, pot, bet: d.bet, vs: d.an, aWins });
  }

  // ---- айс-арена (общая, много игроков) ----
  if (A === 'ice' || A === 'ice_bet') {
    const ICE = { COUNT: 15000, FLIGHT: 7000, PAUSE: 6000, MAXP: 30 };
    const one = async (q, ...a) => env.DB.prepare(q).bind(...a).first();
    const betsOf = async id => (await env.DB.prepare('SELECT b.uid,b.bet,u.name,u.ref_by FROM n_ib b JOIN n_users u ON u.id=b.uid WHERE b.round=? ORDER BY b.ts,b.rowid').bind(id).all()).results || [];
    const newRound = async () => { await env.DB.prepare("INSERT INTO n_ir(st,ts) VALUES('wait',?)").bind(t).run(); return one('SELECT * FROM n_ir ORDER BY id DESC LIMIT 1'); };
    const getRound = async () => {
      let r = await one('SELECT * FROM n_ir ORDER BY id DESC LIMIT 1'); if (!r) r = await newRound();
      if (r.st === 'live' && t >= r.start_ts) {
        if (!r.win) {
          const bs = await betsOf(r.id), tot = bs.reduce((a, x) => a + x.bet, 0); let x = rnd() * tot, w = bs[bs.length - 1];
          for (const b of bs) { x -= b.bet; if (x < 0) { w = b; break; } }
          await env.DB.prepare("UPDATE n_ir SET win=? WHERE id=? AND win=''").bind(w.uid, r.id).run(); r = await one('SELECT * FROM n_ir WHERE id=?', r.id);
        }
        if (t >= r.start_ts + ICE.FLIGHT) {
          const l = await env.DB.prepare("UPDATE n_ir SET st='done' WHERE id=? AND st='live'").bind(r.id).run();
          if (l.meta && l.meta.changes) {
            const bs = await betsOf(r.id), tot = bs.reduce((a, x) => a + x.bet, 0), pot = Math.floor(tot * 0.95), wb = bs.find(b => b.uid === r.win);
            await env.DB.prepare('UPDATE n_ir SET pot=? WHERE id=?').bind(pot, r.id).run();
            if (wb) await env.DB.prepare('UPDATE n_users SET coins=coins+?, earned=earned+?, wins=wins+1 WHERE id=?').bind(pot, Math.max(0, pot - wb.bet), wb.uid).run();
            for (const b of bs) if (b.uid !== r.win) await refCut(env, { id: b.uid, ref_by: b.ref_by }, b.bet);
          }
          r = await one('SELECT * FROM n_ir WHERE id=?', r.id);
        }
      }
      if (r.st === 'done' && t >= r.start_ts + ICE.FLIGHT + ICE.PAUSE) r = await newRound();
      if (r.st === 'wait' && r.ts < t - 1800000) {
        const bs = await betsOf(r.id);
        if (bs.length) { for (const b of bs) await addCoins(env, b.uid, b.bet, false); await env.DB.prepare('DELETE FROM n_ib WHERE round=?').bind(r.id).run(); }
        await env.DB.prepare('UPDATE n_ir SET ts=? WHERE id=?').bind(t, r.id).run(); r.ts = t;
      }
      return r;
    };
    const build = async () => {
      if (iceCache.v && t - iceCache.t < 600 && t < iceCache.v.startTs + ICE.FLIGHT + ICE.PAUSE && iceCache.id === (await one('SELECT MAX(id) m FROM n_ir')).m && !(iceCache.v.st === 'live' && (t >= iceCache.v.startTs) !== iceCache.rev)) return iceCache.v;
      const r = await getRound(), bs = await betsOf(r.id), tot = bs.reduce((a, x) => a + x.bet, 0);
      const hist = ((await env.DB.prepare("SELECT r.pot,u.name FROM n_ir r JOIN n_users u ON u.id=r.win WHERE r.st='done' ORDER BY r.id DESC LIMIT 6").all()).results || []).map(h => ({ n: h.name, p: h.pot }));
      const v = { round: r.id, st: r.st, startTs: r.start_ts, now: t, count: ICE.COUNT, flight: ICE.FLIGHT, pause: ICE.PAUSE, win: r.win || null, total: tot, pot: Math.floor(tot * 0.95), players: bs.map(b => ({ id: b.uid, n: b.name, b: b.bet })), hist };
      iceCache = { t, v, id: r.id, rev: t >= r.start_ts }; return v;
    };
    if (A === 'ice') {
      const v = await build(), me = await one('SELECT bet FROM n_ib WHERE round=? AND uid=?', v.round, u.id);
      const u2 = await one('SELECT coins FROM n_users WHERE id=?', u.id); u.coins = u2.coins;
      return J({ ...v, now: t, me: me ? me.bet : 0, u: pubUser(u) });
    }
    const r = await getRound(); const bet = Math.floor(num(body.bet));
    if (!(r.st === 'wait' || (r.st === 'live' && t < r.start_ts))) return J({ err: 'Ставки закрыты, жди следующий раунд' });
    if (bet < 10 || bet > 200000) return J({ err: 'Ставка 10 – 200 000' });
    const mine = await one('SELECT bet FROM n_ib WHERE round=? AND uid=?', r.id, u.id);
    if (mine && mine.bet + bet > 200000) return J({ err: 'Максимум 200 000 за раунд' });
    if (!mine) { const c = await one('SELECT COUNT(*) c FROM n_ib WHERE round=?', r.id); if (c.c >= ICE.MAXP) return J({ err: 'В арене уже 30 игроков' }); }
    if (!(await spend(env, u.id, bet))) return J({ err: 'Не хватает монет' });
    await env.DB.prepare('INSERT INTO n_ib(round,uid,bet,ts) VALUES(?,?,?,?) ON CONFLICT(round,uid) DO UPDATE SET bet=bet+excluded.bet').bind(r.id, u.id, bet, t).run();
    u.coins -= bet;
    const c2 = await one('SELECT COUNT(*) c FROM n_ib WHERE round=?', r.id);
    if (c2.c >= 2 && r.st === 'wait') await env.DB.prepare("UPDATE n_ir SET st='live', start_ts=? WHERE id=? AND st='wait'").bind(t + ICE.COUNT, r.id).run();
    iceCache = { t: 0, v: null, id: 0, rev: false };
    return J({ ok: true, u: pubUser(u) });
  }

  // ---- битвы кейсов ----
  if (A === 'battle_create') {
    const ids = (Array.isArray(body.cases) ? body.cases : []).map(String).slice(0, 3);
    const cs = ids.map(id => CASES.find(c => c.id === id && !c.daily)); if (!cs.length || cs.some(c => !c)) return J({ err: 'Выбери кейсы' });
    const cost = cs.reduce((s, c) => s + c.price, 0);
    const cnt = await env.DB.prepare("SELECT COUNT(*) c FROM n_battles WHERE a=? AND st='open'").bind(u.id).first(); if (cnt.c >= 3) return J({ err: 'Максимум 3 открытые битвы' });
    if (!(await spend(env, u.id, cost))) return J({ err: 'Не хватает монет' });
    const r = await env.DB.prepare("INSERT INTO n_battles(a,cases,cost,ts) VALUES(?,?,?,?)").bind(u.id, JSON.stringify(ids), cost, t).run();
    const id = r.meta.last_row_id; u.coins -= cost;
    if (body.chat) await env.DB.prepare("INSERT INTO n_chat(uid,name,text,kind,ref,ts) VALUES(?,?,?,'battle',?,?)").bind(u.id, u.name, 'Зовёт на битву кейсов', id, t).run();
    return J({ u: pubUser(u), id });
  }
  if (A === 'battle_list') {
    const old = (await env.DB.prepare("SELECT id,a,cost FROM n_battles WHERE st='open' AND ts<?").bind(t - 3600000).all()).results || [];
    for (const d of old) { const l = await env.DB.prepare("UPDATE n_battles SET st='exp' WHERE id=? AND st='open'").bind(d.id).run(); if (l.meta && l.meta.changes) await addCoins(env, d.a, d.cost, false); }
    const rows = (await env.DB.prepare("SELECT d.id,d.a,d.cases,d.cost,u.name FROM n_battles d JOIN n_users u ON u.id=d.a WHERE d.st='open' ORDER BY d.id DESC LIMIT 30").all()).results || [];
    const u2 = await env.DB.prepare('SELECT coins FROM n_users WHERE id=?').bind(u.id).first(); u.coins = u2.coins;
    return J({ list: rows.map(r => ({ id: r.id, cases: parseJ(r.cases, []), cost: r.cost, name: r.name, mine: r.a === u.id })), u: pubUser(u) });
  }
  if (A === 'battle_cancel') {
    const id = Math.floor(num(body.id)); const d = await env.DB.prepare("SELECT * FROM n_battles WHERE id=? AND a=? AND st='open'").bind(id, u.id).first();
    if (!d) return J({ err: 'Битва не найдена' });
    const l = await env.DB.prepare("UPDATE n_battles SET st='cancel' WHERE id=? AND st='open'").bind(id).run();
    if (l.meta && l.meta.changes) { await addCoins(env, u.id, d.cost, false); u.coins += d.cost; }
    return J({ u: pubUser(u), ok: true });
  }
  if (A === 'battle_join') {
    const id = Math.floor(num(body.id)); const d = await env.DB.prepare("SELECT d.*,ua.name an FROM n_battles d JOIN n_users ua ON ua.id=d.a WHERE d.id=? AND d.st='open'").bind(id).first();
    if (!d) return J({ err: 'Битва уже занята или отменена' });
    if (d.a === u.id) return J({ err: 'Это твоя битва' });
    const lock = await env.DB.prepare("UPDATE n_battles SET st='busy' WHERE id=? AND st='open'").bind(id).run();
    if (!(lock.meta && lock.meta.changes)) return J({ err: 'Битва уже занята' });
    if (!(await spend(env, u.id, d.cost))) { await env.DB.prepare("UPDATE n_battles SET st='open' WHERE id=?").bind(id).run(); return J({ err: 'Не хватает монет' }); }
    const cs = parseJ(d.cases, []).map(x => CASES.find(c => c.id === x)).filter(Boolean);
    const open = () => cs.map(c => { const w = pick(caseItems(c)); return { g: w.g, skin: c.skin, v: w.v }; });
    const A1 = open(), B1 = open(), ta = A1.reduce((s, x) => s + x.v, 0), tb = B1.reduce((s, x) => s + x.v, 0);
    const aWins = ta === tb ? rnd() < 0.5 : ta > tb, winner = aWins ? d.a : u.id;
    const all = A1.concat(B1), out = [];
    for (const it of all) { const nid = await addItem(env, winner, it.g, it.skin, it.v); out.push({ id: nid, ...it }); }
    await env.DB.prepare("UPDATE n_battles SET st='done', b=?, win=? WHERE id=?").bind(u.id, winner, id).run();
    await env.DB.prepare('UPDATE n_users SET opened=opened+?, wins=wins+? WHERE id=?').bind(cs.length, aWins ? 0 : 1, u.id).run();
    await env.DB.prepare('UPDATE n_users SET opened=opened+?, wins=wins+? WHERE id=?').bind(cs.length, aWins ? 1 : 0, d.a).run();
    await tg(env, 'sendMessage', { chat_id: d.a, text: aWins ? `🥊 Битва кейсов: ты победил ${esc(u.name)} и забрал все предметы!` : `🥊 Битва кейсов: ${esc(u.name)} победил, предметы у него`, reply_markup: appBtn(origin) });
    return J({ u: pubUser(u), win: !aWins, a: A1, b: B1, ta, tb, vs: d.an, cases: cs.map(c => c.id), got: !aWins ? null : undefined, items: !aWins ? out : [] });
  }

  // ---- чат ----
  if (A === 'chat') {
    const rows = (await env.DB.prepare("SELECT c.id,c.uid,c.name,c.text,c.kind,c.ref,c.ts,d.st dst,d.bet dbet,b.st bst,b.cost bcost,b.cases bcases FROM n_chat c LEFT JOIN n_duels d ON c.kind='duel' AND d.id=c.ref LEFT JOIN n_battles b ON c.kind='battle' AND b.id=c.ref ORDER BY c.id DESC LIMIT 40").all()).results || [];
    return J({ msgs: rows.reverse().map(r => ({ id: r.id, uid: r.uid, n: r.name, t: r.text, k: r.kind, ref: r.ref, ts: r.ts, dst: r.dst, dbet: r.dbet, bst: r.bst, bcost: r.bcost, bcases: r.bcases ? parseJ(r.bcases, []) : null })), me: u.id });
  }
  if (A === 'chat_send') {
    const text = String(body.text || '').replace(/\s+/g, ' ').trim().slice(0, 200);
    if (!text) return J({ err: 'bad' }, 400);
    if (u.muted) return J({ err: 'Тебе запрещено писать' });
    if (badText(text)) return J({ err: 'Ссылки в чате запрещены' });
    if (t - (chatLast.get(u.id) || 0) < 2000) return J({ err: 'Не так быстро' });
    chatLast.set(u.id, t);
    await env.DB.prepare("INSERT INTO n_chat(uid,name,text,ts) VALUES(?,?,?,?)").bind(u.id, u.name, text, t).run();
    if (Math.random() < 0.05) await env.DB.prepare('DELETE FROM n_chat WHERE id<(SELECT MAX(id)-300 FROM n_chat)').run();
    return J({ ok: true });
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
  const owners = ownerList(env);
  const isOwner = owners.includes(uid);
  const name = [m.from.first_name, m.from.last_name].filter(Boolean).join(' ').slice(0, 40) || 'Игрок';
  if (/^\/start/i.test(txt)) {
    const sp = (txt.split(/\s+/)[1] || '');
    if (/^ref_\d+$/.test(sp) && sp.slice(4) !== uid) {
      await env.DB.prepare('INSERT OR IGNORE INTO n_users(id,name,uname,coins,energy,en_ts,inc_ts,ref_by,ts) VALUES(?,?,?,?,?,?,?,?,?)').bind(uid, name, (m.from.username || '').toLowerCase(), START_COINS, 500, now(), now(), sp.slice(4), now()).run();
    }
    const dm = sp.match(/^(duel|battle)_(\d+)$/); const im = sp.match(/^ice_(\d+)$/);
    if (im) { await tg(env, 'sendMessage', { chat_id: uid, text: '🏒 Тебя зовут в айс-арену! Открой игру:', reply_markup: appBtn(origin + '/?i=' + im[1], '🏒 В арену') }); return new Response('ok'); }
    if (dm) { await tg(env, 'sendMessage', { chat_id: uid, text: dm[1] === 'duel' ? '⚔️ Тебя зовут на дуэль! Открой игру:' : '🥊 Тебя зовут на битву кейсов! Открой игру:', reply_markup: appBtn(origin + '/?' + (dm[1] === 'duel' ? 'd' : 'b') + '=' + dm[2], '🎮 Принять вызов') }); return new Response('ok'); }
    await tg(env, 'sendMessage', { chat_id: uid, text: `🎮 <b>${APP_NAME}</b>\n\nКликай, открывай кейсы, играй в мины и иксы, собирай коллекцию подарков и меняйся с друзьями.\n\nВсё на игровую валюту: никаких покупок и вывода денег.`, parse_mode: 'HTML', reply_markup: appBtn(origin, '🎮 Играть') });
    return new Response('ok');
  }
  if (/^\/ref/i.test(txt)) {
    const me = (await tg(env, 'getMe', {}))?.result?.username || '';
    await tg(env, 'sendMessage', { chat_id: uid, text: `👥 Твоя ссылка:\nhttps://t.me/${me}?start=ref_${uid}\n\nКогда друг наберёт 3000 монет, вы оба получите +2500.` });
    return new Response('ok');
  }
  if (/^\/id\b/i.test(txt)) { await tg(env, 'sendMessage', { chat_id: uid, text: `Твой ID: ${uid}${isOwner ? '\n✅ Ты владелец' : ''}` }); return new Response('ok'); }
  if (isOwner && /^\/next\b/i.test(txt)) {
    const x = parseFloat((txt.match(/(\d+(?:[.,]\d+)?)\s*$/) || [])[1]?.replace(',', '.'));
    if (!(x >= 1)) { await tg(env, 'sendMessage', { chat_id: uid, text: 'Пиши так: /next 100 (след. ракета улетит до ×100, макс. 10000)' }); return new Response('ok'); }
    const xx = Math.min(CR.MAXX, Math.floor(x * 100) / 100), t = now();
    const r = await env.DB.prepare('SELECT * FROM n_crash ORDER BY id DESC LIMIT 1').first();
    if (r && t < r.fly_start) { await env.DB.prepare('UPDATE n_crash SET x=?, end_ts=? WHERE id=?').bind(xx, crEnd(r.fly_start, xx), r.id).run(); crCache.ts = 0; await tg(env, 'sendMessage', { chat_id: uid, text: `🚀 Текущая ракета (идут ставки) улетит до ×${xx}` }); }
    else { await env.DB.prepare("INSERT OR REPLACE INTO n_cfg(k,v) VALUES('nextx',?)").bind(String(xx)).run(); await tg(env, 'sendMessage', { chat_id: uid, text: `🚀 Следующая ракета улетит до ×${xx}` }); }
    return new Response('ok');
  }
  if (isOwner && /^\/stat/i.test(txt)) {
    const a = await env.DB.prepare('SELECT COUNT(*) c, COALESCE(SUM(coins),0) s FROM n_users').first(), b = await env.DB.prepare('SELECT COUNT(*) c FROM n_items').first();
    await tg(env, 'sendMessage', { chat_id: uid, text: `👥 Игроков: ${a.c}\n🪙 Монет у всех: ${a.s}\n🎁 Предметов: ${b.c}` });
    return new Response('ok');
  }
  if (isOwner && /^\/(give|take)\s+\S+\s+\d+/i.test(txt)) {
    const [cmd, who, n] = txt.split(/\s+/); const amt = Math.min(num(n), 1e9) * (/take/i.test(cmd) ? -1 : 1);
    const id = who === 'me' ? uid : /^\d+$/.test(who) ? who : null;
    const row = id ? await env.DB.prepare('SELECT id,name FROM n_users WHERE id=?').bind(id).first() : await env.DB.prepare('SELECT id,name FROM n_users WHERE uname=?').bind(who.replace(/^@/, '').toLowerCase()).first();
    if (!row) { await tg(env, 'sendMessage', { chat_id: uid, text: 'Игрок не найден (он должен открыть игру)' }); return new Response('ok'); }
    await env.DB.prepare('UPDATE n_users SET coins=MAX(0,coins+?) WHERE id=?').bind(amt, row.id).run();
    await tg(env, 'sendMessage', { chat_id: uid, text: `Готово: ${esc(row.name)} ${amt >= 0 ? '+' : ''}${amt} 🪙` });
    if (row.id !== uid && amt > 0) await tg(env, 'sendMessage', { chat_id: row.id, text: `🎁 Тебе начислено ${amt} 🪙`, reply_markup: appBtn(origin) });
    return new Response('ok');
  }
  if (isOwner && /^\/(mute|unmute)\s+\d+/i.test(txt)) { const [c, id] = txt.split(/\s+/); await env.DB.prepare('UPDATE n_users SET muted=? WHERE id=?').bind(/^\/mute/i.test(c) ? 1 : 0, id).run(); await tg(env, 'sendMessage', { chat_id: uid, text: 'Готово' }); return new Response('ok'); }
  if (isOwner && /^\/clearchat/i.test(txt)) { await env.DB.prepare('DELETE FROM n_chat').run(); await tg(env, 'sendMessage', { chat_id: uid, text: 'Чат очищен' }); return new Response('ok'); }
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
export const __test = { GIFTS, CASES, caseItems, minesMult, UP, upCost, SKINS, crashX, towerMult, crMult, xOutcome };
const HTML = "\u003c!doctype html>\n\u003chtml lang=\"ru\">\u003chead>\u003cmeta charset=\"utf-8\">\n\u003cmeta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no\">\n\u003ctitle>MPlay\u003c/title>\n\u003clink rel=\"preconnect\" href=\"https://fonts.googleapis.com\">\u003clink rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>\u003clink href=\"https://fonts.googleapis.com/css2?family=Rubik:wght@500;700;800;900&display=swap\" rel=\"stylesheet\">\n\u003cscript src=\"https://telegram.org/js/telegram-web-app.js\">\u003c/script>\n\u003cstyle>\n:root{--bg:#0b0b14;--t:#f4f4fb;--m:#9a9ab5;--g:rgba(255,255,255,.07);--gb:rgba(255,255,255,.14);--ac:#7c5cff;--ac2:#27d3ff;--ok:#3ddc84;--bad:#ff5a6a;--r0:#9aa3b2;--r1:#4aa3ff;--r2:#b266ff;--r3:#ffb020;--r4:#ff4d6d}\n*{box-sizing:border-box;-webkit-tap-highlight-color:transparent;user-select:none}\nhtml,body{margin:0;height:100%;background:var(--bg);color:var(--t);font:500 15px/1.35 Rubik,-apple-system,Segoe UI,Roboto,system-ui,sans-serif;overflow:hidden}\n.aurora{position:fixed;inset:0;z-index:0;overflow:hidden}\n.aurora i{position:absolute;width:70vmax;height:70vmax;border-radius:50%;filter:blur(70px);opacity:.45;animation:fl 18s ease-in-out infinite alternate}\n.aurora i:nth-child(1){background:#5b3cff;left:-30vmax;top:-30vmax}\n.aurora i:nth-child(2){background:#00b4ff;right:-35vmax;top:20vh;animation-delay:-6s}\n.aurora i:nth-child(3){background:#ff3d9a;left:-20vmax;bottom:-40vmax;animation-delay:-11s;opacity:.3}\n@keyframes fl{to{transform:translate(8vmax,6vmax) scale(1.15)}}\n#app{position:relative;z-index:1;height:100%;display:flex;flex-direction:column}\n.top{display:flex;gap:10px;align-items:center;padding:calc(10px + env(safe-area-inset-top)) 14px 8px}\n.pill{background:var(--g);border:1px solid var(--gb);backdrop-filter:blur(18px) saturate(1.5);-webkit-backdrop-filter:blur(18px) saturate(1.5);border-radius:99px;padding:8px 14px;font-weight:700}\n.coins{flex:1;display:flex;align-items:center;gap:8px;font-size:18px}\n.lvl{font-size:13px;color:var(--m)}\nmain{flex:1;overflow-y:auto;overflow-x:hidden;padding:6px 14px calc(110px + env(safe-area-inset-bottom));-webkit-overflow-scrolling:touch}\n.page{animation:in .35s cubic-bezier(.2,.8,.2,1)}\n@keyframes in{from{opacity:0;transform:translateY(14px)}}\n.card{background:var(--g);border:1px solid var(--gb);backdrop-filter:blur(18px) saturate(1.4);-webkit-backdrop-filter:blur(18px) saturate(1.4);border-radius:22px;padding:14px;margin-bottom:12px}\nh2{margin:6px 2px 10px;font-size:20px}h3{margin:0 0 8px;font-size:16px}\n.sub{color:var(--m);font-size:13px}\n.row{display:flex;gap:10px;align-items:center}.sp{flex:1}\n.btn{border:0;border-radius:16px;padding:13px 16px;font-weight:700;font-size:15px;color:#fff;background:linear-gradient(135deg,var(--ac),var(--ac2));box-shadow:0 8px 24px rgba(92,80,255,.35);transition:transform .15s,opacity .2s;width:100%}\n.btn:active{transform:scale(.96)}.btn.dis{opacity:.4;pointer-events:none}\n.btn.gl{background:var(--g);border:1px solid var(--gb);box-shadow:none}\n.btn.ok{background:linear-gradient(135deg,#1fbf75,#8be04a);box-shadow:0 8px 24px rgba(40,200,120,.3)}\n.btn.bad{background:linear-gradient(135deg,#ff5a6a,#ff8a5a)}\n.btn.sm{padding:9px 12px;font-size:13px;width:auto;border-radius:13px}\n.chips{display:flex;gap:8px;flex-wrap:wrap}\n.chip{padding:9px 14px;border-radius:14px;background:var(--g);border:1px solid var(--gb);font-weight:700;transition:all .2s}\n.chip.on{background:linear-gradient(135deg,var(--ac),var(--ac2));border-color:transparent;box-shadow:0 6px 18px rgba(92,80,255,.35)}\ninput[type=text],input[type=number],input:not([type]){width:100%;background:rgba(0,0,0,.28);border:1px solid var(--gb);border-radius:14px;padding:12px 14px;color:var(--t);font-size:16px;outline:0;user-select:text}\ninput[type=range]{width:100%;accent-color:var(--ac)}\n.nav{position:fixed;left:14px;right:14px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:20;display:flex;padding:6px;border-radius:30px;background:rgba(30,30,50,.45);border:1px solid rgba(255,255,255,.18);backdrop-filter:blur(26px) saturate(1.8);-webkit-backdrop-filter:blur(26px) saturate(1.8);box-shadow:0 10px 40px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.2)}\n.nav .ind{position:absolute;top:6px;bottom:6px;border-radius:24px;background:linear-gradient(135deg,rgba(124,92,255,.75),rgba(39,211,255,.55));box-shadow:0 4px 18px rgba(92,80,255,.5);transition:left .38s cubic-bezier(.3,1.3,.5,1),width .3s}\n.nav button{position:relative;flex:1;background:0;border:0;color:var(--m);padding:8px 0 6px;font-size:11px;font-weight:600;display:flex;flex-direction:column;align-items:center;gap:2px;transition:color .25s}\n.nav button b{font-size:22px;line-height:1;transition:transform .3s cubic-bezier(.3,1.5,.5,1)}\n.nav button.on{color:#fff}.nav button.on b{transform:translateY(-2px) scale(1.15)}\n.nav .dot{position:absolute;top:4px;right:calc(50% - 22px);background:var(--bad);color:#fff;border-radius:9px;font-size:10px;padding:1px 5px}\n/* clicker */\n.tapwrap{display:flex;flex-direction:column;align-items:center;padding:8px 0 4px}\n.tap{width:230px;height:230px;border-radius:50%;border:0;font-size:110px;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 35% 30%,#ffe58a,#ffb020 45%,#c77700);box-shadow:0 0 0 10px rgba(255,200,60,.12),0 0 60px rgba(255,180,30,.45),inset 0 -10px 30px rgba(0,0,0,.25);transition:transform .08s;touch-action:manipulation}\n.tap:active,.tap.p{transform:scale(.93)}\n.bar{height:12px;border-radius:9px;background:rgba(255,255,255,.1);overflow:hidden;width:100%}\n.bar>i{display:block;height:100%;background:linear-gradient(90deg,var(--ac2),var(--ac));border-radius:9px;transition:width .2s}\n.fl{position:fixed;font-weight:800;font-size:22px;color:#ffe58a;pointer-events:none;z-index:50;text-shadow:0 2px 8px rgba(0,0,0,.5);animation:up .9s ease-out forwards}\n@keyframes up{to{transform:translateY(-90px);opacity:0}}\n/* items */\n.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}\n.it{position:relative;border-radius:18px;padding:10px 6px 8px;text-align:center;background:linear-gradient(160deg,rgba(255,255,255,.1),rgba(255,255,255,.03));border:1px solid var(--rc);box-shadow:0 0 18px -6px var(--rc),inset 0 0 22px -14px var(--rc);transition:transform .2s,box-shadow .2s;overflow:hidden}\n.it .e{font-size:38px;line-height:1.15;filter:drop-shadow(0 4px 8px rgba(0,0,0,.4))}\n.it .n{font-size:11px;font-weight:700;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.it .v{font-size:11px;color:var(--m)}\n.it.sel{transform:scale(.94);outline:2px solid #fff}\n.it.sel::after{content:'✓';position:absolute;top:5px;right:7px;font-weight:800;color:#fff;background:var(--ac);border-radius:50%;width:18px;height:18px;font-size:12px;line-height:18px}\n.r0{--rc:rgba(154,163,178,.55)}.r1{--rc:rgba(74,163,255,.8)}.r2{--rc:rgba(178,102,255,.85)}.r3{--rc:rgba(255,176,32,.9)}.r4{--rc:rgba(255,77,109,.95)}\n.k-rad{background:linear-gradient(160deg,rgba(120,255,60,.28),rgba(20,60,10,.35));animation:rad 2s ease-in-out infinite alternate;--rc:rgba(120,255,60,.95)}\n.k-rad .e{filter:drop-shadow(0 0 10px #7dff3c) hue-rotate(0deg)}\n@keyframes rad{to{box-shadow:0 0 28px 0 rgba(120,255,60,.75),inset 0 0 26px -8px rgba(120,255,60,.6)}}\n.k-void{background:linear-gradient(160deg,rgba(120,80,255,.3),rgba(10,10,40,.5));--rc:rgba(150,110,255,.95)}\n.k-gold{background:linear-gradient(160deg,rgba(255,200,60,.28),rgba(80,50,0,.35));--rc:rgba(255,200,60,.95)}\n.tag{position:absolute;left:5px;top:4px;font-size:10px}\n/* cases */\n.cases{display:grid;grid-template-columns:1fr 1fr;gap:12px}\n.case{border-radius:22px;padding:16px 10px;text-align:center;background:linear-gradient(160deg,rgba(255,255,255,.12),rgba(255,255,255,.03));border:1px solid var(--gb);transition:transform .2s}\n.case:active{transform:scale(.96)}\n.case .e{font-size:56px;animation:bob 3s ease-in-out infinite}\n@keyframes bob{50%{transform:translateY(-5px) rotate(-3deg)}}\n.case.rad{border-color:rgba(120,255,60,.7);box-shadow:0 0 30px -8px rgba(120,255,60,.7)}\n.sheet{position:fixed;inset:0;z-index:40;display:flex;align-items:flex-end;background:rgba(0,0,0,.55);animation:fade .25s}\n@keyframes fade{from{opacity:0}}\n.sheet>div{width:100%;max-height:92%;overflow-y:auto;background:rgba(24,24,40,.78);backdrop-filter:blur(30px) saturate(1.6);-webkit-backdrop-filter:blur(30px) saturate(1.6);border:1px solid rgba(255,255,255,.18);border-radius:28px 28px 0 0;padding:18px 16px calc(22px + env(safe-area-inset-bottom));animation:sl .38s cubic-bezier(.2,.9,.2,1)}\n@keyframes sl{from{transform:translateY(100%)}}\n.roul{position:relative;overflow:hidden;border-radius:18px;background:rgba(0,0,0,.3);border:1px solid var(--gb);padding:10px 0;margin:10px 0}\n.roul::before{content:'';position:absolute;left:50%;top:0;bottom:0;width:3px;margin-left:-1.5px;background:#fff;z-index:2;box-shadow:0 0 12px #fff}\n.strip{display:flex;gap:8px;will-change:transform}\n.strip .it{flex:0 0 92px}\n.pop{animation:pop .5s cubic-bezier(.3,1.6,.5,1) backwards}\n@keyframes pop{from{transform:scale(.3);opacity:0}}\n/* mines */\n.mg{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}\n.mc{aspect-ratio:1;border-radius:16px;border:1px solid var(--gb);background:linear-gradient(160deg,rgba(255,255,255,.14),rgba(255,255,255,.04));font-size:28px;display:flex;align-items:center;justify-content:center;transition:transform .15s,background .3s;color:#fff}\n.mc:active{transform:scale(.9)}\n.mc.s{background:linear-gradient(160deg,rgba(60,220,130,.5),rgba(20,90,50,.5));animation:pop .4s}\n.mc.b{background:linear-gradient(160deg,rgba(255,90,106,.6),rgba(100,10,30,.6));animation:pop .4s}\n.mc.g{opacity:.55}\n.big{font-size:34px;font-weight:800;text-align:center;margin:4px 0}\n.wheel{display:flex;gap:8px;margin:10px 0}\n.wheel div{flex:1;text-align:center;padding:18px 0;border-radius:16px;background:var(--g);border:1px solid var(--gb);font-weight:800;font-size:18px;transition:all .12s}\n.wheel div.h{background:linear-gradient(135deg,var(--ac),var(--ac2));transform:scale(1.07)}\n.wheel div.w{background:linear-gradient(135deg,#1fbf75,#8be04a);transform:scale(1.12)}\n.wheel div.l{background:linear-gradient(135deg,#ff5a6a,#ff8a5a)}\n.xb{flex:1;padding:12px 0;border-radius:16px;background:var(--g);border:1px solid var(--gb);text-align:center;font-weight:800;font-size:18px;transition:all .2s}\n.xb small{display:block;font-size:11px;color:var(--m);font-weight:600}\n.xb.on{background:linear-gradient(135deg,var(--ac),var(--ac2));border-color:transparent;transform:scale(1.05)}\n.ring{width:150px;height:150px;border-radius:50%;margin:8px auto;display:flex;align-items:center;justify-content:center;font-size:44px;position:relative}\n.ring svg{position:absolute;inset:0;transform:rotate(-90deg)}\n.seg{display:flex;background:var(--g);border:1px solid var(--gb);border-radius:16px;padding:4px;margin-bottom:12px}\n.seg button{flex:1;border:0;background:0;color:var(--m);padding:9px;border-radius:12px;font-weight:700;transition:all .25s}\n.seg button.on{background:linear-gradient(135deg,var(--ac),var(--ac2));color:#fff}\n.toast{position:fixed;left:50%;top:calc(14px + env(safe-area-inset-top));transform:translateX(-50%);z-index:90;padding:11px 18px;border-radius:16px;background:rgba(30,30,50,.85);backdrop-filter:blur(20px);border:1px solid var(--gb);font-weight:600;animation:tt 2.4s forwards;max-width:90%;text-align:center}\n@keyframes tt{0%{opacity:0;transform:translate(-50%,-14px)}10%,85%{opacity:1;transform:translate(-50%,0)}100%{opacity:0}}\n.up{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--gb)}.up:first-child{border-top:0}\n.av{width:62px;height:62px;border-radius:50%;background:linear-gradient(135deg,var(--ac),var(--ac2));display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:800}\n.stat{display:grid;grid-template-columns:1fr 1fr;gap:10px}.stat div{background:rgba(0,0,0,.2);border-radius:16px;padding:10px 12px}.stat b{display:block;font-size:17px}\n.top-r{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--gb)}.top-r:first-child{border-top:0}\n.mini{display:flex;gap:6px;flex-wrap:wrap}.mini .it{flex:0 0 58px;padding:5px 2px}.mini .it .e{font-size:26px}.mini .it .n,.mini .it .v{display:none}\n.actbar{position:fixed;left:14px;right:14px;bottom:calc(88px + env(safe-area-inset-bottom));z-index:19;display:flex;gap:8px;padding:8px;border-radius:22px;background:rgba(30,30,50,.6);border:1px solid var(--gb);backdrop-filter:blur(22px);animation:in .3s}\n\n.tiles{display:grid;grid-template-columns:1fr 1fr;gap:12px}\n.tile{border-radius:22px;padding:16px 12px;background:linear-gradient(160deg,rgba(255,255,255,.13),rgba(255,255,255,.03));border:1px solid var(--gb);transition:transform .2s;backdrop-filter:blur(14px)}\n.tile:active{transform:scale(.96)}.tile .e{font-size:40px}.tile b{display:block;margin-top:4px}.tile.w{grid-column:span 2;display:flex;align-items:center;gap:14px}\n.hist{display:flex;gap:6px;overflow-x:auto;padding:2px 0 8px}.hist span{flex:0 0 auto;padding:5px 10px;border-radius:12px;font-weight:800;font-size:13px;background:rgba(255,255,255,.1)}\n.h0{color:#ff8a98}.h1{color:#7cc0ff}.h2{color:#ffd166}.h3{color:#ff5a6a}\n.cv{width:100%;height:240px;border-radius:20px;background:rgba(0,0,0,.28);border:1px solid var(--gb);display:block}\n.sticky{position:static;padding-top:12px;margin-bottom:6px}\n.rost{display:flex;align-items:center;gap:8px;padding:8px 0;border-top:1px solid var(--gb);font-size:14px}.rost:first-child{border-top:0}\n.rost.me{color:#fff;font-weight:800}\n.tw{display:flex;flex-direction:column;gap:8px}\n.twr{display:flex;align-items:center;gap:8px;opacity:.5;transition:opacity .3s}.twr.cur{opacity:1}.twr.done{opacity:.85}\n.twr .m{width:62px;font-size:12px;color:var(--m);text-align:right;font-weight:700}\n.twr .cells{flex:1;display:grid;grid-template-columns:repeat(4,1fr);gap:6px}\n.tc{height:44px;border-radius:13px;border:1px solid var(--gb);background:linear-gradient(160deg,rgba(255,255,255,.16),rgba(255,255,255,.04));color:#fff;font-size:22px;transition:transform .15s}\n.tc:active{transform:scale(.92)}.tc.s{background:linear-gradient(160deg,rgba(60,220,130,.55),rgba(20,90,50,.55));animation:pop .35s}.tc.b{background:linear-gradient(160deg,rgba(255,90,106,.65),rgba(100,10,30,.6));animation:pop .35s}.tc.g{opacity:.5}\n.wheelw{--r:140px;position:relative;width:280px;height:280px;margin:6px auto}\n.wheelw svg{width:100%;height:100%}\n.arrow{position:absolute;left:50%;top:50%;width:0;height:0;transform-origin:0 0}\n.arrow i{position:absolute;left:-11px;top:calc(var(--r) * -1);border:11px solid transparent;border-bottom:30px solid #ffe14a;border-top:0;filter:drop-shadow(0 0 8px #ffb814) drop-shadow(0 2px 2px rgba(0,0,0,.6))}\n.arrow b{position:absolute;left:-2px;top:calc(var(--r) * -1 + 26px);width:4px;height:calc(var(--r) * .5);background:linear-gradient(#fff,transparent);border-radius:2px}\n.arrow s{display:none;position:absolute;left:-9px;top:-9px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 0 10px #fff}\n.wcen{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;flex-direction:column;pointer-events:none;font-weight:800}\n.msg{margin:6px 0;max-width:86%;padding:8px 12px;border-radius:16px 16px 16px 5px;background:var(--g);border:1px solid var(--gb)}\n.msg.me{margin-left:auto;border-radius:16px 16px 5px 16px;background:linear-gradient(135deg,rgba(124,92,255,.5),rgba(39,211,255,.35))}\n.msg small{display:block;color:var(--m);font-size:11px;font-weight:700}\n.msg.wd{max-width:100%;background:linear-gradient(135deg,rgba(255,176,32,.2),rgba(255,90,106,.15));border-color:rgba(255,176,32,.5)}\n.chatbar{position:sticky;bottom:calc(88px + env(safe-area-inset-bottom));display:flex;gap:8px;padding:8px;border-radius:22px;background:rgba(30,30,50,.7);border:1px solid var(--gb);backdrop-filter:blur(22px);margin-top:10px}\n.chatbar input{flex:1}.chatbar button{width:auto;padding:0 18px}\n.step{display:flex;align-items:center;gap:8px}.step button{width:44px;height:44px;border-radius:14px;border:1px solid var(--gb);background:var(--g);color:#fff;font-size:22px;font-weight:800}\n.step b{flex:1;text-align:center;font-size:22px}\n.cs .strip .it{flex:0 0 74px}.cs .it .n,.cs .it .v{display:none}.cs .it .e{font-size:30px}.cs.roul{padding:6px 0;margin:6px 0}\n.chk{display:flex;align-items:center;gap:8px;margin:8px 0;color:var(--m)}.chk input{width:20px;height:20px;accent-color:var(--ac)}\n.two{display:grid;grid-template-columns:1fr 1fr;gap:10px}\n.win{color:var(--ok)}.lose{color:var(--bad)}\n\nbutton,input{font-family:inherit}\nh2{font-weight:900;font-size:24px;letter-spacing:-.3px}h3{font-weight:800}\n.btn{font-weight:800;letter-spacing:.2px}.chip{font-weight:800}\n.cn{display:inline-block;width:1.08em;height:1.08em;border-radius:50%;vertical-align:-.2em;position:relative;background:radial-gradient(circle at 30% 26%,#fffbd0 0,#ffe066 22%,#ffb814 58%,#d98300 100%);box-shadow:inset 0 0 0 .09em #ffd45c,inset 0 -.12em .2em rgba(160,80,0,.55),0 0 .5em rgba(255,190,40,.55)}\n.cn::after{content:'M';position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:900 .62em/1 Rubik,sans-serif;color:#9a5a00;text-shadow:0 .06em 0 rgba(255,245,170,.9)}\n.tap .cn{width:1em;height:1em}\n.mg{grid-template-columns:repeat(5,minmax(0,1fr))}\n.mc{aspect-ratio:auto;height:calc((min(100vw,560px) - 92px)/5);min-width:0;min-height:0;width:100%;padding:0;overflow:hidden;font-size:24px;line-height:1;touch-action:manipulation;flex:none}\n.case{position:relative;overflow:hidden;border-color:var(--cc);box-shadow:0 0 26px -12px var(--cc),inset 0 0 30px -18px var(--cc);background:linear-gradient(170deg,rgba(255,255,255,.1),rgba(0,0,0,.18))}\n.case::before{content:'';position:absolute;inset:0;background:radial-gradient(circle at 50% 28%,var(--cc),transparent 68%);opacity:.34;pointer-events:none}\n.case>*{position:relative}\n.case .e{font-size:58px;filter:drop-shadow(0 8px 14px var(--cc))}\n.case b{display:block;font-weight:900;font-size:15px}\n.case .pr{display:inline-block;margin-top:7px;padding:5px 13px;border-radius:99px;background:rgba(0,0,0,.4);border:1px solid var(--cc);font-weight:800;font-size:13px;color:#fff}\n.rl{position:absolute;right:5px;top:4px;font-size:9px;font-weight:900;text-transform:uppercase;letter-spacing:.4px;color:var(--rc)}\n.r0{--rc:rgba(154,163,178,.7)}.r1{--rc:rgba(74,163,255,.9)}.r2{--rc:rgba(178,102,255,.95)}.r3{--rc:rgba(255,176,32,1)}\n.r4{--rc:rgba(255,77,109,1);background:linear-gradient(160deg,rgba(255,77,109,.3),rgba(255,176,32,.18));animation:leg 1.6s ease-in-out infinite alternate}\n@keyframes leg{to{box-shadow:0 0 30px 0 rgba(255,77,109,.85),inset 0 0 26px -6px rgba(255,176,32,.7)}}\n.r3{background:linear-gradient(160deg,rgba(255,176,32,.2),rgba(255,255,255,.03))}.r2{background:linear-gradient(160deg,rgba(178,102,255,.2),rgba(255,255,255,.03))}.r1{background:linear-gradient(160deg,rgba(74,163,255,.15),rgba(255,255,255,.03))}\n.days{display:grid;grid-template-columns:repeat(7,1fr);gap:6px}\n.dy{border-radius:14px;padding:8px 0;text-align:center;background:var(--g);border:1px solid var(--gb);font-size:10px}.dy b{display:block;font-size:14px;margin-top:2px}\n.dy.dn{background:rgba(61,220,132,.2);border-color:rgba(61,220,132,.6)}.dy.dn small::after{content:' ✓'}\n.dy.cur{background:linear-gradient(135deg,var(--ac),var(--ac2));border-color:transparent;transform:scale(1.07)}\n.xb{font-size:20px;font-weight:900}\n.xb[data-x=\"2\"]{border-color:#3b82f6}.xb[data-x=\"3\"]{border-color:#a855f7}.xb[data-x=\"10\"]{border-color:#f59e0b}.xb[data-x=\"50\"]{border-color:#ef4444}\n.wheelw svg{filter:drop-shadow(0 0 18px rgba(61,220,132,.25))}\n\n.pl2{padding:7px 14px;border-radius:99px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.2);font-weight:800;font-size:13px;white-space:nowrap}\n.bank{padding:6px 14px;border-radius:14px;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.12);font-size:13px;color:var(--mut,#aab)}.bank b{color:#fff;font-size:16px}\n.xg{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}\n.xbt{position:relative;border:2px solid var(--c);background:linear-gradient(160deg,rgba(255,255,255,.12),rgba(0,0,0,.25));border-radius:18px;padding:12px 8px;color:#fff;font:inherit;display:flex;flex-direction:column;align-items:center;gap:2px;box-shadow:0 0 22px -10px var(--c),inset 0 0 28px -16px var(--c);cursor:pointer}\n.xbt b{font-size:30px;font-weight:900;color:var(--c);text-shadow:0 0 14px var(--c)}.xbt small{opacity:.85;font-weight:700}.xbt .tot{font-size:12px;opacity:.9}.xbt .mi{font-size:12px;font-weight:800;color:#7cf0b0;min-height:15px}\n.xbt:active{transform:scale(.97)}.xbt.dis{opacity:.4;pointer-events:none}\n.prow{display:flex;align-items:center;gap:10px;padding:7px 0;border-bottom:1px solid rgba(255,255,255,.07)}.prow:last-child{border:0}\n.pav{width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:900;color:#fff;font-size:14px;flex:none}\n.xtag{padding:2px 9px;border-radius:9px;font-weight:900;font-size:13px;color:#fff}\n\u003c/style>\u003c/head>\u003cbody>\n\u003cdiv class=\"aurora\">\u003ci>\u003c/i>\u003ci>\u003c/i>\u003ci>\u003c/i>\u003c/div>\n\u003cdiv id=\"app\">\n  \u003cdiv class=\"top\">\u003cdiv class=\"pill coins\">\u003cspan>🪙\u003c/span>\u003cspan id=\"bal\">0\u003c/span>\u003c/div>\u003cdiv class=\"pill lvl\" id=\"lv\">Ур. 1\u003c/div>\u003c/div>\n  \u003cmain id=\"main\">\u003c/main>\n\u003c/div>\n\u003cdiv class=\"nav\" id=\"nav\">\u003cdiv class=\"ind\" id=\"ind\">\u003c/div>\u003c/div>\n\u003cdiv id=\"layer\">\u003c/div>\n\u003cscript>\nconst tg=window.Telegram&&Telegram.WebApp;if(tg){try{tg.ready();tg.expand();tg.setHeaderColor('#0b0b14');tg.setBackgroundColor('#0b0b14');tg.disableVerticalSwipes&&tg.disableVerticalSwipes()}catch(e){}}\nconst hap=(k='light')=>{try{tg.HapticFeedback.impactOccurred(k)}catch(e){}};\nconst hapN=k=>{try{tg.HapticFeedback.notificationOccurred(k)}catch(e){}};\nconst $=s=>document.querySelector(s);\nconst S={u:null,inv:[],meta:null,mines:null,tower:null,tab:'games',sel:new Set(),sub:'items',tradesIn:0};\nconst Q=new URLSearchParams(location.search);\nconst fmt=n=>{n=Math.floor(n);if(n>=1e6)return(n/1e6).toFixed(n>=1e7?1:2).replace(/\\.?0+$/,'')+'M';if(n>=1e4)return(n/1e3).toFixed(1).replace(/\\.0$/,'')+'K';return String(n).replace(/\\B(?=(\\d{3})+(?!\\d))/g,' ')};\nconst full=n=>String(Math.floor(n)).replace(/\\B(?=(\\d{3})+(?!\\d))/g,' ');\nconst esc=s=>String(s==null?'':s).replace(/[&\u003c>\"]/g,c=>({'&':'&amp;','\u003c':'&lt;','>':'&gt;','\"':'&quot;'}[c]));\nconst sleep=ms=>new Promise(r=>setTimeout(r,ms));\nfunction toast(t){const d=document.createElement('div');d.className='toast';d.textContent=t;document.body.appendChild(d);setTimeout(()=>d.remove(),2500)}\nasync function api(p,b={}){\n  try{const r=await fetch('/api/'+p,{method:'POST',headers:{'content-type':'application/json','x-init':tg?tg.initData:''},body:JSON.stringify(b)});\n    const j=await r.json();if(j.u)setU(j.u);if(j.err&&!b._q){if(j.err==='auth')toast('Открой игру через бота');else toast(j.err);hapN('error')}return j}\n  catch(e){toast('Нет связи');return{err:'net'}}}\nfunction setU(u){S.u=u;$('#bal').textContent=full(u.coins);$('#lv').textContent='Ур. '+u.level}\nconst rar=v=>v\u003c1000?0:v\u003c6000?1:v\u003c30000?2:v\u003c250000?3:4;\nconst G=i=>S.meta.gifts[i];\nconst RL=['Обычный','Необычный','Редкий','Эпик','Легенда'];\nconst rarP=p=>p\u003c.01?4:p\u003c.03?3:p\u003c.09?2:p\u003c.2?1:0;\nconst rp=(c,g)=>{const i=c.items.find(x=>x.g===g);return i?rarP(i.p):0};\nfunction fixCoins(root){const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),a=[];let n;while(n=w.nextNode()){if(n.nodeValue.indexOf('🪙')>=0)a.push(n)}\n  a.forEach(n=>{const ps=n.nodeValue.split('🪙'),f=document.createDocumentFragment();ps.forEach((p,i)=>{if(i){const c=document.createElement('i');c.className='cn';f.appendChild(c)}if(p)f.appendChild(document.createTextNode(p))});n.replaceWith(f)})}\nnew MutationObserver(ms=>{for(const m of ms)m.addedNodes.forEach(x=>{if(x.nodeType===3){if(x.nodeValue.indexOf('🪙')>=0&&x.parentNode)fixCoins(x.parentNode)}else if(x.nodeType===1)fixCoins(x)})}).observe(document.body,{childList:true,subtree:true});\nfunction itemEl(it,o={}){const g=G(it.g),sk=it.skin,sn=S.meta.skins[sk].name;\n  return `\u003cdiv class=\"it r${o.r!=null?o.r:rar(it.v)} ${sk!='n'?'k-'+sk:''} ${o.sel&&S.sel.has(it.id)?'sel':''} ${o.cls||''}\" data-id=\"${it.id}\" style=\"${o.st||''}\">${sk=='rad'?'\u003cspan class=\"tag\">☢️\u003c/span>':''}\u003cdiv class=\"e\">${g[1]}\u003c/div>\u003cdiv class=\"n\">${esc(g[0])}\u003c/div>\u003cdiv class=\"v\">${sn?esc(sn)+' · ':''}${fmt(it.v)}\u003c/div>\u003c/div>`}\nconst TABS=[['games','🎮','Игры'],['tap','🪙','Клик'],['tasks','📅','Задания'],['me','👤','Профиль']];\nfunction buildNav(){const n=$('#nav');TABS.forEach(t=>{const b=document.createElement('button');b.dataset.t=t[0];b.innerHTML=`\u003cb>${t[1]}\u003c/b>${t[2]}`;b.onclick=()=>go(t[0]);n.appendChild(b)})}\nfunction moveInd(){const i=TABS.findIndex(t=>t[0]===S.tab),n=$('#nav'),ind=$('#ind'),w=(n.clientWidth-12)/TABS.length;\n  ind.style.opacity=i\u003c0?0:1;if(i>=0){ind.style.width=w+'px';ind.style.left=(6+i*w)+'px'}\n  n.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.t===S.tab));\n  n.querySelectorAll('.dot').forEach(d=>d.remove());if(S.tradesIn){const b=n.querySelector('[data-t=inv]');const d=document.createElement('span');d.className='dot';d.textContent=S.tradesIn;b.appendChild(d)}}\nconst T={};\nfunction stopTimers(){clearTimeout(T.iceT);T.ice=false;clearTimeout(T.xoT);T.xo=false;clearTimeout(T.crash);clearTimeout(T.chat);cancelAnimationFrame(T.raf);T.crash=T.chat=null;T.cr=null;T.polling=0;T.kb=0;T.rf=0}\nlet flushing=null,pend=0,gameView=null;\nasync function flushTaps(){if(!pend)return;const n=pend;pend=0;const r=await api('tap',{n,_q:1});if(r.u&&S.tab==='tap')updTap()}\nfunction go(t){flushTaps();stopTimers();S.tab=t;S.sel.clear();S.sub='items';gameView=null;moveInd();hap();render()}\nfunction render(){stopTimers();const m=$('#main');m.scrollTop=0;clearAct();({games:vGames,cases:vCases,tap:vTap,inv:vInv,chat:vChat,me:vMe,tasks:vTasks})[S.tab](m)}\nfunction gv(v){gameView=v;render()}\nconst back=()=>`\u003cbutton class=\"btn gl sm\" onclick=\"gameView=null;render()\" style=\"margin-bottom:10px\">← Игры\u003c/button>`;\nfunction sheet(html,close=true){const l=$('#layer');l.innerHTML=`\u003cdiv class=\"sheet\">\u003cdiv id=\"sh\">${html}\u003c/div>\u003c/div>`;if(close)l.firstChild.onclick=e=>{if(e.target===l.firstChild)closeSheet()}}\nfunction closeSheet(){$('#layer').innerHTML=''}\nconst tm=ms=>{const s=Math.ceil(ms/1000),h=Math.floor(s/3600),mi=Math.floor(s%3600/60);return h?h+'ч '+mi+'м':mi+'м '+(s%60)+'с'};\n/* ---------- общие виджеты ---------- */\nlet LAST={mines:100,tower:100,x:100,crash:100,up:100,duel:500,ice:500};\nfunction betBox(id,val,title='Ставка'){return `\u003cdiv class=\"card\">\u003cdiv class=\"sub\" style=\"margin-bottom:6px\">${title}\u003c/div>\u003cinput type=\"number\" inputmode=\"numeric\" id=\"${id}\" value=\"${val}\">\u003cdiv class=\"chips\" style=\"margin-top:8px\">${[['100',100],['500',500],['1K',1000],['5K',5000],['½','h'],['×2','d'],['Макс','m']].map(a=>`\u003cdiv class=\"chip\" data-b=\"${a[1]}\">${a[0]}\u003c/div>`).join('')}\u003c/div>\u003c/div>`}\nfunction bindBet(id,set){const i=$('#'+id);i.oninput=()=>set(+i.value||0);document.querySelectorAll('[data-b]').forEach(e=>e.onclick=()=>{let v=+i.value||0,k=e.dataset.b;v=k==='h'?Math.floor(v/2):k==='d'?v*2:k==='m'?S.u.coins:+k;v=Math.max(10,Math.min(200000,Math.floor(v),Math.max(10,S.u.coins)));i.value=v;set(v);hap()})}\nconst getBet=id=>Math.floor(+$('#'+id).value||0);\n/* ---------- колесо ---------- */\nfunction arc(cx,cy,r,a0,a1){const p=a=>[cx+r*Math.sin(a*Math.PI/180),cy-r*Math.cos(a*Math.PI/180)];const[x0,y0]=p(a0),[x1,y1]=p(a1);return `M${cx} ${cy}L${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${a1-a0>180?1:0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}Z`}\nfunction wheelSvg(segs,c='#fff'){return `\u003csvg viewBox=\"0 0 200 200\">\u003ccircle cx=\"100\" cy=\"100\" r=\"98\" fill=\"rgba(0,0,0,.35)\" stroke=\"rgba(255,255,255,.2)\"/>${segs.map(s=>`\u003cpath d=\"${arc(100,100,94,s.a0,s.a1)}\" fill=\"${s.c}\" stroke=\"rgba(10,10,20,.9)\" stroke-width=\".8\"/>`).join('')}\u003ccircle cx=\"100\" cy=\"100\" r=\"38\" fill=\"#12121f\" stroke=\"rgba(255,255,255,.2)\"/>\u003c/svg>`}\nlet ARR=0;\nfunction spinArrow(el,target,ms=4200){const cur=ARR%360;let d=((target-cur)%360+360)%360;ARR+=360*5+d;el.style.transition=`transform ${ms}ms cubic-bezier(.08,.7,.12,1)`;el.style.transform=`rotate(${ARR}deg)`;return sleep(ms+80)}\nfunction arrowHtml(){return `\u003cdiv class=\"arrow\" id=\"arr\">\u003ci>\u003c/i>\u003cb>\u003c/b>\u003c/div>`}\nfunction resetArrow(){const a=$('#arr');if(a){a.style.transition='none';ARR=ARR%360;a.style.transform=`rotate(${ARR}deg)`}}\n/* ---------- игры: хаб ---------- */\nfunction vGames(m){\n  if(gameView){return({crash:vCrash,mines:vMines,tower:vTower,x:vX,up:vUp,duel:vDuel,battle:vBattle,top:vTop,ice:vIce,trade:vTrade})[gameView](m)}\n  m.innerHTML=`\u003cdiv class=\"page\">\u003ch2>Игры\u003c/h2>\u003cdiv class=\"tiles\">\n  \u003cdiv class=\"tile w\" data-g=\"crash\">\u003cdiv class=\"e\">🚀\u003c/div>\u003cdiv>\u003cb style=\"margin:0\">Краш\u003c/b>\u003cdiv class=\"sub\">Ракета взлетает, забери до взрыва · онлайн\u003c/div>\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile w\" data-g=\"cases\">\u003cdiv class=\"e\">📦\u003c/div>\u003cdiv>\u003cb style=\"margin:0\">Кейсы\u003c/b>\u003cdiv class=\"sub\">13 кейсов с подарками · ежедневный бесплатно\u003c/div>\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile\" data-g=\"mines\">\u003cdiv class=\"e\">💣\u003c/div>\u003cb>Мины\u003c/b>\u003cdiv class=\"sub\">Открывай клетки\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile\" data-g=\"tower\">\u003cdiv class=\"e\">🗼\u003c/div>\u003cb>Башня\u003c/b>\u003cdiv class=\"sub\">Поднимайся выше\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile\" data-g=\"x\">\u003cdiv class=\"e\">🎯\u003c/div>\u003cb>Иксы\u003c/b>\u003cdiv class=\"sub\">Онлайн-колесо x2–x50\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile\" data-g=\"up\">\u003cdiv class=\"e\">⚡\u003c/div>\u003cb>Апгрейд\u003c/b>\u003cdiv class=\"sub\">Шанс на колесе\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile\" data-g=\"duel\">\u003cdiv class=\"e\">⚔️\u003c/div>\u003cb>Дуэли\u003c/b>\u003cdiv class=\"sub\">1 на 1 на монеты\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile\" data-g=\"battle\">\u003cdiv class=\"e\">🥊\u003c/div>\u003cb>Битвы кейсов\u003c/b>\u003cdiv class=\"sub\">Побеждает дороже\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile w\" data-g=\"ice\">\u003cdiv class=\"e\">🏒\u003c/div>\u003cdiv>\u003cb style=\"margin:0\">Айс-арена\u003c/b>\u003cdiv class=\"sub\">Общая арена · шайба выбирает победителя\u003c/div>\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile w\" data-g=\"trade\">\u003cdiv class=\"e\">🤝\u003c/div>\u003cdiv>\u003cb style=\"margin:0\">Трейд\u003c/b>\u003cdiv class=\"sub\">Отправить монеты и подарки, обмен\u003c/div>\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile\" data-g=\"chat\">\u003cdiv class=\"e\">💬\u003c/div>\u003cb>Общий чат\u003c/b>\u003cdiv class=\"sub\">Вызовы и общение\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile\" data-g=\"inv\">\u003cdiv class=\"e\">🎒\u003c/div>\u003cb>Склад\u003c/b>\u003cdiv class=\"sub\">Подарки и обмены\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile w\" data-g=\"top\">\u003cdiv class=\"e\">🏆\u003c/div>\u003cdiv>\u003cb style=\"margin:0\">Топ игроков\u003c/b>\u003cdiv class=\"sub\">За день, неделю, месяц и всё время\u003c/div>\u003c/div>\u003c/div>\u003c/div>\n  \u003cdiv class=\"sub\" style=\"text-align:center;margin-top:14px\">Игровые монеты нельзя купить или вывести. Это просто игра.\u003c/div>\u003c/div>`;\n  m.querySelectorAll('[data-g]').forEach(e=>e.onclick=()=>{hap();const g=e.dataset.g;if(g==='chat'||g==='inv'||g==='cases')go(g);else gv(g)})}\n/* ---------- КРАШ ---------- */\nconst C={d:null,off:0,me:null,disp:1,boom:0,fin:null};\nfunction vCrash(m){\n  C.d=null;C.me=null;C.fin=null;\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003cdiv class=\"hist\" id=\"ch\">\u003c/div>\u003ccanvas class=\"cv\" id=\"cv\" width=\"700\" height=\"460\">\u003c/canvas>\n  \u003cdiv class=\"card\" style=\"margin-top:12px\" id=\"cb\">\u003c/div>\n  \u003cdiv class=\"card\">\u003ch3>Игроки раунда\u003c/h3>\u003cdiv id=\"cr\">\u003cdiv class=\"sub\">Загрузка…\u003c/div>\u003c/div>\u003c/div>\u003c/div>`;\n  T.cr=true;T.ep=(T.ep||0)+1;T.polling=0;poll();drawLoop()}\nasync function poll(){if(!T.cr||T.polling)return;clearTimeout(T.crash);const ep=T.ep;T.polling=1;const r=await api('crash',{_q:1});T.polling=0;if(!T.cr||T.ep!==ep)return;\n  if(r.round){const first=!C.d;C.d=r;C.off=r.now-Date.now();C.me=r.me;if(r.phase!=='crashed')C.fin=null;else C.fin=r.x;renderCrashUi(first)}\n  const ph=C.d?C.d.phase:'bet';T.crash=setTimeout(poll,ph==='fly'?650:ph==='crashed'?1000:1400)}\nconst crA=()=>C.d?C.d.a:.05,crB=()=>C.d?C.d.b:.012;\nconst crLn=ms=>{const t=Math.max(0,ms)/1000;return crA()*t+crB()*t*t};\nconst crInv=L=>(-crA()+Math.sqrt(crA()*crA()+4*crB()*L))/(2*crB());\nfunction crNow(){return Date.now()+C.off}\nfunction crPhase(){const d=C.d;if(!d)return{p:'load'};const n=crNow();\n  if(d.phase==='crashed')return{p:'crashed',x:d.x,next:Math.max(0,d.now+d.nextIn-n)};\n  if(n\u003cd.flyStart)return{p:'bet',left:d.flyStart-n};\n  return{p:'fly',m:Math.floor(Math.exp(crLn(n-d.flyStart))*100)/100}}\nfunction renderCrashUi(){const d=C.d;if(!d||!$('#cb'))return;\n  $('#ch').innerHTML=d.hist.map(x=>`\u003cspan class=\"${x\u003c2?'h0':x\u003c10?'h1':x\u003c50?'h2':'h3'}\">${x.toFixed(2)}x\u003c/span>`).join('')||'\u003cspan>нет игр\u003c/span>';\n  const me=C.me,ph=crPhase();\n  let btn='';\n  if(ph.p==='bet'&&!me)btn=`\u003cbutton class=\"btn\" id=\"cbb\">Поставить\u003c/button>`;\n  else if(ph.p==='bet'&&me)btn=`\u003cbutton class=\"btn dis\">Ставка ${full(me.bet)} принята ✓\u003c/button>`;\n  else if(ph.p==='fly'&&me&&!me.cash)btn=`\u003cbutton class=\"btn ok\" id=\"ccc\">Забрать\u003c/button>`;\n  else if(me&&me.cash)btn=`\u003cbutton class=\"btn dis\">Забрал ×${me.cash.toFixed(2)} · +${full(me.pay)}\u003c/button>`;\n  else btn=`\u003cbutton class=\"btn dis\">Жди следующий раунд\u003c/button>`;\n  if(!$('#cbet')||$('#cb').dataset.sig!==(me?'m':'n')){$('#cb').dataset.sig=me?'m':'n';\n    $('#cb').innerHTML=(me?'':`\u003cdiv class=\"sub\" style=\"margin-bottom:6px\">Ставка · авто-вывод (необязательно)\u003c/div>\u003cdiv class=\"two\">\u003cinput type=\"number\" inputmode=\"numeric\" id=\"cbet\" value=\"${LAST.crash}\">\u003cinput type=\"number\" inputmode=\"decimal\" id=\"cauto\" placeholder=\"Авто ×\" step=\"0.1\">\u003c/div>\u003cdiv class=\"chips\" style=\"margin:8px 0\">${[['100',100],['500',500],['1K',1000],['5K',5000],['½','h'],['×2','d'],['Макс','m']].map(a=>`\u003cdiv class=\"chip\" data-b=\"${a[1]}\">${a[0]}\u003c/div>`).join('')}\u003c/div>`)+`\u003cdiv id=\"cbtn\">${btn}\u003c/div>`;\n    if(!me)bindBet('cbet',v=>LAST.crash=v)}\n  else $('#cbtn').innerHTML=btn;\n  const bb=$('#cbb');if(bb)bb.onclick=async()=>{const bet=getBet('cbet'),auto=+($('#cauto').value||0);const r=await api('crash_bet',{bet,auto});if(r.me){C.me=r.me;hap('medium');renderCrashUi()}};\n  const cc=$('#ccc');if(cc)cc.onclick=async()=>{const r=await api('crash_cash');if(r.m){C.me={...C.me,cash:r.m,pay:r.pay};hapN('success');toast('+'+full(r.pay)+' 🪙 · ×'+r.m.toFixed(2));renderCrashUi()}else poll()};\n  $('#cr').innerHTML=d.players.length?d.players.map(p=>`\u003cdiv class=\"rost ${p.id===S.u.id?'me':''}\">\u003cspan class=\"sp\">${esc(p.n)}\u003c/span>\u003cspan>${fmt(p.b)} 🪙\u003c/span>\u003cspan style=\"width:96px;text-align:right\">${p.c?`\u003cb class=\"win\">×${p.c.toFixed(2)} +${fmt(p.p)}\u003c/b>`:(d.phase==='crashed'?'\u003cspan class=\"lose\">−'+fmt(p.b)+'\u003c/span>':'\u003cspan class=\"sub\">в игре\u003c/span>')}\u003c/span>\u003c/div>`).join(''):'\u003cdiv class=\"sub\">Пока никто не поставил\u003c/div>'}\nfunction drawLoop(){const cv=$('#cv');if(!cv)return;const g=cv.getContext('2d'),W=cv.width,H=cv.height;\n  const f=()=>{if(!$('#cv')||!T.cr)return;g.clearRect(0,0,W,H);const ph=crPhase();let m=1,txt='',sub='',boom=false;\n    if(ph.p==='load'){txt='…'}\n    else if(ph.p==='bet'){txt=(ph.left/1000).toFixed(1)+'с';sub='Принимаем ставки';\n      if(ph.left\u003c80&&!T.kb){T.kb=1;setTimeout(()=>{T.kb=0;poll()},60)}}\n    else if(ph.p==='fly'){m=ph.m;txt='×'+m.toFixed(2)}\n    else{m=ph.x;txt='×'+ph.x.toFixed(2);sub='Взрыв! Следующий раунд через '+Math.ceil(ph.next/1000)+'с';boom=true;if(ph.next\u003c50&&!T.rf){T.rf=1;setTimeout(()=>{T.rf=0;poll()},80)}}\n    // фон и звёзды\n    const bg=g.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#0d0a2a');bg.addColorStop(1,'#1b0f3d');g.fillStyle=bg;g.fillRect(0,0,W,H);\n    for(let q=0;q\u003c26;q++){const sx=(q*137.5)%W,sy=(q*71.3)%H;g.fillStyle='rgba(255,255,255,'+(.15+.25*((q*7)%5)/5)+')';g.fillRect(sx,sy,2,2)}\n    g.strokeStyle='rgba(255,255,255,.07)';g.lineWidth=1;for(let i=1;i\u003c5;i++){g.beginPath();g.moveTo(0,H*i/5);g.lineTo(W,H*i/5);g.stroke()}\n    // кривая: сначала медленно, потом всё быстрее\n    const lnM=Math.log(Math.max(1,m)),tNow=m>1?crInv(lnM):0,tmax=Math.max(12,tNow*1.12),lmax=Math.max(Math.log(3),lnM*1.15);\n    const px=t=>46+(W-110)*Math.min(1,t/tmax),py=l=>H-34-(H-90)*Math.min(1,l/lmax),lnAt=t=>crA()*t+crB()*t*t;\n    const col=boom?'#ff5a6a':m>=10?'#ffd166':m>=2?'#7cf0b0':'#27d3ff';\n    if(ph.p==='fly'||ph.p==='crashed'){\n      g.beginPath();g.moveTo(px(0),py(0));const stp=Math.max(tNow/70,.01);for(let t=stp;t\u003c=tNow;t+=stp)g.lineTo(px(t),py(lnAt(t)));g.lineTo(px(tNow),py(lnM));\n      const ex=px(tNow),ey=py(lnM);g.lineWidth=6;g.lineCap='round';g.strokeStyle=col;g.shadowColor=col;g.shadowBlur=22;g.stroke();g.shadowBlur=0;\n      g.lineTo(ex,H-34);g.lineTo(px(0),H-34);g.closePath();const gr=g.createLinearGradient(0,ey,0,H);gr.addColorStop(0,col+'55');gr.addColorStop(1,col+'00');g.fillStyle=gr;g.fill();\n      const t2=Math.max(0,tNow-.4),ang=Math.atan2(py(lnAt(tNow))-py(lnAt(t2)),px(tNow)-px(t2));\n      g.save();g.translate(ex,ey);g.rotate(boom?0:ang+Math.PI/4);g.font='54px serif';g.textAlign='center';g.textBaseline='middle';\n      if(!boom){const fl=10+Math.random()*10;g.fillStyle='rgba(255,170,40,.9)';g.beginPath();g.ellipse(-22,22,7,fl,Math.PI/4,0,7);g.fill()}\n      g.fillText(boom?'💥':'🚀',0,0);g.restore();g.textBaseline='alphabetic'}\n    else{g.save();g.translate(px(0)+6,py(0)-8);g.rotate(Math.PI/4*.0);g.font='54px serif';g.textAlign='center';g.fillText('🚀',0,0);g.restore()}\n    g.fillStyle=boom?'#ff5a6a':'#fff';g.font='900 76px Rubik,system-ui,sans-serif';g.textAlign='center';g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=14;g.fillText(txt,W/2,H/2-6);g.shadowBlur=0;\n    if(sub){g.font='600 26px -apple-system,system-ui,sans-serif';g.fillStyle='rgba(255,255,255,.7)';g.fillText(sub,W/2,H/2+36)}\n    if(ph.p==='fly'&&C.me&&!C.me.cash){const cc=$('#ccc');if(cc)cc.textContent='Забрать +'+full(C.me.bet*m)+' 🪙 (×'+m.toFixed(2)+')'}\n    if(ph.p==='fly'&&hapT\u003cDate.now()-350){hapT=Date.now();hap('light')}\n    T.raf=requestAnimationFrame(f)};f()}\nlet hapT=0;\n/* ---------- МИНЫ ---------- */\nlet mM=3;\nfunction vMines(m){const mg=S.mines;\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003ch2>💣 Мины\u003c/h2>\n  ${mg?'':betBox('bet',LAST.mines)+`\u003cdiv class=\"card\">\u003cdiv class=\"sub\" style=\"margin-bottom:8px\">Количество мин\u003c/div>\u003cdiv class=\"step\">\u003cbutton id=\"mm1\">−\u003c/button>\u003cb id=\"mv\">${mM}\u003c/b>\u003cbutton id=\"mm2\">+\u003c/button>\u003c/div>\u003cdiv class=\"chips\" style=\"margin-top:10px\">${[1,3,5,10,20,24].map(n=>`\u003cdiv class=\"chip ${n==mM?'on':''}\" data-m=\"${n}\">${n}\u003c/div>`).join('')}\u003c/div>\u003c/div>`}\n  \u003cdiv class=\"row\" style=\"margin-bottom:12px\">\u003cbutton class=\"btn gl sm\" id=\"rnd\" style=\"${mg?'':'display:none'}\">🎲 Случайная\u003c/button>\u003cbutton class=\"btn ${mg?(mg.rev.length?'ok':'dis'):''}\" id=\"mgo\">${mg?'Забрать '+full(Math.floor(mg.bet*mg.mult)):'Начать игру'}\u003c/button>\u003c/div>\n  \u003cdiv class=\"card\">\u003cdiv class=\"big\" id=\"mm\">${mg?'×'+mg.mult.toFixed(2):'×1.00'}\u003c/div>\u003cdiv class=\"sub\" style=\"text-align:center;margin-bottom:10px\" id=\"mi\">${mg?infoMines():'Выбери ставку и мины'}\u003c/div>\n  \u003cdiv class=\"mg\" id=\"mgd\">${Array.from({length:25},(_,i)=>`\u003cbutton class=\"mc ${mg&&mg.rev.includes(i)?'s':''}\" data-i=\"${i}\">${mg&&mg.rev.includes(i)?'💎':''}\u003c/button>`).join('')}\u003c/div>\u003c/div>\n  \u003c/div>`;\n  if(!mg){bindBet('bet',v=>LAST.mines=v);const setM=n=>{mM=Math.max(1,Math.min(24,n));$('#mv').textContent=mM;document.querySelectorAll('[data-m]').forEach(c=>c.classList.toggle('on',+c.dataset.m===mM));hap()};$('#mm1').onclick=()=>setM(mM-1);$('#mm2').onclick=()=>setM(mM+1);document.querySelectorAll('[data-m]').forEach(e=>e.onclick=()=>setM(+e.dataset.m))}\n  $('#mgo').onclick=async()=>{if(!S.mines){const bet=getBet('bet');const r=await api('mines_start',{bet,m:mM});if(!r.err){S.mines=r.mines;hap('medium');vMines($('#main'))}}\n    else{const r=await api('mines_cash');if(!r.err){hapN('success');S.mines=null;reveal(r.mines,r.rev);$('#mm').textContent='+'+full(r.win)+' 🪙';$('#mi').textContent='Забрал ×'+r.mult.toFixed(2);endBtn()}}};\n  $('#rnd').onclick=()=>{const free=[...document.querySelectorAll('.mc')].filter(b=>!b.classList.contains('s'));if(free.length)free[Math.floor(Math.random()*free.length)].click()};\n  document.querySelectorAll('.mc').forEach(b=>b.onclick=async()=>{if(!S.mines||b.classList.contains('s'))return;const r=await api('mines_pick',{i:+b.dataset.i});if(r.err){if(r.err==='Нет активной игры'){S.mines=null;vMines($('#main'))}return}\n    if(r.boom){hapN('error');S.mines=null;b.className='mc b';b.textContent='💥';reveal(r.mines,r.rev,b);$('#mm').textContent='−'+full(r.lost);$('#mi').textContent='Мина! Попробуй ещё';endBtn()}\n    else if(r.done){hapN('success');S.mines=null;b.className='mc s';b.textContent='💎';$('#mm').textContent='+'+full(r.win)+' 🪙';$('#mi').textContent='Все клетки открыты!';reveal(r.mines,r.rev);endBtn()}\n    else{hap('medium');b.className='mc s';b.textContent='💎';S.mines.rev=r.rev;S.mines.mult=r.mult;$('#mm').textContent='×'+r.mult.toFixed(2);$('#mi').textContent=infoMines(r.next);$('#mgo').textContent='Забрать '+full(Math.floor(S.mines.bet*r.mult));$('#mgo').className='btn ok'}})}\nfunction infoMines(next){const g=S.mines;return `Ставка ${full(g.bet)} · мин ${g.m}`+(next?` · следующая ×${next.toFixed(2)}`:'')}\nfunction reveal(mines,rev,skip){document.querySelectorAll('.mc').forEach(b=>{const i=+b.dataset.i;if(b===skip)return;if(mines.includes(i)){b.className='mc b g';b.textContent='💣'}else if(!rev.includes(i)){b.className='mc g'}});const r=$('#rnd');if(r)r.style.display='none'}\nfunction endBtn(){const b=$('#mgo');b.className='btn';b.textContent='Новая игра';b.onclick=()=>vMines($('#main'))}\n/* ---------- БАШНЯ ---------- */\nlet tRisk=1;const TW=[{rows:10,mines:1,n:'Низкий'},{rows:8,mines:2,n:'Средний'},{rows:5,mines:3,n:'Высокий'}];\nconst twMult=(r,k)=>k===0?1:Math.floor(Math.min(1000,.97*Math.pow(4/(4-TW[r].mines),k))*100)/100;\nfunction vTower(m){const tw=S.tower,risk=tw?tw.risk:tRisk,R=TW[risk].rows,picks=tw?tw.picks:[];\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003ch2>🗼 Башня\u003c/h2>\n  ${tw?'':betBox('bet',LAST.tower)+`\u003cdiv class=\"card\">\u003cdiv class=\"sub\" style=\"margin-bottom:8px\">Риск (мин в ряду из 4)\u003c/div>\u003cdiv class=\"seg\" style=\"margin:0\">${TW.map((t,i)=>`\u003cbutton data-r=\"${i}\" class=\"${i==tRisk?'on':''}\">${t.n} · ${t.mines}\u003c/button>`).join('')}\u003c/div>\u003c/div>`}\n  \u003cdiv style=\"margin-bottom:12px\">\u003cbutton class=\"btn ${tw?(picks.length?'ok':'dis'):''}\" id=\"tgo\">${tw?'Забрать '+full(Math.floor(tw.bet*tw.mult)):'Начать игру'}\u003c/button>\u003c/div>\n  \u003cdiv class=\"card\">\u003cdiv class=\"big\" id=\"tm\">${tw?'×'+tw.mult.toFixed(2):'×1.00'}\u003c/div>\u003cdiv class=\"sub\" style=\"text-align:center;margin-bottom:10px\" id=\"ti\">${tw?`Ставка ${full(tw.bet)} · следующий ряд ×${twMult(risk,picks.length+1).toFixed(2)}`:'Выбери ставку и риск'}\u003c/div>\n  \u003cdiv class=\"tw\" id=\"twd\">${Array.from({length:R},(_,k)=>R-1-k).map(r=>`\u003cdiv class=\"twr ${tw&&r===picks.length?'cur':''} ${r\u003cpicks.length?'done':''}\" data-r=\"${r}\">\u003cdiv class=\"m\">×${twMult(risk,r+1).toFixed(2)}\u003c/div>\u003cdiv class=\"cells\">${[0,1,2,3].map(c=>`\u003cbutton class=\"tc ${r\u003cpicks.length&&picks[r]===c?'s':''}\" data-c=\"${c}\">${r\u003cpicks.length&&picks[r]===c?'💎':''}\u003c/button>`).join('')}\u003c/div>\u003c/div>`).join('')}\u003c/div>\u003c/div>\n  \u003c/div>`;\n  if(!tw){bindBet('bet',v=>LAST.tower=v);document.querySelectorAll('[data-r].on,.seg [data-r]').forEach(e=>e.onclick=()=>{tRisk=+e.dataset.r;vTower($('#main'))})}\n  const endT=(res)=>{S.tower=null;const b=$('#tgo');b.className='btn';b.textContent='Новая игра';b.onclick=()=>vTower($('#main'));document.querySelectorAll('.twr').forEach(w=>w.classList.remove('cur'))};\n  $('#tgo').onclick=async()=>{if(!S.tower){const r=await api('tower_start',{bet:getBet('bet'),risk:tRisk});if(!r.err){S.tower=r.tower;S.tower.mult=1;hap('medium');vTower($('#main'))}}\n    else{const r=await api('tower_cash');if(!r.err){hapN('success');$('#tm').textContent='+'+full(r.win)+' 🪙';$('#ti').textContent='Забрал ×'+r.mult.toFixed(2);showMines(r.rows);endT()}}};\n  document.querySelectorAll('.tc').forEach(b=>b.onclick=async()=>{const tw2=S.tower;if(!tw2)return;const row=+b.closest('.twr').dataset.r;if(row!==tw2.picks.length)return;\n    const r=await api('tower_pick',{i:+b.dataset.c});if(r.err){if(r.err==='Нет активной игры'){S.tower=null;vTower($('#main'))}return}\n    if(r.boom){hapN('error');b.className='tc b';b.textContent='💥';showMines(r.rows,b);$('#tm').textContent='−'+full(r.lost);$('#ti').textContent='Мина! Попробуй ещё';endT()}\n    else{hap('medium');b.className='tc s';b.textContent='💎';tw2.picks=r.picks;tw2.mult=r.mult;\n      if(r.done){hapN('success');$('#tm').textContent='+'+full(r.win)+' 🪙';$('#ti').textContent='Вершина! ×'+r.mult.toFixed(2);endT()}\n      else{$('#tm').textContent='×'+r.mult.toFixed(2);$('#ti').textContent=`Ставка ${full(tw2.bet)} · следующий ряд ×${r.next.toFixed(2)}`;$('#tgo').textContent='Забрать '+full(Math.floor(tw2.bet*r.mult));$('#tgo').className='btn ok';\n        document.querySelectorAll('.twr').forEach(w=>{const rr=+w.dataset.r;w.classList.toggle('cur',rr===r.picks.length);w.classList.toggle('done',rr\u003cr.picks.length)})}}})}\nfunction showMines(rows,skip){document.querySelectorAll('.twr').forEach(w=>{const r=+w.dataset.r;w.querySelectorAll('.tc').forEach(c=>{if(c===skip)return;const i=+c.dataset.c;if(rows[r]&&rows[r].includes(i)){if(!c.classList.contains('s')){c.className='tc b g';c.textContent='💣'}}})})}\n/* ---------- ИКСЫ (онлайн) ---------- */\nconst XC={0:'#475569',2:'#3b82f6',3:'#a855f7',10:'#f59e0b',50:'#ef4444'};\nfunction xSlices(){const cnt={2:19,3:13,10:4,50:1,0:3},keys=Object.keys(cnt).map(Number),items=[];keys.forEach(k=>{for(let i=0;i\u003ccnt[k];i++)items.push({o:k,s:(i+.5)/cnt[k]})});items.sort((a,b)=>a.s-b.s||a.o-b.o);return items.map((s,i)=>({o:s.o,a0:i*9,a1:(i+1)*9,c:XC[s.o]}))}\nconst XX={d:null,off:0,sl:null,fb:0};\nfunction vX(m){XX.sl=xSlices();XX.d=null;XX.fb=0;\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003cdiv class=\"row\" style=\"margin-bottom:6px\">\u003ch2 class=\"sp\" style=\"margin:0\">🎯 Иксы онлайн\u003c/h2>\u003cspan class=\"pl2\" id=\"xst\">…\u003c/span>\u003c/div>\u003cdiv class=\"hist\" id=\"xh\">\u003c/div>\n  \u003cdiv class=\"wheelw\" style=\"width:290px;height:290px;--r:145px;margin:6px auto 0\">${wheelSvg(XX.sl)}\u003cdiv class=\"wcen\">\u003cspan id=\"xr\" style=\"font-size:34px\">?\u003c/span>\u003c/div>${arrowHtml()}\u003c/div>\n  \u003cdiv class=\"sub\" style=\"text-align:center;min-height:20px;margin-top:6px\" id=\"xi\">\u003c/div>\n  ${betBox('bet',LAST.x,'Сумма ставки')}\n  \u003cdiv class=\"xg\" id=\"xg\">${S.meta.xs.map(x=>`\u003cbutton class=\"xbt\" data-x=\"${x}\" style=\"--c:${XC[x]}\">\u003cb>x${x}\u003c/b>\u003csmall>шанс ${(97/x).toFixed(1).replace(/\\.0$/,'')}%\u003c/small>\u003cspan class=\"tot\" id=\"xt${x}\">ставки: 0\u003c/span>\u003cspan class=\"mi\" id=\"xm${x}\">\u003c/span>\u003c/button>`).join('')}\u003c/div>\n  \u003cdiv class=\"sub\" style=\"text-align:center;margin:8px 0\">Нажми на икс, чтобы поставить. Выпал твой икс — получишь ставку × икс. Можно ставить на несколько иксов.\u003c/div>\n  \u003cdiv class=\"card\">\u003ch3>Ставки игроков\u003c/h3>\u003cdiv id=\"xp\">\u003c/div>\u003c/div>\u003c/div>`;\n  bindBet('bet',v=>LAST.x=v);\n  document.querySelectorAll('.xbt').forEach(b=>b.onclick=async()=>{if(xPhase().p!=='bet'){toast('Ставки закрыты');return}const x=+b.dataset.x,bet=getBet('bet');const r=await api('xo_bet',{x,bet});if(r.ok){hap('medium');XX.d.mine[x]=(XX.d.mine[x]||0)+bet;XX.d.tot[x]=(XX.d.tot[x]||0)+bet;XX.d.players.unshift({n:S.u.name,x,b:bet,me:true});xRender()}});\n  T.xo=true;T.ep=(T.ep||0)+1;xPoll();xAnim()}\nfunction xPhase(){const d=XX.d;if(!d)return{p:'load'};const n=Date.now()+XX.off;if(n\u003cd.spinStart)return{p:'bet',left:d.spinStart-n};if(n\u003cd.endTs)return{p:'spin',s:(n-d.spinStart)/(d.endTs-d.spinStart)};return{p:'show'}}\nfunction xFinal(d){const c=XX.sl.filter(s=>s.o===d.res),sg=c[d.round%c.length];return 360*4+(sg.a0+sg.a1)/2}\nasync function xPoll(){if(!T.xo)return;const ep=T.ep;const r=await api('xo',{_q:1});if(!T.xo||T.ep!==ep)return;\n  if(r.round===undefined){T.xoT=setTimeout(xPoll,3000);return}\n  const nr=!XX.d||XX.d.round!==r.round;XX.d=r;XX.off=r.now-Date.now();if(nr)XX.fb=0;xRender();const ph=xPhase(),now=Date.now()+XX.off;\n  let nx=1500;if(ph.p==='bet')nx=Math.min(1500,Math.max(250,ph.left+150));else if(ph.p==='spin')nx=r.res==null?300:Math.max(400,r.endTs-now+250);else nx=Math.min(1500,Math.max(300,r.endTs+r.show-now+150));\n  T.xoT=setTimeout(xPoll,nx)}\nfunction xRender(){const d=XX.d;if(!d||!$('#xst'))return;const ph=xPhase();\n  $('#xh').innerHTML=d.hist.map(o=>`\u003cspan style=\"color:${XC[o]}\">${o?'x'+o:'мимо'}\u003c/span>`).join('')||'\u003cspan>нет игр\u003c/span>';\n  S.meta.xs.forEach(x=>{$('#xt'+x).textContent='ставки: '+fmt(d.tot[x]||0);$('#xm'+x).textContent=d.mine[x]?'твоя: '+fmt(d.mine[x]):''});\n  document.querySelectorAll('.xbt').forEach(b=>b.classList.toggle('dis',ph.p!=='bet'));\n  $('#xp').innerHTML=d.players.length?d.players.slice(0,40).map(p=>`\u003cdiv class=\"prow\">\u003cspan class=\"sp\">\u003cb>${p.me?'Ты':esc(p.n)}\u003c/b>\u003c/span>\u003cspan class=\"xtag\" style=\"background:${XC[p.x]}\">x${p.x}\u003c/span>\u003cb>${fmt(p.b)} 🪙\u003c/b>\u003c/div>`).join(''):'\u003cdiv class=\"sub\">Пока нет ставок\u003c/div>';\n  if(ph.p==='show'&&d.res!=null&&XX.fb!==d.round){XX.fb=d.round;const w=d.mine[d.res];$('#xr').textContent=d.res?'x'+d.res:'💨';$('#xr').style.color=XC[d.res];const my=Object.keys(d.mine).length;\n    $('#xi').innerHTML=w?`\u003cb class=\"win\">Выиграл +${full(w*d.res-w)} 🪙 · x${d.res}\u003c/b>`:my?`\u003cb class=\"lose\">Не повезло, выпало ${d.res?'x'+d.res:'мимо'}\u003c/b>`:`Выпало ${d.res?'x'+d.res:'мимо'}`;\n    if(my)hapN(w?'success':'error')}}\nfunction xAnim(){cancelAnimationFrame(T.raf);const f=()=>{if(!T.xo||!$('#arr'))return;const d=XX.d;if(d){const ph=xPhase(),ar=$('#arr');ar.style.transition='none';\n    const st=$('#xst');\n    if(ph.p==='bet'){ar.style.transform='rotate(0deg)';st.textContent='Ставки: '+Math.ceil(ph.left/1000)+' с';if(XX.shown!==d.round){XX.shown=d.round;$('#xr').textContent='?';$('#xr').style.color='';$('#xi').textContent=''}}\n    else if(ph.p==='spin'&&d.res!=null){const fin=xFinal(d),e=1-Math.pow(1-ph.s,3.2);ar.style.transform=`rotate(${fin*e}deg)`;st.textContent='Крутится…';if(Math.random()\u003c.1)hap('light')}\n    else if(ph.p==='spin'){st.textContent='Крутится…'}\n    else if(d.res!=null){ar.style.transform=`rotate(${xFinal(d)}deg)`;st.textContent=d.res?'Выпало x'+d.res:'Выпало мимо'}}\n    T.raf=requestAnimationFrame(f)};f()}\n/* ---------- АПГРЕЙД ---------- */\nlet uSel=null,uMode='item',uT={k:'x',x:2},uAmt='';\nfunction upBase(){if(uMode==='coins')return Math.max(0,+LAST.up||0);const it=S.inv.find(x=>x.id===uSel);return it?it.v:0}\nfunction upCalc(){const b=upBase();if(!b)return null;let tv=0,want=null;\n  if(uT.k==='x')tv=b*uT.x;else if(uT.k==='amt')tv=Math.floor(+uAmt||0);else{want=uT.g;tv=G(uT.g)[2]}\n  if(uMode==='item'&&want==null){let best=-1,bd=1e18;S.meta.gifts.forEach((g,i)=>{if(g[2]>b*1.05&&g[2]\u003c=b*50){const d=Math.abs(g[2]-tv);if(d\u003cbd){bd=d;best=i}}});if(best\u003c0)return{b,bad:'Нет подходящего приза'};want=best;tv=G(best)[2]}\n  if(!(tv>b*1.05))return{b,tv,bad:'Приз должен быть дороже'};if(tv>b*50)return{b,tv,bad:'Максимум ×50'};\n  return{b,tv,want,ch:Math.min(.9,.95*b/tv)}}\nfunction upWheel(c){const ch=c&&c.ch;return wheelSvg(ch?[{a0:-ch*180,a1:ch*180,c:'#22e07a'},{a0:ch*180,a1:360-ch*180,c:'#ff4d63'}]:[{a0:0,a1:359.9,c:'#334155'}])}\nfunction updUp(){const c=upCalc();$('#uws').innerHTML=upWheel(c);\n  $('#uc').innerHTML=`\u003cspan style=\"font-size:26px\">${c&&c.ch?(c.ch*100).toFixed(1)+'%':'—'}\u003c/span>`+(c&&c.want!=null&&uMode=='item'?`\u003cspan style=\"font-size:28px\">${G(c.want)[1]}\u003c/span>`:'');\n  $('#ui').innerHTML=!c?(uMode=='item'?'Выбери подарок ниже':'Введи ставку'):c.bad?`\u003cspan class=\"lose\">${c.bad}\u003c/span>`:(c.want!=null?esc(G(c.want)[0])+' · ':'Приз: ')+fmt(c.tv)+' 🪙';\n  const g=$('#go');if(g)g.classList.toggle('dis',!(c&&c.ch))}\nfunction upGiftSheet(){const b=upBase();if(!b){toast(uMode=='item'?'Сначала выбери свой подарок':'Сначала введи ставку');return}\n  const list=S.meta.gifts.map((g,i)=>({g,i})).filter(x=>x.g[2]>b*1.05&&x.g[2]\u003c=b*50).sort((a,c)=>a.g[2]-c.g[2]);\n  sheet(`\u003cdiv class=\"row\">\u003ch3 class=\"sp\" style=\"margin:0\">Желаемый приз\u003c/h3>\u003cbutton class=\"btn gl sm\" onclick=\"closeSheet()\">✕\u003c/button>\u003c/div>\u003cdiv class=\"sub\" style=\"margin:6px 0 10px\">Чем дороже приз, тем меньше шанс\u003c/div>${list.length?`\u003cdiv class=\"grid\">${list.map(x=>`\u003cdiv class=\"it r${rar(x.g[2])}\" data-gi=\"${x.i}\">\u003cdiv class=\"e\">${x.g[1]}\u003c/div>\u003cdiv class=\"n\">${esc(x.g[0])}\u003c/div>\u003cdiv class=\"v\">${fmt(x.g[2])} · ${(Math.min(.9,.95*b/x.g[2])*100).toFixed(1)}%\u003c/div>\u003c/div>`).join('')}\u003c/div>`:'\u003cdiv class=\"sub\">Нет подходящих призов\u003c/div>'}`);\n  document.querySelectorAll('[data-gi]').forEach(e=>e.onclick=()=>{uT={k:'gift',g:+e.dataset.gi};uAmt='';closeSheet();hap();const mm=$('#main'),sc=mm.scrollTop;vUp(mm);mm.scrollTop=sc})}\nfunction vUp(m){const inv=S.inv;\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003ch2>⚡ Апгрейд\u003c/h2>\u003cdiv class=\"seg\">\u003cbutton data-md=\"item\" class=\"${uMode=='item'?'on':''}\">Предмет\u003c/button>\u003cbutton data-md=\"coins\" class=\"${uMode=='coins'?'on':''}\">Монеты\u003c/button>\u003c/div>\n  \u003cdiv class=\"wheelw\" style=\"width:240px;height:240px;--r:120px\">\u003cdiv id=\"uws\" style=\"width:100%;height:100%\">\u003c/div>\u003cdiv class=\"wcen\" id=\"uc\">\u003c/div>${arrowHtml()}\u003c/div>\n  \u003cdiv class=\"sub\" style=\"text-align:center;margin-top:6px\" id=\"ui\">\u003c/div>\n  ${uMode=='coins'?betBox('bet',LAST.up):''}\n  \u003cdiv class=\"card\" style=\"margin-top:12px\">\u003cdiv class=\"sub\" style=\"margin-bottom:8px\">Желаемый приз\u003c/div>\u003cdiv class=\"chips\">${UPXS.map(x=>`\u003cdiv class=\"chip ${uT.k=='x'&&uT.x==x?'on':''}\" data-x=\"${x}\">×${x}\u003c/div>`).join('')}\u003c/div>\n  \u003cdiv class=\"row\" style=\"margin-top:10px\">\u003cinput type=\"number\" inputmode=\"numeric\" id=\"uamt\" placeholder=\"Своя сумма 🪙\" value=\"${uT.k=='amt'?uAmt:''}\">\u003cbutton class=\"btn gl sm ${uT.k=='gift'?'on':''}\" id=\"upg\" style=\"white-space:nowrap\">🎁 ${uT.k=='gift'?esc(G(uT.g)[0]):'Подарок'}\u003c/button>\u003c/div>\u003c/div>\n  \u003cdiv class=\"sticky\">\u003cbutton class=\"btn\" id=\"go\">Улучшить\u003c/button>\u003c/div>\n  ${uMode=='item'?`\u003ch3 style=\"margin-top:16px\">Твои подарки\u003c/h3>${inv.length?`\u003cdiv class=\"grid\" id=\"ig\">${inv.map(it=>itemEl(it,{cls:it.id===uSel?'sel':''})).join('')}\u003c/div>`:'\u003cdiv class=\"sub\">Пока пусто. Открой кейс!\u003c/div>'}`:''}\u003c/div>`;\n  const re=()=>{const mm=$('#main'),sc=mm.scrollTop;vUp(mm);mm.scrollTop=sc};\n  document.querySelectorAll('[data-md]').forEach(e=>e.onclick=()=>{uMode=e.dataset.md;if(uT.k=='gift')uT={k:'x',x:2};re()});\n  document.querySelectorAll('.chip[data-x]').forEach(e=>e.onclick=()=>{uT={k:'x',x:+e.dataset.x};uAmt='';hap();re()});\n  $('#uamt').oninput=e=>{uAmt=e.target.value;uT={k:'amt'};document.querySelectorAll('.chip[data-x]').forEach(z=>z.classList.remove('on'));$('#upg').textContent='🎁 Подарок';updUp()};\n  $('#upg').onclick=upGiftSheet;\n  if(uMode=='coins')bindBet('bet',v=>{LAST.up=v;updUp()});\n  document.querySelectorAll('#ig .it').forEach(e=>e.onclick=()=>{uSel=+e.dataset.id;hap();re()});\n  updUp();\n  $('#go').onclick=async()=>{const c=upCalc();if(!c||!c.ch){if(c&&c.bad)toast(c.bad);return}$('#go').classList.add('dis');\n    const bet=uMode=='coins'?getBet('bet'):0;\n    const r=uMode=='coins'?await api('upgrade_coins',{bet,...(uT.k=='gift'?{want:uT.g}:uT.k=='amt'?{target:c.tv}:{x:uT.x})}):await api('upgrade_item',{id:uSel,x:2,want:c.want});\n    if(r.err){$('#go').classList.remove('dis');return}\n    const ch=r.chance,ang=r.win?(Math.random()-.5)*ch*180*1.7:(ch*180+6+Math.random()*(360-ch*360-12));\n    const tk=setInterval(()=>hap('light'),170);await spinArrow($('#arr'),(ang+360)%360);clearInterval(tk);hapN(r.win?'success':'error');\n    if(uMode=='item'){const id=uSel;uSel=null;S.inv=S.inv.filter(x=>x.id!==id);if(r.got)S.inv.unshift(r.got);$('#ui').innerHTML=r.win?`\u003cb class=\"win\">Получилось! ${G(r.got.g)[1]} ${esc(G(r.got.g)[0])}\u003c/b>`:`\u003cb class=\"lose\">Не вышло, подарок сгорел\u003c/b>`}\n    else{if(r.got)S.inv.unshift(r.got);$('#ui').innerHTML=r.win?(r.got?`\u003cb class=\"win\">Получилось! ${G(r.got.g)[1]} ${esc(G(r.got.g)[0])}\u003c/b>`:`\u003cb class=\"win\">+${full(r.pay-bet)} 🪙\u003c/b>`):`\u003cb class=\"lose\">−${full(bet)} 🪙\u003c/b>`}\n    setTimeout(()=>{if(S.tab==='games'&&gameView==='up')re()},1800)}}\nconst UPXS=[1.5,2,3,5,10];\n/* ---------- ДУЭЛИ ---------- */\nasync function vDuel(m){\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003ch2>⚔️ Дуэли\u003c/h2>${betBox('bet',LAST.duel,'Ставка дуэли')}\n  \u003clabel class=\"chk\">\u003cinput type=\"checkbox\" id=\"dc\" checked> Показать вызов в общем чате\u003c/label>\u003cbutton class=\"btn\" id=\"dn\">Бросить вызов\u003c/button>\u003cdiv style=\"height:14px\">\u003c/div>\n  \u003cdiv class=\"card\">\u003ch3>Открытые дуэли\u003c/h3>\u003cdiv id=\"dl\">\u003cdiv class=\"sub\">Загрузка…\u003c/div>\u003c/div>\u003c/div>\u003cdiv class=\"card\">\u003ch3>Последние бои\u003c/h3>\u003cdiv id=\"dh\">\u003cdiv class=\"sub\">…\u003c/div>\u003c/div>\u003c/div>\u003c/div>`;\n  bindBet('bet',v=>LAST.duel=v);\n  $('#dn').onclick=async()=>{const r=await api('duel_create',{bet:getBet('bet'),chat:$('#dc').checked});if(r.id){hapN('success');toast('Вызов создан');duelShare(r.id);loadDuels()}};\n  loadDuels()}\nasync function loadDuels(){const r=await api('duel_list',{_q:1});if(!r.list||!$('#dl'))return;\n  $('#dl').innerHTML=r.list.length?r.list.map(d=>`\u003cdiv class=\"rost\">\u003cspan class=\"sp\">\u003cb>${esc(d.name)}\u003c/b>\u003c/span>\u003cb>${fmt(d.bet)} 🪙\u003c/b>${d.mine?`\u003cbutton class=\"btn gl sm\" data-s=\"${d.id}\">Ссылка\u003c/button>\u003cbutton class=\"btn bad sm\" data-c=\"${d.id}\">✕\u003c/button>`:`\u003cbutton class=\"btn sm\" data-j=\"${d.id}\">Принять\u003c/button>`}\u003c/div>`).join(''):'\u003cdiv class=\"sub\">Пока нет открытых дуэлей. Брось вызов!\u003c/div>';\n  $('#dh').innerHTML=r.hist.length?r.hist.map(h=>`\u003cdiv class=\"rost\">\u003cspan class=\"sp\">${esc(h.an)} ⚔️ ${esc(h.bn)}\u003c/span>\u003cb>${fmt(h.bet)} 🪙\u003c/b>\u003c/div>`).join(''):'\u003cdiv class=\"sub\">Пока пусто\u003c/div>';\n  document.querySelectorAll('[data-j]').forEach(b=>b.onclick=()=>duelJoin(+b.dataset.j));\n  document.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>duelShare(+b.dataset.s));\n  document.querySelectorAll('[data-c]').forEach(b=>b.onclick=async()=>{const x=await api('duel_cancel',{id:+b.dataset.c});if(x.ok){toast('Дуэль отменена, ставка возвращена');loadDuels()}})}\nfunction duelShare(id){const l=`https://t.me/${S.meta.bot}?start=duel_${id}`,u='https://t.me/share/url?url='+encodeURIComponent(l)+'&text='+encodeURIComponent('⚔️ Принимай вызов на дуэль в MPlay!');tg&&tg.openTelegramLink?tg.openTelegramLink(u):window.open(u)}\nasync function duelJoin(id){const r=await api('duel_join',{id});if(r.err){loadDuels&&$('#dl')&&loadDuels();return}\n  sheet(`\u003cdiv class=\"big\" id=\"dd\">⚔️\u003c/div>\u003cdiv class=\"sub\" style=\"text-align:center\">Дуэль против ${esc(r.vs)} · ставка ${full(r.bet)} 🪙\u003c/div>\u003cdiv class=\"big\" id=\"dr\" style=\"font-size:60px;margin:14px 0\">🪙\u003c/div>\u003cdiv id=\"dm\">\u003c/div>`,false);\n  const c=$('#dr');for(let i=0;i\u003c10;i++){c.style.transform=`rotateY(${i*180}deg)`;c.style.transition='transform .25s';hap('light');await sleep(250)}\n  c.textContent=r.win?'🏆':'💔';c.style.transform='none';hapN(r.win?'success':'error');\n  $('#dm').innerHTML=`\u003cdiv class=\"big ${r.win?'win':'lose'}\">${r.win?'Победа! +'+full(r.pot-r.bet):'Поражение −'+full(r.bet)} 🪙\u003c/div>\u003cbutton class=\"btn gl\" onclick=\"closeSheet();render()\" style=\"margin-top:10px\">Закрыть\u003c/button>`}\n/* ---------- БИТВЫ КЕЙСОВ ---------- */\nlet bPick=[];\nasync function vBattle(m){const cs=S.meta.cases.filter(c=>!c.daily);\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003ch2>🥊 Битва кейсов\u003c/h2>\u003cdiv class=\"card\">\u003cdiv class=\"sub\" style=\"margin-bottom:8px\">Выбери до 3 кейсов (нажимай, чтобы добавить)\u003c/div>\u003cdiv class=\"chips\">${cs.map(c=>`\u003cdiv class=\"chip\" data-k=\"${c.id}\">${c.emoji} ${esc(c.name)} · ${fmt(c.price)}\u003c/div>`).join('')}\u003c/div>\n  \u003cdiv class=\"sub\" style=\"margin:10px 0\" id=\"bp\">\u003c/div>\u003clabel class=\"chk\">\u003cinput type=\"checkbox\" id=\"bc\" checked> Показать в общем чате\u003c/label>\u003cbutton class=\"btn\" id=\"bn\">Создать битву\u003c/button>\u003cdiv class=\"sub\" style=\"margin-top:8px\">Побеждает тот, у кого выпало дороже. Победитель забирает все предметы.\u003c/div>\u003c/div>\n  \u003cdiv class=\"card\">\u003ch3>Открытые битвы\u003c/h3>\u003cdiv id=\"bl\">\u003cdiv class=\"sub\">Загрузка…\u003c/div>\u003c/div>\u003c/div>\u003c/div>`;\n  const upd=()=>{const tot=bPick.reduce((s,id)=>s+cs.find(c=>c.id===id).price,0);$('#bp').innerHTML=bPick.length?bPick.map(id=>cs.find(c=>c.id===id).emoji).join(' ')+' · итого '+full(tot)+' 🪙 \u003cspan class=\"sub\">(нажми кейс ещё раз — убрать последний такой)\u003c/span>':'Кейсы не выбраны'};\n  document.querySelectorAll('[data-k]').forEach(e=>e.onclick=()=>{const id=e.dataset.k;const i=bPick.lastIndexOf(id);if(i>=0&&bPick.length>=3||i>=0&&false){bPick.splice(i,1)}else if(bPick.length\u003c3)bPick.push(id);else{bPick=[]}hap();upd()});upd();\n  $('#bn').onclick=async()=>{if(!bPick.length)return toast('Выбери кейсы');const r=await api('battle_create',{cases:bPick,chat:$('#bc').checked});if(r.id){hapN('success');toast('Битва создана');battleShare(r.id);bPick=[];vBattle($('#main'))}};\n  loadBattles()}\nasync function loadBattles(){const r=await api('battle_list',{_q:1});if(!r.list||!$('#bl'))return;\n  $('#bl').innerHTML=r.list.length?r.list.map(d=>`\u003cdiv class=\"rost\">\u003cspan class=\"sp\">\u003cb>${esc(d.name)}\u003c/b> ${d.cases.map(id=>(S.meta.cases.find(c=>c.id===id)||{}).emoji).join('')}\u003c/span>\u003cb>${fmt(d.cost)} 🪙\u003c/b>${d.mine?`\u003cbutton class=\"btn gl sm\" data-s=\"${d.id}\">Ссылка\u003c/button>\u003cbutton class=\"btn bad sm\" data-c=\"${d.id}\">✕\u003c/button>`:`\u003cbutton class=\"btn sm\" data-j=\"${d.id}\">Играть\u003c/button>`}\u003c/div>`).join(''):'\u003cdiv class=\"sub\">Пока нет открытых битв\u003c/div>';\n  document.querySelectorAll('#bl [data-j]').forEach(b=>b.onclick=()=>battleJoin(+b.dataset.j));\n  document.querySelectorAll('#bl [data-s]').forEach(b=>b.onclick=()=>battleShare(+b.dataset.s));\n  document.querySelectorAll('#bl [data-c]').forEach(b=>b.onclick=async()=>{const x=await api('battle_cancel',{id:+b.dataset.c});if(x.ok){toast('Битва отменена, монеты возвращены');loadBattles()}})}\nfunction battleShare(id){const l=`https://t.me/${S.meta.bot}?start=battle_${id}`,u='https://t.me/share/url?url='+encodeURIComponent(l)+'&text='+encodeURIComponent('🥊 Заходи на битву кейсов в MPlay!');tg&&tg.openTelegramLink?tg.openTelegramLink(u):window.open(u)}\nasync function battleJoin(id){const r=await api('battle_join',{id});if(r.err){$('#bl')&&loadBattles();return}\n  const col=(arr,tot,name)=>`\u003cdiv class=\"sp\">\u003cdiv class=\"sub\" style=\"text-align:center\">${esc(name)}\u003c/div>\u003cdiv class=\"mini\" style=\"justify-content:center\">${arr.map(it=>itemEl({...it,id:0})).join('')}\u003c/div>\u003cdiv style=\"text-align:center;font-weight:800;margin-top:6px\">${fmt(tot)} 🪙\u003c/div>\u003c/div>`;\n  sheet(`\u003ch3 style=\"text-align:center\">🥊 Битва кейсов\u003c/h3>\u003cdiv class=\"row\" style=\"align-items:flex-start\">${col(r.b,r.tb,'Ты')}\u003cdiv style=\"font-size:22px;align-self:center\">VS\u003c/div>${col(r.a,r.ta,r.vs)}\u003c/div>\u003cdiv id=\"bm\" class=\"big\" style=\"margin-top:14px\">…\u003c/div>`,false);\n  await sleep(1400);hapN(r.win?'success':'error');\n  $('#bm').innerHTML=r.win?`\u003cspan class=\"win\">Победа! Все предметы твои\u003c/span>`:`\u003cspan class=\"lose\">Проигрыш\u003c/span>`;\n  if(r.win&&r.items)S.inv=r.items.concat(S.inv);\n  $('#bm').insertAdjacentHTML('afterend','\u003cbutton class=\"btn gl\" style=\"margin-top:10px\" onclick=\"closeSheet();render()\">Закрыть\u003c/button>')}\n/* ---------- ТОП ---------- */\nlet topP='day';\nasync function vTop(m){\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003ch2>🏆 Топ игроков\u003c/h2>\u003cdiv class=\"seg\">${[['day','День'],['week','Неделя'],['month','Месяц'],['all','Всё время']].map(a=>`\u003cbutton data-p=\"${a[0]}\" class=\"${a[0]==topP?'on':''}\">${a[1]}\u003c/button>`).join('')}\u003c/div>\u003cdiv class=\"card\" id=\"tl\">\u003cdiv class=\"sub\">Загрузка…\u003c/div>\u003c/div>\u003c/div>`;\n  document.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{topP=b.dataset.p;hap();vTop(m)});\n  const r=await api('top',{p:topP});if(!r.top||!$('#tl'))return;\n  $('#tl').innerHTML=(r.top.length?r.top.map((x,i)=>`\u003cdiv class=\"top-r ${x.id===S.u.id?'me':''}\">\u003cb style=\"width:28px\">${i\u003c3?['🥇','🥈','🥉'][i]:i+1}\u003c/b>\u003cdiv class=\"sp\">\u003cb>${esc(x.name)}\u003c/b>\u003cdiv class=\"sub\">Ур. ${x.level}\u003c/div>\u003c/div>\u003cb>${topP=='all'?fmt(x.w)+' 🪙':'+'+fmt(x.w)+' 🪙'}\u003c/b>\u003c/div>`).join(''):'\u003cdiv class=\"sub\">За этот период пока никого. Заработай монеты и попади в топ!\u003c/div>')+`\u003cdiv class=\"sub\" style=\"margin-top:10px\">${topP=='all'?'Считаются монеты и стоимость подарков':'Считается, сколько монет заработано за период'}\u003c/div>`}\n/* ---------- КЕЙСЫ ---------- */\nfunction vCases(m){const u=S.u;\n  m.innerHTML=`\u003cdiv class=\"page\">\u003cbutton class=\"btn gl sm\" onclick=\"go('games')\" style=\"margin-bottom:10px\">← Игры\u003c/button>\u003ch2>Кейсы\u003c/h2>\u003cdiv class=\"cases\">${S.meta.cases.map(c=>{const free=c.daily;const lock=free&&u.dailyIn>0;\n    return `\u003cdiv class=\"case\" style=\"--cc:${c.col||'#7c5cff'}\" data-c=\"${c.id}\">\u003cdiv class=\"e\">${c.emoji}\u003c/div>\u003cb>${esc(c.name)}\u003c/b>\u003cdiv class=\"pr\">${free?(lock?'через '+tm(u.dailyIn):'🎁 Бесплатно'):fmt(c.price)+' 🪙'}\u003c/div>\u003c/div>`}).join('')}\u003c/div>\u003c/div>`;\n  m.querySelectorAll('.case').forEach(e=>e.onclick=()=>{hap();caseSheet(e.dataset.c)})}\nfunction caseSheet(id){const c=S.meta.cases.find(x=>x.id===id),u=S.u;let cnt=1;\n  const body=()=>{const free=c.daily,lock=free&&u.dailyIn>0,cost=c.price*cnt;\n    return `\u003cdiv class=\"row\">\u003cdiv style=\"font-size:48px\">${c.emoji}\u003c/div>\u003cdiv class=\"sp\">\u003ch3 style=\"margin:0\">${esc(c.name)}\u003c/h3>\u003cdiv class=\"sub\">${free?'Раз в 24 часа':fmt(c.price)+' 🪙 за кейс'}\u003c/div>\u003c/div>\u003cbutton class=\"btn gl sm\" onclick=\"closeSheet()\">✕\u003c/button>\u003c/div>\n    ${free?'':`\u003cdiv class=\"chips\" style=\"margin:12px 0\">${[1,2,3,4,5].map(n=>`\u003cdiv class=\"chip ${n==cnt?'on':''}\" data-n=\"${n}\">×${n}\u003c/div>`).join('')}\u003c/div>`}\n    \u003cbutton class=\"btn ${lock||(!free&&u.coins\u003ccost)?'dis':''}\" id=\"op\">${lock?'Откроется через '+tm(u.dailyIn):free?'Открыть бесплатно':'Открыть ×'+cnt+' · '+fmt(cost)+' 🪙'}\u003c/button>\n    \u003ch3 style=\"margin-top:16px\">Что внутри\u003c/h3>\u003cdiv class=\"grid\">${c.items.slice().reverse().map(x=>`\u003cdiv class=\"it r${rarP(x.p)} ${c.skin!='n'?'k-'+c.skin:''}\">\u003cspan class=\"rl\">${RL[rarP(x.p)]}\u003c/span>\u003cdiv class=\"e\">${G(x.g)[1]}\u003c/div>\u003cdiv class=\"n\">${esc(G(x.g)[0])}\u003c/div>\u003cdiv class=\"v\">${fmt(x.v)} · ${x.p>=.01?(x.p*100).toFixed(1):(x.p*100).toFixed(2)}%\u003c/div>\u003c/div>`).join('')}\u003c/div>`};\n  const draw=()=>{sheet(body());document.querySelectorAll('#sh .chip').forEach(e=>e.onclick=()=>{cnt=+e.dataset.n;hap();draw()});$('#op').onclick=()=>openCase(c,cnt)};draw()}\nasync function openCase(c,cnt){const r=await api('open',{c:c.id,n:cnt});if(r.err){if(r.dailyIn!=null)S.u.dailyIn=r.dailyIn;return}\n  S.u.dailyIn=r.u.dailyIn;S.inv=r.out.concat(S.inv);hap('heavy');\n  const pool=c.items,N=44,W=34,small=cnt>1;\n  const pickRand=()=>{let x=Math.random(),s=0;for(const i of pool){s+=i.p;if(x\u003cs)return i}return pool[pool.length-1]};\n  const strips=r.out.map(it=>Array.from({length:N},(_,i)=>{const p=i===W?{g:it.g,v:it.v}:pickRand();return{id:i,g:p.g,skin:c.skin,v:p.v,r:rp(c,p.g)}}));\n  sheet(`\u003cdiv class=\"row\">\u003ch3 style=\"margin:0\" class=\"sp\">${esc(c.name)}${small?' ×'+cnt:''}\u003c/h3>\u003c/div>\u003cdiv class=\"${small?'cs':''}\">${strips.map((a,k)=>`\u003cdiv class=\"roul\">\u003cdiv class=\"strip\" data-k=\"${k}\">${a.map(x=>itemEl(x,{r:x.r})).join('')}\u003c/div>\u003c/div>`).join('')}\u003c/div>\u003cdiv class=\"sub\" style=\"text-align:center\" id=\"rt\">Крутим…\u003c/div>`,false);\n  const w=(small?74:92)+8;\n  document.querySelectorAll('.strip').forEach((st,k)=>{const box=st.parentElement;const off=W*w+(small?37:46)-box.clientWidth/2+(Math.random()*30-15);\n    st.style.transition='none';st.style.transform='translateX(0)';st.getBoundingClientRect();\n    st.style.transition=`transform ${4.6+k*.35}s cubic-bezier(.08,.75,.12,1)`;st.style.transform=`translateX(${-off}px)`});\n  const tk=setInterval(()=>hap('light'),190);\n  await sleep(4800+(cnt-1)*350);clearInterval(tk);hapN('success');result(r.out,c)}\nfunction result(out,c){const tot=out.reduce((s,x)=>s+x.v,0),sell=Math.floor(tot*S.meta.sellRate);\n  const t=$('#rt');if(t)t.outerHTML=`\u003cdiv class=\"grid\" style=\"grid-template-columns:repeat(${Math.min(3,out.length)},1fr);margin-top:8px\">${out.map(it=>itemEl(it,{cls:'pop',r:rp(c,it.g)})).join('')}\u003c/div>\u003cdiv class=\"sub\" style=\"text-align:center;margin:12px 0\">Стоимость: \u003cb>${full(tot)}\u003c/b> 🪙\u003c/div>\u003cdiv class=\"row\">\u003cbutton class=\"btn gl\" onclick=\"closeSheet();render()\">Оставить\u003c/button>\u003cbutton class=\"btn ok\" id=\"sl\">Продать за ${fmt(sell)}\u003c/button>\u003c/div>\u003cdiv style=\"height:8px\">\u003c/div>\u003cbutton class=\"btn gl\" id=\"ag\">Ещё раз\u003c/button>`;\n  $('#sl').onclick=async()=>{const ids=out.map(x=>x.id);const r=await api('sell',{ids});if(r.sold){S.inv=S.inv.filter(x=>!r.sold.includes(x.id));toast('+'+full(r.got)+' 🪙');hapN('success')}closeSheet();render()};\n  $('#ag').onclick=()=>{closeSheet();caseSheet(c.id)};if(S.tab==='cases')vCases($('#main'))}\n/* ---------- КЛИКЕР ---------- */\nfunction vTap(m){\n  m.innerHTML=`\u003cdiv class=\"page\">\u003cdiv class=\"card tapwrap\">\u003cbutton class=\"tap\" id=\"tp\">🪙\u003c/button>\n  \u003cdiv class=\"row\" style=\"width:100%;margin-top:14px\">\u003cspan class=\"sub\">⚡ Энергия\u003c/span>\u003cspan class=\"sp\">\u003c/span>\u003cb id=\"en\">\u003c/b>\u003c/div>\u003cdiv class=\"bar\">\u003ci id=\"enb\">\u003c/i>\u003c/div>\n  \u003cdiv class=\"sub\" style=\"margin-top:8px\">+\u003cb id=\"pw\">\u003c/b> за тап · восстановление \u003cb id=\"rg\">\u003c/b>/с\u003c/div>\u003c/div>\n  \u003cdiv class=\"card\">\u003ch3>Прокачка\u003c/h3>\u003cdiv id=\"ups\">\u003c/div>\u003c/div>\u003c/div>`;\n  const tp=$('#tp');\n  const hit=(e,tt)=>{e.preventDefault&&e.preventDefault();const u=S.u,k=u.tpt;if(u.energy\u003ck){hapN('warning');return}\n    u.energy-=k;u.coins+=u.power*k;pend++;$('#bal').textContent=full(u.coins);hap('light');\n    tp.classList.add('p');setTimeout(()=>tp.classList.remove('p'),70);\n    const t=tt||e;const f=document.createElement('div');f.className='fl';f.textContent='+'+(u.power*k);f.style.left=(t.clientX-12+(Math.random()*30-15))+'px';f.style.top=(t.clientY-40)+'px';document.body.appendChild(f);setTimeout(()=>f.remove(),900);updEn();\n    clearTimeout(flushing);flushing=setTimeout(flushTaps,1500);if(pend>=40)flushTaps()};\n  tp.addEventListener('touchstart',e=>{e.preventDefault();for(const t of e.changedTouches)hit({},t)},{passive:false});tp.addEventListener('mousedown',e=>{if(!('ontouchstart' in window))hit(e,e)});\n  updTap()}\nfunction updEn(){const u=S.u;if(!$('#en'))return;$('#en').textContent=Math.floor(u.energy)+' / '+u.enMax;$('#enb').style.width=Math.min(100,u.energy/u.enMax*100)+'%'}\nfunction updTap(){const u=S.u;if(!$('#tp'))return;updEn();$('#pw').textContent=u.power*u.tpt;$('#rg').textContent=u.regenS;\n  const nm=S.meta.up,ic={tap:'👆',en:'⚡',regen:'🔋',inc:'🏭',multi:'✌️'},lv={tap:u.tap,en:u.en,regen:u.regen,inc:u.inc,multi:u.multi};\n  $('#ups').innerHTML=Object.keys(nm).map(k=>`\u003cdiv class=\"up\">\u003cdiv style=\"font-size:26px\">${ic[k]}\u003c/div>\u003cdiv class=\"sp\">\u003cb>${nm[k]}\u003c/b>\u003cdiv class=\"sub\">Уровень ${lv[k]}${k=='multi'?' · '+(u.multi+1)+' клика за тап':''}\u003c/div>\u003c/div>${u.costs[k]?`\u003cbutton class=\"btn sm ${u.coins\u003cu.costs[k]?'dis':''}\" data-k=\"${k}\">${fmt(u.costs[k])} 🪙\u003c/button>`:'\u003cspan class=\"sub\">MAX\u003c/span>'}\u003c/div>`).join('');\n  document.querySelectorAll('#ups [data-k]').forEach(b=>b.onclick=async()=>{await flushTaps();const r=await api('upgrade',{k:b.dataset.k});if(!r.err){hapN('success');updTap()}})}\nsetInterval(()=>{if(!S.u)return;const u=S.u;u.energy=Math.min(u.enMax,u.energy+u.regenS/4);if(S.tab==='tap')updEn()},250);\nsetInterval(()=>{if(S.u&&S.tab==='tap'&&S.u.incH){const u=S.u;u.pending=Math.min(u.incH*u.incCap,u.pending+u.incH/3600*5)|0;if($('#cl')){$('#cl').textContent='Собрать '+fmt(u.pending);$('#cl').className='btn sm '+(u.pending\u003c1?'dis':'ok')}}},5000);\n/* ---------- СКЛАД ---------- */\nfunction clearAct(){const a=$('#act');if(a)a.remove()}\nfunction vInv(m){\n  m.innerHTML=`\u003cdiv class=\"page\">\u003cbutton class=\"btn gl sm\" onclick=\"go('games')\" style=\"margin-bottom:10px\">← Игры\u003c/button>\u003ch2>Склад\u003c/h2>\u003cdiv class=\"seg\">\u003cbutton data-s=\"items\" class=\"${S.sub=='items'?'on':''}\">Предметы\u003c/button>\u003cbutton data-s=\"tr\" class=\"${S.sub=='tr'?'on':''}\">Обмены${S.tradesIn?' ('+S.tradesIn+')':''}\u003c/button>\u003c/div>\u003cdiv id=\"ic\">\u003c/div>\u003c/div>`;\n  m.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{S.sub=b.dataset.s;S.sel.clear();hap();vInv(m)});\n  S.sub==='items'?invItems():invTrades()}\nfunction invItems(){const c=$('#ic');\n  if(!S.inv.length){c.innerHTML='\u003cdiv class=\"card sub\" style=\"text-align:center\">Склад пуст. Открой кейс или улучши предметы.\u003c/div>';return}\n  const worth=S.inv.reduce((s,x)=>s+x.v,0);\n  c.innerHTML=`\u003cdiv class=\"sub\" style=\"margin:0 2px 8px\">${S.inv.length} предметов · общая цена ${fmt(worth)} 🪙 · нажми, чтобы выбрать\u003c/div>\u003cdiv class=\"grid\" id=\"ig\">${S.inv.map(it=>itemEl(it,{sel:1})).join('')}\u003c/div>`;\n  c.querySelectorAll('.it').forEach(e=>e.onclick=()=>{const id=+e.dataset.id;S.sel.has(id)?S.sel.delete(id):S.sel.add(id);e.classList.toggle('sel');hap();actbar()});actbar()}\nfunction actbar(){clearAct();if(!S.sel.size||S.tab!=='inv'||S.sub!=='items')return;const ids=[...S.sel],its=S.inv.filter(x=>S.sel.has(x.id)),sum=Math.floor(its.reduce((s,x)=>s+x.v,0)*S.meta.sellRate);\n  const d=document.createElement('div');d.id='act';d.className='actbar';d.innerHTML=`\u003cbutton class=\"btn ok sm sp\" id=\"a1\">Продать ${fmt(sum)}\u003c/button>\u003cbutton class=\"btn sm sp\" id=\"a2\">Подарить\u003c/button>\u003cbutton class=\"btn gl sm\" id=\"a3\">✕\u003c/button>`;document.body.appendChild(d);\n  $('#a3').onclick=()=>{S.sel.clear();invItems()};\n  $('#a1').onclick=async()=>{const r=await api('sell',{ids});if(r.sold){S.inv=S.inv.filter(x=>!r.sold.includes(x.id));S.sel.clear();hapN('success');toast('+'+full(r.got)+' 🪙');invItems()}};\n  $('#a2').onclick=()=>giftSheet(ids)}\nfunction friendBox(cb,txt){sheet(`\u003cdiv class=\"row\">\u003ch3 class=\"sp\" style=\"margin:0\">${txt}\u003c/h3>\u003cbutton class=\"btn gl sm\" onclick=\"closeSheet()\">✕\u003c/button>\u003c/div>\u003cdiv style=\"height:10px\">\u003c/div>\u003cinput type=\"text\" id=\"fq\" placeholder=\"@ник или ID друга\" autocapitalize=\"none\">\u003cdiv style=\"height:10px\">\u003c/div>\u003cbutton class=\"btn\" id=\"fb\">Найти\u003c/button>\u003cdiv id=\"fr\">\u003c/div>`);\n  $('#fb').onclick=async()=>{const q=$('#fq').value;const r=await api('find',{q});if(r.err)return;cb(r)}}\nfunction giftSheet(ids){friendBox(r=>{const p=r.p;$('#fr').innerHTML=`\u003cdiv class=\"card\" style=\"margin-top:12px\">\u003cdiv class=\"row\">\u003cdiv class=\"av\" style=\"width:46px;height:46px;font-size:20px\">${esc(p.name[0]||'?')}\u003c/div>\u003cdiv class=\"sp\">\u003cb>${esc(p.name)}\u003c/b>\u003cdiv class=\"sub\">${p.uname?'@'+esc(p.uname)+' · ':''}Ур. ${p.level}\u003c/div>\u003c/div>\u003c/div>\u003c/div>\u003cbutton class=\"btn ok\" id=\"gs\">Подарить ${ids.length} шт.\u003c/button>`;\n  $('#gs').onclick=async()=>{const g=await api('gift',{to:p.id,ids});if(g.sent){S.inv=S.inv.filter(x=>!g.sent.includes(x.id));S.sel.clear();hapN('success');closeSheet();toast('Подарок отправлен 🎁');invItems()}}},'Кому подарить?')}\nlet tmpWant=new Set(),tmpGive=new Set();\nfunction invTrades(){const c=$('#ic');c.innerHTML=`\u003cbutton class=\"btn\" id=\"nt\">+ Новый обмен\u003c/button>\u003cdiv style=\"height:12px\">\u003c/div>\u003cdiv id=\"tl\">\u003cdiv class=\"sub\">Загрузка…\u003c/div>\u003c/div>`;\n  $('#nt').onclick=()=>tradeNew();\n  api('trades').then(r=>{if(!r.list)return;S.tradesIn=r.list.filter(x=>!x.mine).length;moveInd();$('#tl').innerHTML=r.list.length?r.list.map(t=>`\u003cdiv class=\"card\">\u003cdiv class=\"sub\">${t.mine?'Ты → '+esc(t.to):esc(t.from)+' → тебе'}\u003c/div>\u003cdiv class=\"row\" style=\"align-items:flex-start;margin:8px 0\">\u003cdiv class=\"sp\">\u003cdiv class=\"sub\">${t.mine?'Отдаёшь':'Отдаёт он'}\u003c/div>\u003cdiv class=\"mini\">${t.give.map(i=>itemEl(i)).join('')}\u003c/div>\u003c/div>\u003cdiv style=\"font-size:22px;align-self:center\">⇄\u003c/div>\u003cdiv class=\"sp\">\u003cdiv class=\"sub\">${t.mine?'Хочешь':'Просит у тебя'}\u003c/div>\u003cdiv class=\"mini\">${t.want.map(i=>itemEl(i)).join('')}\u003c/div>\u003c/div>\u003c/div>\n  \u003cdiv class=\"row\">${t.mine?`\u003cbutton class=\"btn gl sm sp\" data-a=\"cancel\" data-i=\"${t.id}\">Отменить\u003c/button>`:`\u003cbutton class=\"btn bad sm sp\" data-a=\"decline\" data-i=\"${t.id}\">Отклонить\u003c/button>\u003cbutton class=\"btn ok sm sp\" data-a=\"accept\" data-i=\"${t.id}\">Принять\u003c/button>`}\u003c/div>\u003c/div>`).join(''):'\u003cdiv class=\"card sub\" style=\"text-align:center\">Обменов нет\u003c/div>';\n    document.querySelectorAll('#tl [data-a]').forEach(b=>b.onclick=async()=>{const a=await api('trade_act',{id:+b.dataset.i,act:b.dataset.a});if(!a.err){hapN('success');const s=await api('state');if(s.inv)S.inv=s.inv;S.tradesIn=s.tradesIn||0;moveInd();invTrades()}})})}\nfunction tradeNew(){tmpWant.clear();tmpGive.clear();friendBox(r=>{\n  const p=r.p,box=()=>{$('#fr').innerHTML=`\u003cdiv class=\"card\" style=\"margin-top:12px\">\u003cb>${esc(p.name)}\u003c/b> \u003cspan class=\"sub\">Ур. ${p.level}\u003c/span>\u003c/div>\u003cdiv class=\"sub\" style=\"margin:8px 2px\">Что хочешь получить\u003c/div>\u003cdiv class=\"grid\" id=\"w\">${r.inv.slice(0,60).map(it=>itemEl(it,{cls:tmpWant.has(it.id)?'sel':''})).join('')||'\u003cdiv class=\"sub\">У него пусто\u003c/div>'}\u003c/div>\u003cdiv class=\"sub\" style=\"margin:12px 2px 8px\">Что отдашь\u003c/div>\u003cdiv class=\"grid\" id=\"g\">${S.inv.slice(0,60).map(it=>itemEl(it,{cls:tmpGive.has(it.id)?'sel':''})).join('')||'\u003cdiv class=\"sub\">У тебя пусто\u003c/div>'}\u003c/div>\u003cdiv style=\"height:12px\">\u003c/div>\u003cbutton class=\"btn ${tmpWant.size&&tmpGive.size?'':'dis'}\" id=\"sd\">Предложить обмен\u003c/button>`;\n    document.querySelectorAll('#w .it').forEach(e=>e.onclick=()=>{const id=+e.dataset.id;tmpWant.has(id)?tmpWant.delete(id):tmpWant.add(id);e.classList.toggle('sel');hap();$('#sd').className='btn '+(tmpWant.size&&tmpGive.size?'':'dis')});\n    document.querySelectorAll('#g .it').forEach(e=>e.onclick=()=>{const id=+e.dataset.id;tmpGive.has(id)?tmpGive.delete(id):tmpGive.add(id);e.classList.toggle('sel');hap();$('#sd').className='btn '+(tmpWant.size&&tmpGive.size?'':'dis')});\n    $('#sd').onclick=async()=>{const t=await api('trade_offer',{to:p.id,give:[...tmpGive],want:[...tmpWant]});if(t.ok){hapN('success');closeSheet();toast('Предложение отправлено');invTrades()}}};box()},'Обмен с игроком')}\n/* ---------- ЧАТ ---------- */\nlet chatLastId=0;\nfunction vChat(m){\n  m.innerHTML=`\u003cdiv class=\"page\">\u003cbutton class=\"btn gl sm\" onclick=\"go('games')\" style=\"margin-bottom:10px\">← Игры\u003c/button>\u003ch2>Общий чат\u003c/h2>\u003cdiv id=\"cm\">\u003cdiv class=\"sub\">Загрузка…\u003c/div>\u003c/div>\u003cdiv class=\"chatbar\">\u003cinput type=\"text\" id=\"ct\" maxlength=\"200\" placeholder=\"Сообщение…\">\u003cbutton class=\"btn\" id=\"cs\">➤\u003c/button>\u003c/div>\u003cdiv class=\"sub\" style=\"text-align:center;margin-top:6px\">Без ссылок и спама. Вызовы на дуэль можно создавать в разделе «Дуэли»\u003c/div>\u003c/div>`;\n  const send=async()=>{const t=$('#ct').value.trim();if(!t)return;$('#ct').value='';const r=await api('chat_send',{text:t});if(r.ok){hap();chatLoad(true)}};\n  $('#cs').onclick=send;$('#ct').onkeydown=e=>{if(e.key==='Enter')send()};\n  chatLoad(true)}\nasync function chatLoad(scroll){const r=await api('chat',{_q:1});if(S.tab!=='chat'||!$('#cm'))return;\n  if(r.msgs){const box=$('#cm'),mm0=$('#main'),stick=scroll||(mm0.scrollHeight-mm0.scrollTop-mm0.clientHeight\u003c160);\n    box.innerHTML=r.msgs.map(m=>{const me=m.uid===r.me;\n      if(m.k==='duel')return `\u003cdiv class=\"msg wd\">\u003csmall>${esc(m.n)}\u003c/small>⚔️ Дуэль на \u003cb>${fmt(m.dbet||0)} 🪙\u003c/b> ${m.dst==='open'?(me?'\u003cspan class=\"sub\">· ждёт соперника\u003c/span>':`\u003cbutton class=\"btn sm\" style=\"margin-top:6px\" data-dj=\"${m.ref}\">Принять вызов\u003c/button>`):'\u003cspan class=\"sub\">· уже сыграна\u003c/span>'}\u003c/div>`;\n      if(m.k==='battle')return `\u003cdiv class=\"msg wd\">\u003csmall>${esc(m.n)}\u003c/small>🥊 Битва кейсов ${(m.bcases||[]).map(id=>(S.meta.cases.find(c=>c.id===id)||{}).emoji).join('')} · \u003cb>${fmt(m.bcost||0)} 🪙\u003c/b> ${m.bst==='open'?(me?'\u003cspan class=\"sub\">· ждёт соперника\u003c/span>':`\u003cbutton class=\"btn sm\" style=\"margin-top:6px\" data-bj=\"${m.ref}\">Играть\u003c/button>`):'\u003cspan class=\"sub\">· уже сыграна\u003c/span>'}\u003c/div>`;\n      return `\u003cdiv class=\"msg ${me?'me':''}\">${me?'':`\u003csmall>${esc(m.n)}\u003c/small>`}${esc(m.t)}\u003c/div>`}).join('')||'\u003cdiv class=\"sub\">Пока тихо. Напиши первым!\u003c/div>';\n    box.querySelectorAll('[data-dj]').forEach(b=>b.onclick=()=>duelJoin(+b.dataset.dj));box.querySelectorAll('[data-bj]').forEach(b=>b.onclick=()=>battleJoin(+b.dataset.bj));\n    if(stick){const mm=$('#main');mm.scrollTop=mm.scrollHeight}}\n  T.chat=setTimeout(()=>chatLoad(false),5000)}\n/* ---------- АЙС-АРЕНА (общая) ---------- */\nconst IC={d:null,off:0,pos:{},fb:0};\nconst ICOL=['#3b82f6','#f97316','#22c55e','#a855f7','#ec4899','#eab308','#14b8a6','#ef4444','#6366f1','#84cc16'];\nconst icol=id=>ICOL[Math.abs([...String(id)].reduce((a,c)=>a*31+c.charCodeAt(0)|0,7))%ICOL.length];\nfunction vIce(m){\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003cdiv class=\"row\" style=\"margin-bottom:6px\">\u003ch2 class=\"sp\" style=\"margin:0\">🏒 Айс-арена\u003c/h2>\u003cspan class=\"pl2\" id=\"ist\">…\u003c/span>\u003c/div>\u003cdiv class=\"hist\" id=\"ihs\">\u003c/div>\n  \u003cdiv class=\"row\" style=\"justify-content:center;gap:8px;margin-bottom:8px\">\u003cdiv class=\"bank\">Банк \u003cb id=\"ibk\">0\u003c/b> 🪙\u003c/div>\u003cdiv class=\"bank\">Игроков \u003cb id=\"icn\">0\u003c/b>\u003c/div>\u003c/div>\n  \u003ccanvas class=\"cv\" id=\"icv\" width=\"640\" height=\"640\" style=\"height:auto;aspect-ratio:1/1\">\u003c/canvas>\n  ${betBox('bet',LAST.ice,'Твоя ставка')}\n  \u003cbutton class=\"btn\" id=\"ibt\">Поставить\u003c/button>\u003cdiv class=\"sub\" style=\"text-align:center;margin:8px 0\" id=\"ime\">\u003c/div>\n  \u003cdiv class=\"row\">\u003cbutton class=\"btn gl sm sp\" id=\"ish\">Позвать друзей\u003c/button>\u003c/div>\n  \u003cdiv class=\"card\" style=\"margin-top:12px\">\u003ch3>Игроки\u003c/h3>\u003cdiv id=\"ipl\">\u003c/div>\u003c/div>\u003c/div>`;\n  IC.d=null;IC.pos={};IC.fb=0;bindBet('bet',v=>LAST.ice=v);\n  $('#ibt').onclick=async()=>{if(iceReady().p==='fly'||iceReady().p==='done'){toast('Ставки закрыты');return}const r=await api('ice_bet',{bet:getBet('bet')});if(r.ok){hapN('success');IC.d&&(IC.d.me=(IC.d.me||0)+getBet('bet'));icePoll(true)}};\n  $('#ish').onclick=()=>{const l=`https://t.me/${S.meta.bot}?start=ice_0`,u='https://t.me/share/url?url='+encodeURIComponent(l)+'&text='+encodeURIComponent('🏒 Залетай в айс-арену MPlay! Ставим монеты, шайба выбирает победителя');tg&&tg.openTelegramLink?tg.openTelegramLink(u):window.open(u)};\n  T.ice=true;T.ep=(T.ep||0)+1;icePoll();iceDraw()}\nfunction iceReady(){const d=IC.d;if(!d)return{p:'load'};const n=Date.now()+IC.off;if(d.st==='wait')return{p:'wait'};if(n\u003cd.startTs)return{p:'count',left:d.startTs-n};if(n\u003cd.startTs+d.flight)return{p:'fly',s:(n-d.startTs)/d.flight};return{p:'done',n}}\nasync function icePoll(once){if(!T.ice)return;const ep=T.ep;if(!once)clearTimeout(T.iceT);const r=await api('ice',{_q:1});if(!T.ice||T.ep!==ep)return;\n  if(r.round===undefined){if(!once)T.iceT=setTimeout(icePoll,3000);return}\n  const nr=!IC.d||IC.d.round!==r.round;IC.d=r;IC.off=r.now-Date.now();if(nr){IC.fb=0;IC.path=null}iceRender();if(once)return;\n  const ph=iceReady(),now=Date.now()+IC.off;let nx=1500;\n  if(ph.p==='count')nx=Math.min(1500,Math.max(250,ph.left+150));else if(ph.p==='fly')nx=r.win==null?300:Math.max(400,r.startTs+r.flight-now+250);else if(ph.p==='done')nx=Math.min(1500,Math.max(400,r.startTs+r.flight+r.pause-now+200));\n  T.iceT=setTimeout(icePoll,nx)}\nfunction iceRender(){const d=IC.d;if(!d||!$('#ist'))return;const ph=iceReady(),tot=d.total||1;\n  $('#ibk').textContent=fmt(d.total);$('#icn').textContent=d.players.length;\n  $('#ihs').innerHTML=d.hist.map(h=>`\u003cspan>${esc(h.n)} \u003cb style=\"color:#7cf0b0\">+${fmt(h.p)}\u003c/b>\u003c/span>`).join('')||'\u003cspan>Пока нет игр\u003c/span>';\n  const me=d.players.find(p=>p.id===S.u.id);\n  $('#ime').innerHTML=me?`Твоя ставка ${full(me.b)} 🪙 · шанс \u003cb class=\"win\">${(me.b/tot*100).toFixed(1)}%\u003c/b> (можно добавить ещё)`:'Ставь монеты: чем больше ставка, тем больше шанс. Банк делят 95% победителю';\n  $('#ipl').innerHTML=d.players.length?[...d.players].sort((a,b)=>b.b-a.b).map(p=>`\u003cdiv class=\"prow\">\u003cspan class=\"pav\" style=\"background:${icol(p.id)}\">${esc((p.n[0]||'?').toUpperCase())}\u003c/span>\u003cspan class=\"sp\">\u003cb>${p.id===S.u.id?'Ты':esc(p.n)}\u003c/b>\u003c/span>\u003cspan class=\"sub\">${(p.b/tot*100).toFixed(1)}%\u003c/span>\u003cb>${fmt(p.b)} 🪙\u003c/b>\u003c/div>`).join(''):'\u003cdiv class=\"sub\">Пока никого\u003c/div>';\n  $('#ibt').classList.toggle('dis',ph.p==='fly'||ph.p==='done');\n  if(ph.p==='done'&&d.win&&IC.fb!==d.round){IC.fb=d.round;const w=d.win===S.u.id;if(me){hapN(w?'success':'error');toast(w?'🏆 Победа! +'+full(d.pot-me.b)+' 🪙':'Шайба остановилась не на тебе')}}}\nfunction iceSlots(d){const n=d.players.length,tot=d.total||1,out={};const two=n>9;const rings=two?[[.37,Math.ceil(n/2)],[.2,Math.floor(n/2)]]:[[.34,n]];let k=0;\n  d.players.forEach((p,i)=>{let r,idx,cnt;if(two){const outer=i%2===0;r=outer?rings[0][0]:rings[1][0];idx=Math.floor(i/2);cnt=outer?rings[0][1]:rings[1][1]}else{r=rings[0][0];idx=i;cnt=n}\n    const a=d.round*.7+Math.PI*2*idx/Math.max(1,cnt)+(two&&i%2?Math.PI/cnt:0);const sh=p.b/tot;out[p.id]={x:.5+Math.cos(a)*r,y:.5+Math.sin(a)*r,R:Math.max(22,Math.min(58,24+44*Math.sqrt(sh)))*(n>14?.72:1),sh}});return out}\nfunction icePath(d,tgt){let sd=d.round*9301+49297;const rn=()=>(sd=(sd*9301+49297)%233280)/233280;const pts=[[.5,.5]];let side=Math.floor(rn()*4);\n  for(let i=0;i\u003c9;i++){side=(side+1+Math.floor(rn()*3))%4;const c=.1+rn()*.8,e=.035;pts.push(side===0?[c,e]:side===1?[1-e,c]:side===2?[c,1-e]:[e,c])}\n  pts.push([tgt.x,tgt.y]);return pts}\nfunction iceDraw(){cancelAnimationFrame(T.raf);const cv=$('#icv');if(!cv)return;const g=cv.getContext('2d'),W=640;\n  const f=()=>{if(!$('#icv')||!T.ice)return;const d=IC.d,ph=iceReady(),now=Date.now();\n    const gr=g.createLinearGradient(0,0,W,W);gr.addColorStop(0,'#dff2ff');gr.addColorStop(1,'#9ccdf2');g.fillStyle=gr;g.fillRect(0,0,W,W);\n    g.strokeStyle='rgba(255,255,255,.7)';g.lineWidth=2;[[[0,150],[170,110],[330,200],[460,120],[640,170]],[[0,420],[120,380],[260,470],[420,400],[640,470]],[[200,640],[250,520],[330,450]],[[430,0],[470,90],[560,150]]].forEach(l=>{g.beginPath();g.moveTo(l[0][0],l[0][1]);l.slice(1).forEach(p=>g.lineTo(p[0],p[1]));g.stroke()});\n    g.strokeStyle='rgba(60,110,230,.35)';g.lineWidth=5;g.beginPath();g.arc(W/2,W/2,W*.12,0,7);g.stroke();g.lineWidth=14;g.strokeStyle='rgba(70,90,130,.55)';g.strokeRect(0,0,W,W);\n    let px=.5+Math.sin(now/600)*.015,py=.5+Math.cos(now/500)*.02,winner=null,over=false;\n    if(d){const sl=iceSlots(d);d.players.forEach(p=>{const t=sl[p.id];let c=IC.pos[p.id];if(!c)c=IC.pos[p.id]={x:.5,y:.5,R:10};c.x+=(t.x-c.x)*.14;c.y+=(t.y-c.y)*.14;c.R+=(t.R-c.R)*.14;c.sh=t.sh});\n      if(d.win&&sl[d.win]&&(ph.p==='fly'||ph.p==='done')){winner=d.win;const pts=icePath(d,sl[d.win]),L=[];let tot=0;for(let i=1;i\u003cpts.length;i++){const l=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);L.push(l);tot+=l}\n        const s=ph.p==='done'?1:Math.min(1,ph.s),e=1-Math.pow(1-s,2.2),tg=e*tot;let acc=0,i=0;while(i\u003cL.length-1&&acc+L[i]\u003ctg){acc+=L[i];i++}const k=Math.min(1,(tg-acc)/L[i]);px=pts[i][0]+(pts[i+1][0]-pts[i][0])*k;py=pts[i][1]+(pts[i+1][1]-pts[i][1])*k;over=s>=1}\n      d.players.forEach(p=>{const c=IC.pos[p.id],x=c.x*W,y=c.y*W,dim=over&&winner&&p.id!==winner;g.globalAlpha=dim?.35:1;\n        if(over&&p.id===winner){g.strokeStyle='rgba(255,215,0,'+(.5+.5*Math.sin(now/120))+')';g.lineWidth=8;g.beginPath();g.arc(x,y,c.R+8,0,7);g.stroke()}\n        g.fillStyle=icol(p.id);g.shadowColor=icol(p.id);g.shadowBlur=14;g.beginPath();g.arc(x,y,c.R,0,7);g.fill();g.shadowBlur=0;g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=3;g.stroke();\n        g.fillStyle='#fff';g.font='900 '+Math.round(c.R*.8)+'px Rubik,system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText((p.n[0]||'?').toUpperCase(),x,y+1);\n        g.textBaseline='alphabetic';g.font='800 15px Rubik,system-ui,sans-serif';g.fillStyle='#17304f';g.fillText((p.id===S.u.id?'Ты':p.n).slice(0,10)+' '+(c.sh*100).toFixed(0)+'%',x,y+c.R+18);g.globalAlpha=1})}\n    const cx=px*W,cy=py*W;g.fillStyle='rgba(0,0,0,.25)';g.beginPath();g.ellipse(cx+4,cy+7,20,9,0,0,7);g.fill();g.fillStyle='#14141c';g.shadowColor='#000';g.shadowBlur=12;g.beginPath();g.arc(cx,cy,19,0,7);g.fill();g.shadowBlur=0;g.strokeStyle='#777';g.lineWidth=3;g.beginPath();g.arc(cx,cy,13,0,7);g.stroke();\n    const st=$('#ist');\n    g.textAlign='center';\n    if(!d){st.textContent='…'}\n    else if(ph.p==='wait'){st.textContent='Ожидание игроков';const t='❄ Ожидание игроков';g.font='900 30px Rubik,system-ui,sans-serif';const w=g.measureText(t).width+44;g.fillStyle='rgba(255,255,255,.8)';g.beginPath();g.roundRect?g.roundRect(W/2-w/2,W*.62-30,w,60,30):g.rect(W/2-w/2,W*.62-30,w,60);g.fill();g.fillStyle='#1d4ed8';g.fillText(t,W/2,W*.62+10)}\n    else if(ph.p==='count'){st.textContent='Старт через '+Math.ceil(ph.left/1000)+' с';g.fillStyle='rgba(20,40,90,.85)';g.font='900 120px Rubik,system-ui,sans-serif';g.fillText(Math.ceil(ph.left/1000),W/2,W*.2)}\n    else if(ph.p==='fly')st.textContent='Шайба летит!';\n    else{const w=d.players.find(p=>p.id===d.win);st.textContent=w?'Победил '+w.n:'…'}\n    T.raf=requestAnimationFrame(f)};f()}\n/* ---------- ТРЕЙД (свободный) ---------- */\nlet trP=null,trSel=new Set();\nfunction vTrade(m){\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003ch2>🤝 Трейд\u003c/h2>\u003cdiv class=\"sub\" style=\"margin-bottom:10px\">Отправляй монеты и подарки любому игроку просто так, или меняйся предметами.\u003c/div>\n  \u003cdiv class=\"card\">\u003cinput type=\"text\" id=\"tq\" placeholder=\"@ник или ID игрока\" autocapitalize=\"none\">\u003cdiv style=\"height:10px\">\u003c/div>\u003cbutton class=\"btn\" id=\"tf\">Найти игрока\u003c/button>\u003c/div>\u003cdiv id=\"tr\">\u003c/div>\u003cbutton class=\"btn gl\" id=\"tsw\" style=\"margin-top:12px\">🔄 Обмен предметами\u003c/button>\u003cdiv style=\"height:14px\">\u003c/div>\u003c/div>`;\n  $('#tsw').onclick=()=>{S.sub='tr';go('inv')};\n  $('#tf').onclick=async()=>{const r=await api('find',{q:$('#tq').value});if(r.err)return;trP=r.p;trSel.clear();trShow()};\n  if(trP)trShow()}\nfunction trShow(){const p=trP;if(!p||!$('#tr'))return;\n  $('#tr').innerHTML=`\u003cdiv class=\"card\">\u003cdiv class=\"row\">\u003cdiv class=\"av\" style=\"width:46px;height:46px;font-size:20px\">${esc((p.name[0]||'?').toUpperCase())}\u003c/div>\u003cdiv class=\"sp\">\u003cb>${esc(p.name)}\u003c/b>\u003cdiv class=\"sub\">${p.uname?'@'+esc(p.uname)+' · ':''}Ур. ${p.level}\u003c/div>\u003c/div>\u003c/div>\u003c/div>\n  \u003cdiv class=\"card\">\u003ch3>💸 Отправить монеты\u003c/h3>\u003cinput type=\"number\" inputmode=\"numeric\" id=\"tcoin\" placeholder=\"Сколько монет\">\u003cdiv style=\"height:10px\">\u003c/div>\u003cbutton class=\"btn ok\" id=\"tcs\">Отправить монеты\u003c/button>\u003cdiv class=\"sub\" style=\"margin-top:6px\">Переводы доступны после 3 000 заработанных монет, до 300 000 в день\u003c/div>\u003c/div>\n  \u003cdiv class=\"card\">\u003ch3>🎁 Подарить предметы\u003c/h3>${S.inv.length?`\u003cdiv class=\"grid\" id=\"tgi\">${S.inv.map(it=>itemEl(it,{cls:trSel.has(it.id)?'sel':''})).join('')}\u003c/div>\u003cdiv style=\"height:10px\">\u003c/div>\u003cbutton class=\"btn ${trSel.size?'':'dis'}\" id=\"tgs\">Подарить выбранные (${trSel.size})\u003c/button>`:'\u003cdiv class=\"sub\">У тебя пока нет предметов\u003c/div>'}\u003c/div>`;\n  $('#tcs').onclick=async()=>{const a=Math.floor(+$('#tcoin').value||0);if(a\u003c10){toast('Минимум 10');return}const r=await api('send_coins',{to:p.id,amount:a});if(r.ok){hapN('success');toast('Отправлено '+fmt(a)+' 🪙 → '+r.to);$('#tcoin').value=''}};\n  document.querySelectorAll('#tgi .it').forEach(e=>e.onclick=()=>{const id=+e.dataset.id;trSel.has(id)?trSel.delete(id):trSel.add(id);e.classList.toggle('sel');hap();$('#tgs').className='btn '+(trSel.size?'':'dis');$('#tgs').textContent='Подарить выбранные ('+trSel.size+')'});\n  const gs=$('#tgs');if(gs)gs.onclick=async()=>{if(!trSel.size)return;const ids=[...trSel],g=await api('gift',{to:p.id,ids});if(g.sent){S.inv=S.inv.filter(x=>!g.sent.includes(x.id));trSel.clear();hapN('success');toast('Подарок отправлен 🎁');trShow()}}}\n/* ---------- ПРОФИЛЬ ---------- */\nasync function vMe(m){const u=S.u;m.innerHTML='\u003cdiv class=\"page\">\u003cdiv class=\"sub\">Загрузка…\u003c/div>\u003c/div>';\n  const p=await api('profile',{id:u.id});if(!p.p||S.tab!=='me')return;const q=p.p,link=`https://t.me/${S.meta.bot}?start=ref_${u.id}`;\n  m.innerHTML=`\u003cdiv class=\"page\">\u003ch2>Профиль\u003c/h2>\u003cdiv class=\"card\">\u003cdiv class=\"row\">\u003cdiv class=\"av\">${esc((q.name[0]||'?').toUpperCase())}\u003c/div>\u003cdiv class=\"sp\">\u003ch3 style=\"margin:0\">${esc(q.name)}\u003c/h3>\u003cdiv class=\"sub\">${q.uname?'@'+esc(q.uname)+' · ':''}Уровень ${q.level}\u003c/div>\u003c/div>\u003c/div>\n  \u003cdiv class=\"stat\" style=\"margin-top:12px\">\u003cdiv>\u003cspan class=\"sub\">Состояние\u003c/span>\u003cb>${fmt(q.worth)} 🪙\u003c/b>\u003c/div>\u003cdiv>\u003cspan class=\"sub\">Заработано\u003c/span>\u003cb style=\"color:#3ddc84\">${fmt(q.earned)} 🪙\u003c/b>\u003c/div>\u003cdiv>\u003cspan class=\"sub\">Проиграно\u003c/span>\u003cb style=\"color:#ff6b7a\">${fmt(q.lost)} 🪙\u003c/b>\u003c/div>\u003cdiv>\u003cspan class=\"sub\">Кейсов открыто\u003c/span>\u003cb>${q.opened}\u003c/b>\u003c/div>\u003cdiv>\u003cspan class=\"sub\">Лучший дроп\u003c/span>\u003cb>${fmt(q.best)} 🪙\u003c/b>\u003c/div>\u003cdiv>\u003cspan class=\"sub\">Побед\u003c/span>\u003cb>${q.wins}\u003c/b>\u003c/div>\u003cdiv>\u003cspan class=\"sub\">Серия входов\u003c/span>\u003cb>${q.streak} дн.\u003c/b>\u003c/div>\u003cdiv>\u003cspan class=\"sub\">Тапов\u003c/span>\u003cb>${fmt(q.tapped)}\u003c/b>\u003c/div>\u003c/div>\n  ${p.top.length?`\u003cdiv class=\"sub\" style=\"margin:12px 0 6px\">Лучшие предметы\u003c/div>\u003cdiv class=\"mini\">${p.top.map(i=>itemEl(i)).join('')}\u003c/div>`:''}\u003c/div>\n  \u003cdiv class=\"card\">\u003ch3>👥 Реферальная ссылка\u003c/h3>\u003cdiv class=\"sub\" style=\"margin-bottom:8px\">Ты получаешь \u003cb>10% от проигрышей\u003c/b> друзей. Когда друг наберёт 3000 монет, вы оба получите +2500\u003c/div>\u003cinput type=\"text\" readonly value=\"${link}\" id=\"rl\">\u003cdiv class=\"row\" style=\"margin-top:10px\">\u003cbutton class=\"btn gl\" id=\"cp\">Копировать\u003c/button>\u003cbutton class=\"btn\" id=\"inv\">Позвать друга\u003c/button>\u003c/div>\u003c/div>\n  \u003cbutton class=\"btn gl\" onclick=\"go('inv')\">🎒 Склад и обмены\u003c/button>\u003cdiv style=\"height:14px\">\u003c/div>\u003c/div>`;\n  $('#cp').onclick=()=>{try{navigator.clipboard.writeText(link);toast('Ссылка скопирована')}catch(e){$('#rl').select();toast('Выдели и скопируй')}};\n  $('#inv').onclick=()=>{const tx='🎮 Залетай в MPlay: краш, мины, кейсы с подарками и дуэли! Играем на игровые монеты.';const url='https://t.me/share/url?url='+encodeURIComponent(link)+'&text='+encodeURIComponent(tx);tg&&tg.openTelegramLink?tg.openTelegramLink(url):window.open(url)}}\n/* ---------- ЗАДАНИЯ ---------- */\nfunction vTasks(m){const b=S.u.bonus,u=S.u,lock=u.dailyIn>0;\n  m.innerHTML=`\u003cdiv class=\"page\">\u003ch2>Задания\u003c/h2>\u003cdiv class=\"card\">\u003cdiv class=\"row\">\u003ch3 class=\"sp\" style=\"margin:0\">📅 Ежедневный вход\u003c/h3>\u003cspan class=\"sub\">Серия: \u003cb>${b.streak} дн.\u003c/b>\u003c/span>\u003c/div>\u003cdiv class=\"sub\" style=\"margin:4px 0 12px\">Заходи каждый день — награда растёт до 7 000 монет. Пропустил день — серия начнётся заново.\u003c/div>\n  \u003cdiv class=\"days\">${b.rewards.map((r,i)=>`\u003cdiv class=\"dy ${(b.can?i+1\u003cb.day:i+1\u003c=b.day)?'dn':''} ${b.can&&i+1===b.day?'cur':''}\">\u003csmall>День ${i+1}\u003c/small>\u003cb>${r}\u003c/b>\u003c/div>`).join('')}\u003c/div>\n  \u003cbutton class=\"btn ${b.can?'ok':'dis'}\" id=\"bn\" style=\"margin-top:12px\">${b.can?'Забрать +'+b.reward+' 🪙':'Сегодня получено ✓'}\u003c/button>\u003c/div>\n  \u003cdiv class=\"card row\">\u003cdiv style=\"font-size:34px\">🎁\u003c/div>\u003cdiv class=\"sp\">\u003cb>Ежедневный кейс\u003c/b>\u003cdiv class=\"sub\">${lock?'Откроется через '+tm(u.dailyIn):'Бесплатно, можно открыть сейчас'}\u003c/div>\u003c/div>\u003cbutton class=\"btn sm\" id=\"dc\">Кейсы\u003c/button>\u003c/div>\n  \u003cdiv class=\"card row\">\u003cdiv style=\"font-size:34px\">📣\u003c/div>\u003cdiv class=\"sp\">\u003cb>Подписка на канал\u003c/b>\u003cdiv class=\"sub\">Скоро: подпишись и получи монеты\u003c/div>\u003c/div>\u003c/div>\u003c/div>`;\n  $('#bn').onclick=async()=>{const r=await api('bonus');if(r.got){hapN('success');toast('+'+r.got+' 🪙');vTasks($('#main'))}};\n  $('#dc').onclick=()=>go('cases')}\nfunction bonusPopup(){const b=S.u.bonus;if(!b||!b.can)return;\n  sheet(`\u003cdiv style=\"text-align:center\">\u003cdiv style=\"font-size:54px\">🎁\u003c/div>\u003ch3>Ежедневный бонус\u003c/h3>\u003cdiv class=\"sub\" style=\"margin-bottom:12px\">День ${b.day} из 7 · серия ${b.streak} дн.\u003c/div>\u003cdiv class=\"big\">+${b.reward} 🪙\u003c/div>\u003cbutton class=\"btn ok\" id=\"bq\">Забрать\u003c/button>\u003cdiv style=\"height:8px\">\u003c/div>\u003cbutton class=\"btn gl\" onclick=\"closeSheet()\">Позже\u003c/button>\u003c/div>`);\n  $('#bq').onclick=async()=>{const r=await api('bonus');if(r.got){hapN('success');toast('+'+r.got+' 🪙')}closeSheet();if(S.tab==='tasks')vTasks($('#main'))}}\n/* ---------- старт ---------- */\n(async()=>{buildNav();$('#lv').onclick=()=>{flushTaps();stopTimers();S.tab='me';gameView=null;moveInd();render()};moveInd();\n  const [mt,st]=await Promise.all([api('meta'),api('state')]);\n  if(!mt.gifts||!st.u){$('#main').innerHTML='\u003cdiv class=\"card\" style=\"margin-top:30px;text-align:center\">\u003ch3>Открой игру через бота\u003c/h3>\u003cdiv class=\"sub\">Эта страница работает только внутри Telegram\u003c/div>\u003c/div>';return}\n  S.meta=mt;S.inv=st.inv;S.mines=st.mines;S.tower=st.tower;S.tradesIn=st.tradesIn||0;moveInd();render();fixCoins(document.body);setTimeout(bonusPopup,500);\n  setInterval(()=>{if(S.u&&S.u.dailyIn>0)S.u.dailyIn=Math.max(0,S.u.dailyIn-1000)},1000);\n  window.addEventListener('resize',moveInd);document.addEventListener('visibilitychange',()=>{if(document.hidden)flushTaps()});\n  const d=+Q.get('d'),b=+Q.get('b'),ic=+Q.get('i');if(ic){S.tab='games';gameView='ice';moveInd();render()}else if(d){S.tab='games';gameView='duel';moveInd();render();setTimeout(()=>duelJoin(d),400)}else if(b){S.tab='games';gameView='battle';moveInd();render();setTimeout(()=>battleJoin(b),400)}\n})();\n\u003c/script>\u003c/body>\u003c/html>\n";
