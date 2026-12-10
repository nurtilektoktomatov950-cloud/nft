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
  { id: 'c150', name: 'Печенька', emoji: '🍪', price: 150, skin: 'n', col: '#e0a96d' },
  { id: 'c400', name: 'Шарик', emoji: '🎈', price: 400, skin: 'n', col: '#ff6b6b' },
  { id: 'c750', name: 'Меткий', emoji: '🎯', price: 750, skin: 'n', col: '#ff8f3d' },
  { id: 'c1500', name: 'Магия', emoji: '🔮', price: 1500, skin: 'n', col: '#a78bfa' },
  { id: 'c4k', name: 'Ракета', emoji: '🚀', price: 4000, skin: 'n', col: '#38bdf8' },
  { id: 'c10k', name: 'Алмаз', emoji: '💎', price: 10000, skin: 'n', col: '#22d3ee' },
  { id: 'c50k', name: 'Дракон', emoji: '🐉', price: 50000, skin: 'n', col: '#f43f5e' },
];
CASES.sort((a, b) => (b.daily ? 1 : 0) - (a.daily ? 1 : 0) || a.price - b.price);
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
    `CREATE TABLE IF NOT EXISTS n_rooms(id TEXT PRIMARY KEY, game TEXT, host TEXT, stake INTEGER, st TEXT, d TEXT, ver INTEGER DEFAULT 0, ts INTEGER)`,
    `CREATE TABLE IF NOT EXISTS n_rp(room TEXT, uid TEXT, PRIMARY KEY(room,uid))`,
    `CREATE INDEX IF NOT EXISTS n_rp_u ON n_rp(uid)`,
    `CREATE TABLE IF NOT EXISTS n_prog(uid TEXT, k TEXT, per INTEGER, v INTEGER DEFAULT 0, PRIMARY KEY(uid,k,per))`,
    `CREATE TABLE IF NOT EXISTS n_claim(uid TEXT, id TEXT, per INTEGER, PRIMARY KEY(uid,id,per))`,
    `CREATE TABLE IF NOT EXISTS n_hist(id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT, game TEXT, net INTEGER, ts INTEGER)`,
    `CREATE INDEX IF NOT EXISTS n_hist_u ON n_hist(uid, id)`,
    `CREATE TABLE IF NOT EXISTS n_duck(uid TEXT PRIMARY KEY, bet INTEGER, diff INTEGER, steps INTEGER, mult REAL, ts INTEGER)`,
    `CREATE TABLE IF NOT EXISTS n_hilo(uid TEXT PRIMARY KEY, bet INTEGER, card INTEGER, mult REAL, steps INTEGER, ts INTEGER)`,
    `CREATE TABLE IF NOT EXISTS n_tower(uid TEXT PRIMARY KEY, bet INTEGER, risk INTEGER, rows TEXT, picks TEXT, ts INTEGER)`,
  );
  for (const s of q) await env.DB.prepare(s).run();
  for (const s of ['ALTER TABLE n_users ADD COLUMN multi_lvl INTEGER DEFAULT 0', 'ALTER TABLE n_users ADD COLUMN wheel_day INTEGER DEFAULT 0', 'ALTER TABLE n_users ADD COLUMN turn INTEGER DEFAULT 0', 'ALTER TABLE n_users ADD COLUMN rb INTEGER DEFAULT 0', 'ALTER TABLE n_users ADD COLUMN title TEXT DEFAULT \'\'', 'ALTER TABLE n_users ADD COLUMN frame TEXT DEFAULT \'\'', 'ALTER TABLE n_users ADD COLUMN seen INTEGER DEFAULT 0', 'ALTER TABLE n_users ADD COLUMN muted INTEGER DEFAULT 0', 'ALTER TABLE n_users ADD COLUMN lost INTEGER DEFAULT 0', 'ALTER TABLE n_users ADD COLUMN login_day INTEGER DEFAULT 0', 'ALTER TABLE n_users ADD COLUMN streak INTEGER DEFAULT 0', 'ALTER TABLE n_ice ADD COLUMN jb INTEGER DEFAULT 0']) { try { await env.DB.prepare(s).run(); } catch {} }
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
    dailyIn: Math.max(0, u.daily_ts + 86400000 - t), lost: u.lost || 0, bonus: bonusInfo(u, t), wheel: (u.wheel_day || 0) < dayIdx(t) ? 1 : 0, title: u.title || '', frame: u.frame || '',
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
    if (r && t - start > 30000) start = t;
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

// ---- игры с друзьями (комнаты) ----
const RMS = { ttt: { min: 2, max: 2, auto: 1, n: 'Крестики-нолики' }, rps: { min: 2, max: 2, auto: 1, n: 'Камень-ножницы-бумага' }, tw: { min: 2, max: 2, auto: 1, n: 'Башни' }, quiz: { min: 2, max: 6, n: 'Викторина' }, safe: { min: 2, max: 6, n: 'Сейф' }, dice: { min: 2, max: 2, auto: 1, n: 'Кости' }, gold: { min: 2, max: 4, n: 'Золотая жила' } };
const RM_WIN = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const QN = 7, QT = 15000, QS = 3500;
const QUIZ = [
  ['Столица Австралии?', ['Сидней', 'Канберра', 'Мельбурн', 'Перт'], 1],
  ['Сколько планет в Солнечной системе?', ['7', '8', '9', '10'], 1],
  ['Самая большая планета Солнечной системы?', ['Сатурн', 'Нептун', 'Юпитер', 'Земля'], 2],
  ['Какой океан самый большой?', ['Атлантический', 'Индийский', 'Северный Ледовитый', 'Тихий'], 3],
  ['Сколько секунд в одном часе?', ['360', '3600', '6000', '36000'], 1],
  ['Какой химический символ у золота?', ['Ag', 'Go', 'Au', 'Gd'], 2],
  ['Автор романа «Война и мир»?', ['Достоевский', 'Толстой', 'Чехов', 'Пушкин'], 1],
  ['Самое высокое животное на Земле?', ['Слон', 'Жираф', 'Верблюд', 'Лось'], 1],
  ['Сколько континентов на Земле?', ['5', '6', '7', '8'], 2],
  ['Какая страна подарила миру пиццу?', ['Франция', 'Испания', 'Италия', 'Греция'], 2],
  ['Самая длинная река в Евразии?', ['Янцзы', 'Волга', 'Амазонка', 'Дунай'], 0],
  ['Сколько игроков в футбольной команде на поле?', ['9', '10', '11', '12'], 2],
  ['Какой газ мы вдыхаем для жизни?', ['Азот', 'Кислород', 'Гелий', 'Углекислый'], 1],
  ['Столица Японии?', ['Киото', 'Осака', 'Токио', 'Нагоя'], 2],
  ['Сколько будет 12 × 12?', ['124', '134', '144', '154'], 2],
  ['Какая планета называется красной?', ['Венера', 'Марс', 'Меркурий', 'Юпитер'], 1],
  ['Кто написал «Евгений Онегин»?', ['Лермонтов', 'Гоголь', 'Пушкин', 'Тургенев'], 2],
  ['Столица Кыргызстана?', ['Ош', 'Бишкек', 'Каракол', 'Талас'], 1],
  ['Самое большое озеро Кыргызстана?', ['Сон-Куль', 'Иссык-Куль', 'Чатыр-Куль', 'Кёль-Суу'], 1],
  ['Сколько цветов у радуги?', ['5', '6', '7', '8'], 2],
  ['Какое животное самое быстрое на суше?', ['Лев', 'Гепард', 'Антилопа', 'Конь'], 1],
  ['Сколько сторон у шестиугольника?', ['5', '6', '7', '8'], 1],
  ['Какой металл жидкий при комнатной температуре?', ['Свинец', 'Олово', 'Ртуть', 'Цинк'], 2],
  ['В каком году человек впервые полетел в космос?', ['1957', '1961', '1969', '1975'], 1],
  ['Первый человек в космосе?', ['Герман Титов', 'Юрий Гагарин', 'Алексей Леонов', 'Нил Армстронг'], 1],
  ['Столица Франции?', ['Лион', 'Марсель', 'Париж', 'Ницца'], 2],
  ['Сколько дней в високосном году?', ['364', '365', '366', '367'], 2],
  ['Какая самая маленькая простая цифра-число?', ['0', '1', '2', '3'], 2],
  ['Какой язык программирования назван в честь змеи?', ['Java', 'Python', 'Ruby', 'Swift'], 1],
  ['Кто изобрёл телефон (по общепринятой версии)?', ['Эдисон', 'Белл', 'Тесла', 'Маркони'], 1],
  ['Сколько клавиш на стандартном пианино?', ['66', '76', '88', '98'], 2],
  ['Какая страна самая большая по площади?', ['Китай', 'Канада', 'США', 'Россия'], 3],
  ['Какая гора самая высокая в мире?', ['К2', 'Эверест', 'Монблан', 'Килиманджаро'], 1],
  ['Что измеряют в вольтах?', ['Силу тока', 'Напряжение', 'Мощность', 'Сопротивление'], 1],
  ['Сколько ног у паука?', ['6', '8', '10', '12'], 1],
  ['Столица Казахстана?', ['Алматы', 'Астана', 'Шымкент', 'Караганда'], 1],
  ['Какой город называют «Вечным городом»?', ['Афины', 'Рим', 'Стамбул', 'Каир'], 1],
  ['Сколько минут в футбольном матче (основное время)?', ['60', '80', '90', '100'], 2],
  ['Какое число пи примерно равно?', ['2,14', '3,14', '4,13', '3,41'], 1],
  ['Самая маленькая птица в мире?', ['Воробей', 'Колибри', 'Синица', 'Канарейка'], 1],
  ['Какой орган качает кровь?', ['Печень', 'Лёгкие', 'Сердце', 'Почки'], 2],
  ['Какой напиток делают из зёрен кофейного дерева?', ['Чай', 'Какао', 'Кофе', 'Сок'], 2],
  ['Сколько градусов в прямом угле?', ['45', '90', '180', '360'], 1],
  ['Какая планета ближе всех к Солнцу?', ['Венера', 'Меркурий', 'Земля', 'Марс'], 1],
  ['Что ищет пчела на цветке?', ['Воду', 'Нектар', 'Листья', 'Корни'], 1],
  ['Сколько месяцев в году имеют 28 дней (минимум)?', ['1', '2', '6', '12'], 3],

  ['Сколько дней в неделе?', ['5', '6', '7', '8'], 2],
  ['Какого цвета небо ясным днём?', ['Зелёное', 'Голубое', 'Красное', 'Чёрное'], 1],
  ['Сколько пальцев на одной руке?', ['4', '5', '6', '10'], 1],
  ['Какое животное мяукает?', ['Собака', 'Корова', 'Кошка', 'Лошадь'], 2],
  ['Какой месяц идёт после января?', ['Декабрь', 'Февраль', 'Март', 'Май'], 1],
  ['Сколько колёс у обычного велосипеда?', ['1', '2', '3', '4'], 1],
  ['Кто живёт в океане?', ['Кит', 'Волк', 'Медведь', 'Заяц'], 0],
  ['Сколько будет 7 + 8?', ['14', '15', '16', '17'], 1],
  ['Сколько будет 9 × 9?', ['72', '81', '90', '99'], 1],
  ['Сколько часов в сутках?', ['12', '18', '24', '48'], 2],
  ['Что растёт на яблоне?', ['Груша', 'Яблоко', 'Банан', 'Слива'], 1],
  ['Столица России?', ['Санкт-Петербург', 'Москва', 'Казань', 'Сочи'], 1],
  ['Столица Узбекистана?', ['Самарканд', 'Бухара', 'Ташкент', 'Андижан'], 2],
  ['Столица Германии?', ['Мюнхен', 'Гамбург', 'Берлин', 'Бонн'], 2],
  ['Столица Италии?', ['Милан', 'Рим', 'Неаполь', 'Венеция'], 1],
  ['Столица Китая?', ['Шанхай', 'Пекин', 'Гонконг', 'Гуанчжоу'], 1],
  ['Столица Великобритании?', ['Лондон', 'Манчестер', 'Ливерпуль', 'Эдинбург'], 0],
  ['Столица Испании?', ['Барселона', 'Мадрид', 'Севилья', 'Валенсия'], 1],
  ['Столица США?', ['Нью-Йорк', 'Лос-Анджелес', 'Вашингтон', 'Чикаго'], 2],
  ['Столица Турции?', ['Стамбул', 'Анкара', 'Измир', 'Анталья'], 1],
  ['Какая планета третья от Солнца?', ['Марс', 'Венера', 'Земля', 'Юпитер'], 2],
  ['Сколько ног у собаки?', ['2', '4', '6', '8'], 1],
  ['Какая птица не умеет летать?', ['Орёл', 'Страус', 'Голубь', 'Сокол'], 1],
  ['Кого называют «королём зверей»?', ['Тигра', 'Льва', 'Медведя', 'Волка'], 1],
  ['Сколько нулей в числе 1000?', ['2', '3', '4', '5'], 1],
  ['Какой цвет получится, если смешать синий и жёлтый?', ['Фиолетовый', 'Зелёный', 'Оранжевый', 'Серый'], 1],
  ['Сколько сторон у треугольника?', ['2', '3', '4', '5'], 1],
  ['Сколько минут в часе?', ['30', '50', '60', '100'], 2],
  ['Самое большое млекопитающее?', ['Слон', 'Синий кит', 'Жираф', 'Бегемот'], 1],
  ['Как называется наша галактика?', ['Андромеда', 'Млечный Путь', 'Треугольник', 'Сомбреро'], 1],
  ['Какой металл притягивается магнитом?', ['Золото', 'Железо', 'Алюминий', 'Медь'], 1],
  ['Самая высокая вершина Кыргызстана?', ['Пик Ленина', 'Пик Победы', 'Хан-Тенгри', 'Манас'], 1],
  ['Какая река протекает через Лондон?', ['Сена', 'Темза', 'Рейн', 'Дунай'], 1],
  ['В каком городе находится Эйфелева башня?', ['Рим', 'Лондон', 'Париж', 'Берлин'], 2],
  ['Сколько букв в русском алфавите?', ['31', '32', '33', '34'], 2],
  ['Какой материк самый большой?', ['Африка', 'Евразия', 'Америка', 'Антарктида'], 1],
  ['Кто написал «Преступление и наказание»?', ['Толстой', 'Достоевский', 'Гоголь', 'Бунин'], 1],
  ['Кто написал «Мастер и Маргарита»?', ['Булгаков', 'Набоков', 'Горький', 'Платонов'], 0],
  ['Кто нарисовал «Мону Лизу»?', ['Микеланджело', 'Леонардо да Винчи', 'Рафаэль', 'Ван Гог'], 1],
  ['Кто автор картины «Звёздная ночь»?', ['Моне', 'Ван Гог', 'Пикассо', 'Дали'], 1],
  ['Кто создал теорию относительности?', ['Ньютон', 'Эйнштейн', 'Бор', 'Тесла'], 1],
  ['Как называется самая глубокая впадина Мирового океана?', ['Марианская', 'Зондская', 'Пуэрто-Рико', 'Филиппинская'], 0],
  ['Самая большая жаркая пустыня мира?', ['Гоби', 'Сахара', 'Калахари', 'Атакама'], 1],
  ['Самая высокая гора Африки?', ['Кения', 'Килиманджаро', 'Эльбрус', 'Атлас'], 1],
  ['Самая высокая гора Европы (Кавказ — Европа)?', ['Монблан', 'Эльбрус', 'Маттерхорн', 'Олимп'], 1],
  ['Столица Канады?', ['Торонто', 'Оттава', 'Монреаль', 'Ванкувер'], 1],
  ['Столица Бразилии?', ['Рио-де-Жанейро', 'Сан-Паулу', 'Бразилиа', 'Сальвадор'], 2],
  ['Столица Египта?', ['Александрия', 'Каир', 'Луксор', 'Гиза'], 1],
  ['Столица Индии?', ['Мумбаи', 'Нью-Дели', 'Калькутта', 'Бангалор'], 1],
  ['Столица Южной Кореи?', ['Пусан', 'Сеул', 'Инчхон', 'Тэгу'], 1],
  ['Столица Швейцарии?', ['Цюрих', 'Женева', 'Берн', 'Базель'], 2],
  ['Столица Норвегии?', ['Берген', 'Осло', 'Тромсё', 'Ставангер'], 1],
  ['Столица Таджикистана?', ['Худжанд', 'Душанбе', 'Курган-Тюбе', 'Куляб'], 1],
  ['Столица Туркменистана?', ['Ашхабад', 'Мары', 'Дашогуз', 'Туркменабад'], 0],
  ['Столица Азербайджана?', ['Гянджа', 'Баку', 'Сумгаит', 'Ленкорань'], 1],
  ['Столица Грузии?', ['Батуми', 'Кутаиси', 'Тбилиси', 'Рустави'], 2],
  ['Столица Армении?', ['Гюмри', 'Ереван', 'Ванадзор', 'Эчмиадзин'], 1],
  ['Столица Монголии?', ['Улан-Батор', 'Эрдэнэт', 'Дархан', 'Чойбалсан'], 0],
  ['Столица Австрии?', ['Зальцбург', 'Вена', 'Грац', 'Инсбрук'], 1],
  ['Столица Польши?', ['Краков', 'Варшава', 'Гданьск', 'Познань'], 1],
  ['Столица Греции?', ['Салоники', 'Афины', 'Патры', 'Ираклион'], 1],
  ['Какова химическая формула воды?', ['CO2', 'H2O', 'O2', 'NaCl'], 1],
  ['Химический символ натрия?', ['Na', 'N', 'Ne', 'No'], 0],
  ['Химический символ железа?', ['Ir', 'Fe', 'F', 'Fi'], 1],
  ['Химический символ серебра?', ['Ag', 'Au', 'Si', 'Sr'], 0],
  ['Самый лёгкий химический элемент?', ['Гелий', 'Водород', 'Азот', 'Кислород'], 1],
  ['Сколько хромосом у человека?', ['23', '44', '46', '48'], 2],
  ['Самое твёрдое природное вещество?', ['Золото', 'Алмаз', 'Кварц', 'Сталь'], 1],
  ['Скорость света в вакууме примерно?', ['300 км/с', '3 000 км/с', '300 000 км/с', '3 000 000 км/с'], 2],
  ['В каком году началась Первая мировая война?', ['1904', '1914', '1918', '1939'], 1],
  ['В каком году закончилась Вторая мировая война?', ['1943', '1945', '1947', '1950'], 1],
  ['В каком году распался СССР?', ['1985', '1989', '1991', '1993'], 2],
  ['Кто был первым президентом США?', ['Линкольн', 'Вашингтон', 'Джефферсон', 'Адамс'], 1],
  ['Кто открыл Америку для европейцев в 1492 году?', ['Магеллан', 'Колумб', 'Васко да Гама', 'Кук'], 1],
  ['Сколько игроков одной команды на площадке в баскетболе?', ['4', '5', '6', '7'], 1],
  ['В каком виде спорта используют волан?', ['Теннис', 'Бадминтон', 'Сквош', 'Настольный теннис'], 1],
  ['Сколько колец на олимпийском флаге?', ['4', '5', '6', '7'], 1],
  ['Где прошла первая современная Олимпиада (1896)?', ['Париж', 'Афины', 'Лондон', 'Рим'], 1],
  ['В какой стране зародилось дзюдо?', ['Китай', 'Япония', 'Корея', 'Таиланд'], 1],
  ['Кто выиграл чемпионат мира по футболу 2018?', ['Бразилия', 'Франция', 'Германия', 'Аргентина'], 1],
  ['Кто выиграл чемпионат мира по футболу 2022?', ['Франция', 'Аргентина', 'Хорватия', 'Марокко'], 1],
  ['Какой язык программирования создал Гвидо ван Россум?', ['Java', 'Python', 'C++', 'PHP'], 1],
  ['Что означает аббревиатура HTML?', ['HyperText Markup Language', 'Home Tool Markup Language', 'Hyper Tool Multi Language', 'High Text Machine Language'], 0],
  ['Кто основал Microsoft?', ['Стив Джобс', 'Билл Гейтс', 'Илон Маск', 'Марк Цукерберг'], 1],
  ['Кто основал Facebook (Meta)?', ['Билл Гейтс', 'Марк Цукерберг', 'Джек Дорси', 'Ларри Пейдж'], 1],
  ['Кто основатель Telegram?', ['Павел Дуров', 'Илон Маск', 'Сергей Брин', 'Ян Кум'], 0],
  ['Какая компания выпускает iPhone?', ['Samsung', 'Apple', 'Xiaomi', 'Sony'], 1],
  ['Сколько бит в байте?', ['4', '8', '16', '32'], 1],
  ['Какая страна самая населённая (по данным ООН с 2023 года)?', ['Китай', 'Индия', 'США', 'Индонезия'], 1],
  ['Самое глубокое озеро мира?', ['Байкал', 'Танганьика', 'Иссык-Куль', 'Ладожское'], 0],
  ['Какая страна по форме похожа на сапог?', ['Испания', 'Италия', 'Греция', 'Португалия'], 1],
  ['У берегов какого материка находится Мадагаскар?', ['Азии', 'Африки', 'Австралии', 'Южной Америки'], 1],
  ['Самое солёное из этих водоёмов?', ['Чёрное море', 'Мёртвое море', 'Балтийское море', 'Азовское море'], 1],
  ['Сколько сердец у осьминога?', ['1', '2', '3', '4'], 2],
  ['Самый большой орган человека?', ['Печень', 'Кожа', 'Лёгкие', 'Мозг'], 1],
  ['Сколько костей у взрослого человека?', ['106', '156', '206', '256'], 2],
  ['Какой витамин вырабатывается в коже под солнцем?', ['A', 'C', 'D', 'B12'], 2],
  ['Кто написал «Лунную сонату»?', ['Моцарт', 'Бетховен', 'Бах', 'Шопен'], 1],
  ['Автор балета «Лебединое озеро»?', ['Чайковский', 'Прокофьев', 'Рахманинов', 'Стравинский'], 0],
  ['Автор сказки «Золотой ключик, или Приключения Буратино»?', ['Корней Чуковский', 'Алексей Толстой', 'Николай Носов', 'Эдуард Успенский'], 1],
  ['Сколько струн у классической гитары?', ['4', '5', '6', '7'], 2],
  ['Самый большой остров мира?', ['Гренландия', 'Мадагаскар', 'Борнео', 'Новая Гвинея'], 0],
  ['Какой материк не имеет постоянного населения?', ['Австралия', 'Антарктида', 'Африка', 'Европа'], 1],
  ['Как называется валюта Японии?', ['Юань', 'Иена', 'Вона', 'Бат'], 1],
  ['Как называется валюта Великобритании?', ['Евро', 'Фунт стерлингов', 'Доллар', 'Крона'], 1],
  ['Как называется валюта Кыргызстана?', ['Тенге', 'Сом', 'Сум', 'Рубль'], 1],
  ['Как называется валюта Казахстана?', ['Сом', 'Тенге', 'Манат', 'Драм'], 1],
  ['Как называется валюта Турции?', ['Лира', 'Динар', 'Дирхам', 'Риал'], 0],
  ['Какой цвет получится при смешении красного и синего?', ['Зелёный', 'Фиолетовый', 'Оранжевый', 'Коричневый'], 1],
  ['Сколько примерно идёт свет от Солнца до Земли?', ['8 секунд', '8 минут', '8 часов', '8 суток'], 1],
  ['У какой планеты самые заметные кольца?', ['Юпитер', 'Сатурн', 'Марс', 'Венера'], 1],
  ['Самая горячая планета Солнечной системы?', ['Меркурий', 'Венера', 'Марс', 'Юпитер'], 1],
  ['Как называется естественный спутник Земли?', ['Фобос', 'Луна', 'Титан', 'Европа'], 1],
  ['Какой газ преобладает в атмосфере Земли?', ['Кислород', 'Азот', 'Углекислый газ', 'Аргон'], 1],
  ['Сколько зубов у взрослого человека (с зубами мудрости)?', ['28', '30', '32', '36'], 2],
  ['Какой город называют Северной столицей России?', ['Москва', 'Санкт-Петербург', 'Новгород', 'Архангельск'], 1],
  ['Сколько будет 15 × 15?', ['215', '225', '235', '245'], 1],
  ['Чему равен квадратный корень из 144?', ['10', '11', '12', '14'], 2],
  ['Сколько будет 2 в 10-й степени?', ['512', '1000', '1024', '2048'], 2],
  ['Чему равна сумма углов треугольника?', ['90°', '180°', '270°', '360°'], 1],
  ['Какое из чисел простое?', ['9', '15', '17', '21'], 2],
  ['Какой город называют «Большим яблоком»?', ['Лос-Анджелес', 'Нью-Йорк', 'Чикаго', 'Бостон'], 1],
  ['Кто написал «Гарри Поттера»?', ['Толкин', 'Роулинг', 'Льюис', 'Мартин'], 1],
  ['Кто написал «Властелина колец»?', ['Роулинг', 'Толкин', 'Мартин', 'Дик'], 1],
  ['Кто снял фильм «Титаник» (1997)?', ['Спилберг', 'Кэмерон', 'Нолан', 'Скотт'], 1],
  ['Кто снял фильм «Начало» (Inception)?', ['Нолан', 'Тарантино', 'Скорсезе', 'Финчер'], 0],
  ['Как зовут главного героя «Матрицы»?', ['Нео', 'Морфеус', 'Тринити', 'Смит'], 0],
  ['Какой мультфильм про львёнка Симбу?', ['Ледниковый период', 'Король Лев', 'Тарзан', 'Мадагаскар'], 1],
  ['Какая птица считается символом мира?', ['Ворона', 'Голубь', 'Сова', 'Орёл'], 1],
  ['Какой океан самый маленький?', ['Индийский', 'Атлантический', 'Северный Ледовитый', 'Тихий'], 2],
  ['В каком году вышел первый iPhone?', ['2005', '2007', '2009', '2011'], 1],
  ['В каком году появился Telegram?', ['2010', '2013', '2016', '2018'], 1],
  ['В каком году был создан первый блок Bitcoin?', ['2007', '2009', '2011', '2013'], 1],
  ['Под каким псевдонимом известен создатель Bitcoin?', ['Сатоши Накамото', 'Виталик Бутерин', 'Чарли Ли', 'Нил Страусс'], 0],
  ['Сколько секунд в сутках?', ['3 600', '43 200', '86 400', '864 000'], 2],
  ['Сколько минут длится футбольный тайм?', ['30', '40', '45', '50'], 2],
];
QUIZ.forEach((q, i) => { const sh = (i * 7 + 3) % 4, o = q[1].slice(), c = q[1][q[2]]; const rot = o.map((_, k) => o[(k - sh + 4) % 4]); q[1] = rot; q[2] = rot.indexOf(c); });
const quizScores = (d, upto) => {
  const sc = {}; d.p.forEach(x => sc[x.id] = 0);
  d.qs.forEach((qi, k) => { if (k >= upto) return; const a = d.ans[k] || {}; for (const id in a) if (a[id][0] === QUIZ[qi][2]) sc[id] += 100 + Math.max(0, Math.floor((QT - a[id][1]) / 150)); });
  return sc;
};
function rmStart(r, d, t) {
  d.last = t;
  if (r.game === 'ttt') { d.b = '.........'; d.turn = rint(2); }
  if (r.game === 'rps') { d.sc = [0, 0]; d.ch = [null, null]; d.h = []; }
  if (r.game === 'dice') { d.sc = [0, 0]; d.ch = [null, null]; d.h = []; }
  if (r.game === 'gold') { for (let i = d.p.length - 1; i > 0; i--) { const j = rint(i + 1);[d.p[i], d.p[j]] = [d.p[j], d.p[i]]; } d.gold = rint(25); d.turn = 0; d.op = []; d.skip = 0; }
  if (r.game === 'tw') { d.rows = [0, 0]; d.ch = [null, null]; d.h = []; }
  if (r.game === 'quiz') { const ix = QUIZ.map((_, i) => i); for (let i = ix.length - 1; i > 0; i--) { const j = rint(i + 1);[ix[i], ix[j]] = [ix[j], ix[i]]; } d.qs = ix.slice(0, QN); d.t0 = t + 3500; d.ans = {}; }
  if (r.game === 'safe') { for (let i = d.p.length - 1; i > 0; i--) { const j = rint(i + 1);[d.p[i], d.p[j]] = [d.p[j], d.p[i]]; } d.secret = 1 + rint(100); d.lo = 0; d.hi = 101; d.turn = 0; d.g = []; d.skip = 0; }
}
// таймауты и завершение по времени; true если состояние изменилось
function rmTick(r, d, t) {
  if (r.st === 'wait') { if (t - r.ts > 3600000) { d.res = { w: [], why: 'Комната закрыта (никто не пришёл)' }; return true; } return false; }
  if (r.st !== 'play' || d.res) return false;
  if (t - r.ts > 7200000) { d.res = { w: [], why: 'Время вышло' }; return true; }
  const g = r.game, ids = d.p.map(x => x.id);
  if (g === 'ttt' && t - d.last > 60000) { d.res = { w: [ids[1 - d.turn]], why: 'Время хода вышло' }; return true; }
  if ((g === 'rps' || g === 'tw' || g === 'dice') && t - d.last > 45000) {
    const c = d.ch; const w = c[0] != null && c[1] == null ? [ids[0]] : c[1] != null && c[0] == null ? [ids[1]] : [];
    d.res = { w, why: w.length ? 'Соперник не ответил' : 'Никто не ответил' }; return true;
  }
  if (g === 'quiz' && t >= d.t0 + QN * (QT + QS)) {
    const sc = quizScores(d, QN), mx = Math.max(...Object.values(sc));
    d.res = { w: mx > 0 ? ids.filter(i => sc[i] === mx) : [], why: 'Викторина окончена' }; return true;
  }
  if (g === 'gold' && t - d.last > 30000) {
    while (t - d.last > 30000 && !d.res) { d.skip++; d.op.push({ u: ids[d.turn], i: -1 }); d.turn = (d.turn + 1) % ids.length; d.last += 30000; if (d.skip >= ids.length * 2) d.res = { w: [], why: 'Никто не играет' }; }
    return true;
  }
  if (g === 'safe' && t - d.last > 30000) {
    while (t - d.last > 30000 && !d.res) { d.skip++; d.g.push({ u: ids[d.turn], n: 0 }); d.turn = (d.turn + 1) % ids.length; d.last += 30000; if (d.skip >= ids.length * 2) d.res = { w: [], why: 'Никто не играет' }; }
    return true;
  }
  return false;
}
function rmView(r, uid, t) {
  const d = r.d, me = d.p.findIndex(x => x.id === uid), g = r.game;
  const v = { id: r.id, game: g, gname: RMS[g].n, stake: r.stake, st: r.st, host: r.host, p: d.p, me, now: t, res: d.res || null, next: d.next || null, last: d.last || 0, min: RMS[g].min, max: RMS[g].max };
  if (d.last && g === 'ttt') { v.b = d.b; v.turn = d.turn; }
  if (d.last && (g === 'rps' || g === 'dice')) { v.sc = d.sc; v.h = d.h; v.chosen = d.ch.map(c => c != null); v.mine = me >= 0 ? d.ch[me] : null; }
  if (d.last && g === 'tw') { v.rows = d.rows; v.h = d.h; v.chosen = d.ch.map(c => c != null); v.mine = me >= 0 ? d.ch[me] : null; }
  if (d.last && g === 'gold') { v.turn = d.turn; v.op = d.op.map(o => ({ u: o.u, i: o.i, h: o.h })); if (d.res) v.gold = d.gold; }
  if (d.last && g === 'safe') { v.lo = d.lo; v.hi = d.hi; v.turn = d.turn; v.g = d.g; if (d.res) v.secret = d.secret; }
  if (g === 'quiz' && d.t0) {
    const qi = t < d.t0 ? -1 : Math.min(QN, Math.floor((t - d.t0) / (QT + QS)));
    v.t0 = d.t0; v.qn = QN; v.qi = qi;
    if (qi >= 0 && qi < QN) {
      const q = QUIZ[d.qs[qi]], el = (t - d.t0) - qi * (QT + QS), show = el >= QT, a = d.ans[qi] || {};
      v.q = { i: qi, t: q[0], o: q[1], end: d.t0 + qi * (QT + QS) + QT, nxt: d.t0 + (qi + 1) * (QT + QS), show, mine: a[uid] ? a[uid][0] : -1, got: Object.keys(a).length };
      if (show) { v.q.c = q[2]; v.q.picks = {}; for (const id in a) v.q.picks[id] = a[id][0]; }
      v.sc = quizScores(d, show ? qi + 1 : qi);
    } else v.sc = quizScores(d, QN);
  }
  return v;
}
async function rmPay(env, r, d) {
  if (!r.stake || !d.res) return;
  const ids = d.p.map(x => x.id), W = d.res.w, tn = now();
  for (const id of ids) { try { await env.DB.prepare('UPDATE n_users SET turn=turn+? WHERE id=?').bind(r.stake, id).run(); const share0 = W.length ? Math.floor(r.stake * ids.length * 0.95 / W.length) : r.stake; await recordGame(env, id, RMS[r.game].n, (W.includes(id) || !W.length ? share0 : 0) - r.stake, tn); } catch (e) { } }
  if (!W.length) { for (const id of ids) await addCoins(env, id, r.stake, false); return; }
  const share = Math.floor(r.stake * ids.length * 0.95 / W.length);
  for (const w of W) await env.DB.prepare('UPDATE n_users SET coins=coins+?, earned=earned+?, wins=wins+1 WHERE id=?').bind(share, Math.max(0, share - r.stake), w).run();
  for (const id of ids) if (!W.includes(id)) { const x = await env.DB.prepare('SELECT ref_by FROM n_users WHERE id=?').bind(id).first(); await refCut(env, { id, ref_by: x && x.ref_by }, r.stake); }
}
async function roomsApi(env, u, A, body, t, origin) {
  const load = async id => { const r = await env.DB.prepare('SELECT * FROM n_rooms WHERE id=?').bind(String(id || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)).first(); if (r) r.d = parseJ(r.d, {}); return r; };
  // сохранить с проверкой версии; при завершении выплатить
  const commit = async (r, st) => {
    if (r.d.res) st = 'done';
    const x = await env.DB.prepare('UPDATE n_rooms SET st=?, d=?, ver=ver+1, ts=? WHERE id=? AND ver=?').bind(st, JSON.stringify(r.d), t, r.id, r.ver).run();
    if (!(x.meta && x.meta.changes)) return false;
    r.ver++; r.st = st; r.ts = t;
    if (st === 'done') { await env.DB.prepare('DELETE FROM n_rp WHERE room=?').bind(r.id).run(); await rmPay(env, r, r.d); }
    return true;
  };
  const out = async r => { const x = await env.DB.prepare('SELECT coins FROM n_users WHERE id=?').bind(u.id).first(); if (x) u.coins = x.coins; return J({ u: pubUser(u), room: rmView(r, u.id, t) }); };
  const BUSY = () => J({ err: 'Попробуй ещё раз' });
  // подтянуть таймауты
  const fresh = async id => { const r = await load(id); if (!r) return null; if (rmTick(r, r.d, t)) await commit(r, r.st); const r2 = await load(id); return r2; };

  if (A === 'rm_new') {
    const g = String(body.game || ''), stake = Math.floor(num(body.stake));
    if (!RMS[g]) return J({ err: 'bad' }, 400);
    if (stake !== 0 && (stake < 10 || stake > 100000)) return J({ err: 'Ставка: 0 или 10 – 100 000' });
    const busy = await env.DB.prepare("SELECT COUNT(*) c FROM n_rp p JOIN n_rooms r ON r.id=p.room WHERE p.uid=? AND r.st!='done'").bind(u.id).first();
    if (busy && busy.c >= 5) return J({ err: 'У тебя уже 5 открытых комнат — заверши или выйди из них' });
    if (stake && !(await spend(env, u.id, stake))) return J({ err: 'Не хватает монет' });
    let id = '';
    for (let k = 0; k < 6; k++) { const A2 = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; id = ''; for (let i = 0; i < 5; i++) id += A2[rint(A2.length)]; if (!(await env.DB.prepare('SELECT id FROM n_rooms WHERE id=?').bind(id).first())) break; }
    const d = { p: [{ id: u.id, name: u.name }] };
    await env.DB.batch([env.DB.prepare('INSERT INTO n_rooms(id,game,host,stake,st,d,ver,ts) VALUES(?,?,?,?,?,?,0,?)').bind(id, g, u.id, stake, 'wait', JSON.stringify(d), t), env.DB.prepare('INSERT OR IGNORE INTO n_rp(room,uid) VALUES(?,?)').bind(id, u.id)]);
    return out(await load(id));
  }
  if (A === 'rm_my') {
    const rs = (await env.DB.prepare("SELECT r.id FROM n_rp p JOIN n_rooms r ON r.id=p.room WHERE p.uid=? AND r.st!='done' ORDER BY r.ts DESC LIMIT 8").bind(u.id).all()).results || [];
    const list = [];
    for (const x of rs) { const r = await fresh(x.id); if (r && r.st !== 'done') list.push({ id: r.id, game: r.game, gname: RMS[r.game].n, stake: r.stake, st: r.st, n: r.d.p.length }); }
    return J({ u: pubUser(u), rooms: list });
  }
  const r0 = await fresh(body.id);
  if (!r0) return J({ err: 'Комната не найдена' });
  let r = r0; const d = r.d, G = RMS[r.game];
  const idx = d.p.findIndex(x => x.id === u.id);
  if (A === 'rm_get') return out(r);

  if (A === 'rm_join') {
    if (idx >= 0) return out(r);
    if (r.st !== 'wait') return J({ err: r.st === 'done' ? 'Игра уже закончилась' : 'Игра уже началась' });
    if (d.p.length >= G.max) return J({ err: 'Комната заполнена' });
    if (r.stake && !(await spend(env, u.id, r.stake))) return J({ err: 'Не хватает монет (ставка ' + r.stake + ')' });
    d.p.push({ id: u.id, name: u.name });
    let st = 'wait'; if (G.auto && d.p.length >= G.min) { st = 'play'; rmStart(r, d, t); }
    if (!(await commit(r, st))) { if (r.stake) await addCoins(env, u.id, r.stake, false); return BUSY(); }
    await env.DB.prepare('INSERT OR IGNORE INTO n_rp(room,uid) VALUES(?,?)').bind(r.id, u.id).run();
    if (origin && r.host !== u.id) await tg(env, 'sendMessage', { chat_id: r.host, text: `👋 ${u.name} зашёл в твою комнату «${G.n}»`, reply_markup: appBtn(origin + '/?r=' + r.id, '▶️ Открыть комнату') });
    return out(await load(r.id));
  }
  if (idx < 0) return J({ err: 'Ты не в этой комнате' });

  if (A === 'rm_rematch') {
    if (r.st !== 'done') return J({ err: 'Игра ещё идёт' });
    if (d.next) return await roomsApi(env, u, 'rm_join', { id: d.next }, t, origin);
    const nr = await roomsApi(env, u, 'rm_new', { game: r.game, stake: r.stake }, t, origin), nj = await nr.clone().json();
    if (nj.err || !nj.room) return nr;
    const up = await env.DB.prepare("UPDATE n_rooms SET d=json_set(d,'$.next',?) WHERE id=? AND json_extract(d,'$.next') IS NULL").bind(nj.room.id, r.id).run();
    if (!(up.meta && up.meta.changes)) {
      await roomsApi(env, u, 'rm_leave', { id: nj.room.id }, t, origin);
      const r2 = await load(r.id); return await roomsApi(env, u, 'rm_join', { id: r2.d.next }, t, origin);
    }
    for (const p of d.p) if (p.id !== u.id) await tg(env, 'sendMessage', { chat_id: p.id, text: `🔁 ${u.name} предлагает реванш: «${G.n}»${r.stake ? ' на ' + r.stake + ' монет' : ''}`, reply_markup: appBtn(origin + '/?r=' + nj.room.id, '▶️ Реванш') });
    return nr;
  }
  if (A === 'rm_start') {
    if (r.host !== u.id) return J({ err: 'Начинает хозяин комнаты' });
    if (r.st !== 'wait' || G.auto) return out(r);
    if (d.p.length < G.min) return J({ err: 'Нужно минимум ' + G.min + ' игрока' });
    rmStart(r, d, t);
    if (!(await commit(r, 'play'))) return BUSY();
    return out(await load(r.id));
  }
  if (A === 'rm_leave') {
    if (r.st === 'wait') {
      d.p.splice(idx, 1);
      if (r.stake) await addCoins(env, u.id, r.stake, false);
      await env.DB.prepare('DELETE FROM n_rp WHERE room=? AND uid=?').bind(r.id, u.id).run();
      if (!d.p.length) { await env.DB.prepare('DELETE FROM n_rooms WHERE id=?').bind(r.id).run(); return J({ u: pubUser(u), gone: true }); }
      if (r.host === u.id) { r.host = d.p[0].id; await env.DB.prepare('UPDATE n_rooms SET host=? WHERE id=?').bind(r.host, r.id).run(); }
      if (!(await commit(r, 'wait'))) return BUSY();
      return J({ u: pubUser(u), gone: true });
    }
    if (r.st === 'play' && d.p.length === 2) { d.res = { w: [d.p[1 - idx].id], why: d.p[idx].name + ' сдался' }; if (!(await commit(r, 'play'))) return BUSY(); }
    return out(await load(r.id));
  }
  if (A !== 'rm_act') return J({ err: 'bad' }, 400);
  if (r.st !== 'play' || d.res) return out(r);
  const g = r.game, ids = d.p.map(x => x.id);

  if (g === 'ttt') {
    const i = Math.floor(num(body.i, -1));
    if (d.turn !== idx) return J({ err: 'Сейчас не твой ход' });
    if (i < 0 || i > 8 || d.b[i] !== '.') return J({ err: 'Клетка занята' });
    const ch = idx === 0 ? 'X' : 'O'; d.b = d.b.slice(0, i) + ch + d.b.slice(i + 1);
    if (RM_WIN.some(l => l.every(k => d.b[k] === ch))) d.res = { w: [u.id], why: 'Три в ряд', line: RM_WIN.find(l => l.every(k => d.b[k] === ch)) };
    else if (!d.b.includes('.')) d.res = { w: [], why: 'Ничья' };
    d.turn = 1 - d.turn; d.last = t;
  } else if (g === 'rps') {
    const c = String(body.c || ''); if (!['r', 'p', 's'].includes(c)) return J({ err: 'bad' }, 400);
    if (d.ch[idx] != null) return J({ err: 'Ты уже выбрал' });
    d.ch[idx] = c; d.last = t;
    if (d.ch[0] != null && d.ch[1] != null) {
      const [a, b] = d.ch, beat = { r: 's', s: 'p', p: 'r' };
      const w = a === b ? -1 : beat[a] === b ? 0 : 1;
      d.h.push([a, b]); if (w >= 0) d.sc[w]++; d.ch = [null, null];
      if (d.sc[0] >= 2 || d.sc[1] >= 2) d.res = { w: [ids[d.sc[0] >= 2 ? 0 : 1]], why: 'Счёт ' + d.sc[0] + ':' + d.sc[1] };
      else if (d.h.length >= 12) d.res = { w: [], why: 'Слишком много ничьих' };
    }
  } else if (g === 'tw') {
    const i = Math.floor(num(body.i, -1)); if (i < 0 || i > 2) return J({ err: 'bad' }, 400);
    if (d.ch[idx] != null) return J({ err: 'Ты уже выбрал' });
    d.ch[idx] = i; d.last = t;
    if (d.ch[0] != null && d.ch[1] != null) {
      const m = [rint(3), rint(3)], hit = [d.ch[0] === m[0], d.ch[1] === m[1]];
      d.h.push({ p: d.ch.slice(), m, hit, row: d.rows.slice() }); d.ch = [null, null];
      if (hit[0] && hit[1]) { /* оба на мине — ряд заново */ }
      else if (hit[0] || hit[1]) { const l = hit[0] ? 0 : 1; d.res = { w: [ids[1 - l]], why: d.p[l].name + ' попал на мину' }; }
      else { d.rows[0]++; d.rows[1]++; if (d.rows[0] >= 15) d.res = { w: [], why: 'Обе башни дошли до верха' }; }
    }
  } else if (g === 'dice') {
    if (d.ch[idx] != null) return J({ err: 'Ты уже бросил' });
    d.ch[idx] = [1 + rint(6), 1 + rint(6)]; d.last = t;
    if (d.ch[0] != null && d.ch[1] != null) {
      const s0 = d.ch[0][0] + d.ch[0][1], s1 = d.ch[1][0] + d.ch[1][1];
      d.h.push([d.ch[0], d.ch[1]]); if (s0 !== s1) d.sc[s0 > s1 ? 0 : 1]++; d.ch = [null, null];
      if (d.sc[0] >= 2 || d.sc[1] >= 2) d.res = { w: [ids[d.sc[0] >= 2 ? 0 : 1]], why: 'Счёт ' + d.sc[0] + ':' + d.sc[1] };
      else if (d.h.length >= 12) d.res = { w: [], why: 'Слишком много ничьих' };
    }
  } else if (g === 'gold') {
    const i = Math.floor(num(body.i, -1));
    if (d.turn !== idx) return J({ err: 'Сейчас не твой ход' });
    if (i < 0 || i > 24 || d.op.some(o => o.i === i)) return J({ err: 'Клетка уже открыта' });
    d.skip = 0; d.last = t;
    if (i === d.gold) { d.op.push({ u: u.id, i, h: 'gold' }); d.res = { w: [u.id], why: 'Нашёл золото! 🏆' }; }
    else {
      const dist = Math.abs(Math.floor(i / 5) - Math.floor(d.gold / 5)) + Math.abs(i % 5 - d.gold % 5);
      d.op.push({ u: u.id, i, h: dist <= 1 ? 3 : dist <= 2 ? 2 : dist <= 4 ? 1 : 0 }); d.turn = (d.turn + 1) % ids.length;
    }
  } else if (g === 'quiz') {
    const qi = t < d.t0 ? -1 : Math.floor((t - d.t0) / (QT + QS)), c = Math.floor(num(body.c, -1));
    if (qi < 0 || qi >= QN) return J({ err: 'Вопрос ещё не начался' });
    const el = (t - d.t0) - qi * (QT + QS); if (el >= QT) return J({ err: 'Время вышло' });
    if (c < 0 || c > 3) return J({ err: 'bad' }, 400);
    d.ans[qi] = d.ans[qi] || {}; if (d.ans[qi][u.id]) return out(r);
    d.ans[qi][u.id] = [c, el];
  } else if (g === 'safe') {
    const n = Math.floor(num(body.n, -1));
    if (d.turn !== idx) return J({ err: 'Сейчас не твой ход' });
    if (n < 1 || n > 100) return J({ err: 'Число от 1 до 100' });
    d.skip = 0; d.last = t;
    if (n === d.secret) { d.g.push({ u: u.id, n, h: '=' }); d.res = { w: [u.id], why: 'Сейф открыт! Код ' + d.secret }; }
    else {
      const h = n < d.secret ? '>' : '<'; if (h === '>') d.lo = Math.max(d.lo, n); else d.hi = Math.min(d.hi, n);
      d.g.push({ u: u.id, n, h }); d.turn = (d.turn + 1) % ids.length;
      if (d.g.length >= 40) d.res = { w: [], why: 'Сейф так и не открыли' };
    }
  }
  if (!(await commit(r, 'play'))) return BUSY();
  return out(await load(r.id));
}

// ---- колесо удачи, слоты, утка, задания ----
const WHEEL = [[100, 30], [200, 25], [300, 18], [500, 12], [1000, 8], [2500, 4], [5000, 2], [15000, .8], [50000, .2]];
const SLOT_SYM = ['🍒', '🍋', '🔔', '🍇', '⭐', '💎', '7️⃣'], SLOT_W = [30, 25, 18, 14, 8, 4, 1];
const SLOT_3 = [6, 11, 19, 33, 82, 236, 800], SLOT_2 = [.6, .7, .8, .95, 1.5, 3, 9.5];
const DUCK = [{ n: 'Лёгкий', p: .8, steps: 12 }, { n: 'Средний', p: .65, steps: 10 }, { n: 'Сложный', p: .45, steps: 8 }];
const TASKS = {
  d: [['d1', 'Сыграй 3 раза', 'play', 3, 300], ['d2', 'Открой 2 кейса', 'case', 2, 600], ['d3', 'Победи 5 раз', 'win', 5, 1000], ['d4', 'Поставь суммарно 5 000', 'wager', 5000, 1500], ['d5', 'Натапай 500 раз', 'tap', 500, 2500]],
  w: [['w1', 'Сыграй 30 раз', 'play', 30, 3000], ['w2', 'Открой 15 кейсов', 'case', 15, 5000], ['w3', 'Победи 40 раз', 'win', 40, 8000], ['w4', 'Поставь суммарно 100 000', 'wager', 100000, 15000], ['w5', 'Натапай 5 000 раз', 'tap', 5000, 6000]],
};
const CHEST = { d: 4000, w: 25000 };
const PLAY_PATHS = new Set(['coin', 'hilo', 'tower_start', 'mines_start', 'crash_bet', 'xo_bet', 'ice_bet', 'upgrade_coins', 'upgrade_item', 'duel_create', 'duel_join', 'battle_join', 'rm_new', 'rm_join', 'slots', 'duck_start', 'x']);
const wpick = ws => { const T = ws.reduce((a, b) => a + b, 0); let r = rnd() * T; for (let i = 0; i < ws.length; i++) { r -= ws[i]; if (r < 0) return i; } return ws.length - 1; };
const weekIdx = t => Math.floor((dayIdx(t) + 3) / 7);
const perOf = (k, t) => k === 'd' ? dayIdx(t) : weekIdx(t);
async function bump(env, uid, ev, n, t) {
  if (!(n > 0)) return;
  await env.DB.batch(['d', 'w', 'a'].map(k => env.DB.prepare('INSERT INTO n_prog(uid,k,per,v) VALUES(?,?,?,?) ON CONFLICT(uid,k,per) DO UPDATE SET v=v+?').bind(uid, k + ':' + ev, k === 'a' ? 0 : perOf(k, t), Math.floor(n), Math.floor(n))));
}
async function taskInfo(env, uid, t) {
  const prog = {}, cl = new Set();
  for (const r of (await env.DB.prepare('SELECT k,per,v FROM n_prog WHERE uid=? AND (per=? OR per=?)').bind(uid, dayIdx(t), weekIdx(t)).all()).results || []) prog[r.k + '|' + r.per] = r.v;
  for (const r of (await env.DB.prepare('SELECT id,per FROM n_claim WHERE uid=? AND (per=? OR per=?)').bind(uid, dayIdx(t), weekIdx(t)).all()).results || []) cl.add(r.id + '|' + r.per);
  const out = { ready: 0 };
  for (const k of ['d', 'w']) {
    const per = perOf(k, t);
    const list = TASKS[k].map(([id, name, ev, goal, rew]) => { const v = Math.min(goal, prog[k + ':' + ev + '|' + per] || 0), claimed = cl.has(id + '|' + per); if (v >= goal && !claimed) out.ready++; return { id, name, ev, goal, prog: v, rew, claimed }; });
    const allDone = list.every(x => x.prog >= x.goal), chestId = k + 'all', chestCl = cl.has(chestId + '|' + per);
    if (allDone && !chestCl) out.ready++;
    out[k] = { list, chest: { id: chestId, rew: CHEST[k], ready: allDone, claimed: chestCl } };
  }
  out.dayLeft = (dayIdx(t) + 1) * 86400000 - 6 * 3600000 - t; out.weekLeft = out.dayLeft + (6 - ((dayIdx(t) + 3) % 7)) * 86400000;
  return out;
}
async function trackApi(env, path, body, res, ctx, t) {
  if (!ctx.uid || res.status !== 200) return;
  let j = null; try { j = await res.clone().json(); } catch { return; }
  if (!j || j.err) return;
  if (PLAY_PATHS.has(path)) { const wb = Math.min(1e6, Math.max(0, num(body && body.bet))); await bump(env, ctx.uid, 'play', 1, t); await bump(env, ctx.uid, 'wager', wb, t); if (wb) await env.DB.prepare('UPDATE n_users SET turn=turn+? WHERE id=?').bind(wb, ctx.uid).run(); }
  const h = histOf(path, body, j); if (h && histNames[path]) await recordGame(env, ctx.uid, histNames[path], h.net, t);
  if (j.win === true || (typeof j.win === 'number' && j.win > 0) || (typeof j.pay === 'number' && j.pay > 0 && path !== 'crash_bet')) await bump(env, ctx.uid, 'win', 1, t);
  if (path === 'open') await bump(env, ctx.uid, 'case', Math.max(1, Math.min(5, Math.floor(num(body && body.n, 1)))), t);
  if (path === 'tap') await bump(env, ctx.uid, 'tap', num(j.got), t);
}

// ---- лиги, рейкбэк, история, достижения ----
const LEAGUES = [{ n: 'Бронза', e: '🥉', from: 0, pm: 10, c: '#cd7f32' }, { n: 'Серебро', e: '🥈', from: 50000, pm: 15, c: '#c0c8d8' }, { n: 'Золото', e: '🥇', from: 500000, pm: 20, c: '#ffcf33' }, { n: 'Платина', e: '💠', from: 5000000, pm: 30, c: '#6ee7ff' }, { n: 'Алмаз', e: '💎', from: 50000000, pm: 40, c: '#8b9bff' }];
const leagueIdx = turn => { let k = 0; LEAGUES.forEach((l, i) => { if ((turn || 0) >= l.from) k = i; }); return k; };
const FRAMES = { none: 0, cyan: 1, gold: 2, violet: 3, diamond: 4 };
const ACH = [
  ['a1', 'Новичок', '🎮', 'play', 10], ['a2', 'Игрок', '🕹️', 'play', 200], ['a3', 'Заядлый', '🔥', 'play', 2000],
  ['b1', 'Победитель', '🏆', 'win', 25], ['b2', 'Чемпион', '👑', 'win', 500], ['b3', 'Легенда', '🌟', 'win', 5000],
  ['c1', 'Коллекционер', '📦', 'case', 25], ['c2', 'Кейс-мастер', '🎁', 'case', 500],
  ['t1', 'Кликер', '👆', 'tap', 5000], ['t2', 'Железный палец', '💪', 'tap', 100000],
  ['w1', 'Оборот', '💰', 'wager', 100000], ['w2', 'Хайроллер', '🤑', 'wager', 10000000],
];
const histNames = { coin: 'Монетка', slots: 'Слоты', hilo_guess: 'Карточки', hilo_cash: 'Карточки', duck_jump: 'Утка', duck_cash: 'Утка', mines_pick: 'Мины', mines_cash: 'Мины', tower_pick: 'Башня', tower_cash: 'Башня', upgrade_coins: 'Апгрейд', duel_join: 'Дуэль' };
function histOf(path, body, j) {
  const bet = Math.floor(num(body && body.bet));
  if (path === 'coin' || path === 'slots') return { bet, net: (j.pay || 0) - bet };
  if (j.boom || j.fall) return histNames[path] && j.lost ? { bet: j.lost, net: -j.lost } : null;
  if (/_cash$/.test(path) && j.win > 0 && j.mult > 0) { const b = Math.round(j.win / j.mult); return { bet: b, net: j.win - b }; }
  if (path === 'duck_jump' && j.done) { const b = Math.round(j.win / j.mult); return { bet: b, net: j.win - b }; }
  if (path === 'upgrade_coins') return { bet, net: (j.win ? j.pay : 0) - bet };
  if (path === 'duel_join' && typeof j.win === 'boolean') return { bet: j.bet, net: j.win ? j.pot - j.bet : -j.bet };
  if (/_pick$/.test(path) && j.done && j.win > 0 && j.mult > 0) { const b = Math.round(j.win / j.mult); return { bet: b, net: j.win - b }; }
  return null;
}
async function recordGame(env, uid, game, net, t) {
  const per = dayIdx(t);
  const row = await env.DB.prepare("SELECT v FROM n_prog WHERE uid=? AND k='d:net' AND per=?").bind(uid, per).first();
  const N = row ? row.v : 0, M = N + net;
  const us = await env.DB.prepare('SELECT turn FROM n_users WHERE id=?').bind(uid).first();
  const pm = LEAGUES[leagueIdx(us && us.turn)].pm, delta = Math.round(pm / 1000 * (Math.max(0, -M) - Math.max(0, -N)));
  await env.DB.batch([
    env.DB.prepare('INSERT INTO n_hist(uid,game,net,ts) VALUES(?,?,?,?)').bind(uid, game, Math.round(net), t),
    env.DB.prepare("INSERT INTO n_prog(uid,k,per,v) VALUES(?,'d:net',?,?) ON CONFLICT(uid,k,per) DO UPDATE SET v=v+?").bind(uid, per, Math.round(net), Math.round(net)),
    env.DB.prepare('UPDATE n_users SET rb=MAX(0, COALESCE(rb,0)+?) WHERE id=?').bind(delta, uid),
  ]);
  if (rnd() < 0.03) await env.DB.prepare('DELETE FROM n_hist WHERE uid=? AND id NOT IN (SELECT id FROM n_hist WHERE uid=? ORDER BY id DESC LIMIT 100)').bind(uid, uid).run();
}
const localHour = t => Math.floor(((t + 6 * 3600000) % 86400000) / 3600000);
async function leagueInfo(env, u, t) {
  const r = await env.DB.prepare('SELECT turn, rb FROM n_users WHERE id=?').bind(u.id).first() || {};
  const k = leagueIdx(r.turn), L = LEAGUES[k], nx = LEAGUES[k + 1];
  return { turn: r.turn || 0, k, n: L.n, e: L.e, c: L.c, pct: L.pm / 10, next: nx ? { n: nx.n, e: nx.e, from: nx.from } : null, rb: r.rb || 0, canClaim: localHour(t) >= 21, all: LEAGUES.map(x => ({ n: x.n, e: x.e, from: x.from, pct: x.pm / 10 })) };
}
async function achInfo(env, u) {
  const rows = (await env.DB.prepare("SELECT k,v FROM n_prog WHERE uid=? AND per=0").bind(u.id).all()).results || [], P = {};
  rows.forEach(r => P[r.k.slice(2)] = r.v);
  return ACH.map(([id, name, ic, ev, goal]) => ({ id, name, ic, goal, prog: Math.min(goal, P[ev] || 0), done: (P[ev] || 0) >= goal }));
}
const seenCache = new Map();

// ---- API ----
async function api(env, req, path, origin) {
  const ctx = {}, body = await req.json().catch(() => ({}));
  const res = await apiMain(env, body, req, path, origin, ctx);
  if (ctx.uid && (PLAY_PATHS.has(path) || path === 'open' || path === 'tap' || /^(hilo_cash|tower_cash|mines_cash|crash_cash|duck_cash|duck_jump|hilo_guess|tower_pick|mines_pick|battle_join|duel_join)$/.test(path))) { try { await trackApi(env, path, body, res, ctx, now()); } catch (e) { } }
  return res;
}
async function apiMain(env, body, req, path, origin, ctx) {
  const au = await verifyInit(env, req.headers.get('x-init') || '');
  if (!au) return J({ err: 'auth' }, 401);
  await init(env);
  const u = await getUser(env, au);
  ctx.uid = u.id;
  { const ls = seenCache.get(u.id) || 0, tt = now(); if (tt - ls > 120000) { seenCache.set(u.id, tt); if (seenCache.size > 5000) seenCache.clear(); await env.DB.prepare('UPDATE n_users SET seen=? WHERE id=?').bind(tt, u.id).run(); } }
  const t = now();
  const A = path;

  if (A === 'state') {
    await crashSettle(env, t); await touchBase(env, u, t);
    const inv = await items(env, u.id);
    const m = await env.DB.prepare('SELECT * FROM n_mines WHERE uid=?').bind(u.id).first();
    const tr = await env.DB.prepare("SELECT COUNT(*) c FROM n_trades WHERE b=? AND st='open'").bind(u.id).first();
    const tw = await env.DB.prepare('SELECT * FROM n_tower WHERE uid=?').bind(u.id).first();
    const hl = await env.DB.prepare('SELECT * FROM n_hilo WHERE uid=?').bind(u.id).first();
    const dk = await env.DB.prepare('SELECT * FROM n_duck WHERE uid=?').bind(u.id).first(); const tkr = await taskInfo(env, u.id, t);
    return J({ tkReady: tkr.ready, duck: dk ? { bet: dk.bet, diff: dk.diff, steps: dk.steps, mult: dk.mult, n: DUCK[dk.diff].steps, next: +(dk.mult * 0.97 / DUCK[dk.diff].p).toFixed(3) } : null, hilo: hl ? { bet: hl.bet, card: hl.card, mult: hl.mult, steps: hl.steps, mHi: hl.card < 14 ? +(0.97 * 13 / (14 - hl.card)).toFixed(2) : 0, mLo: hl.card > 2 ? +(0.97 * 13 / (hl.card - 2)).toFixed(2) : 0 } : null, applink: env.APP_LINK || '', u: pubUser(u), inv: inv.map(itemOut), mines: m ? { bet: m.bet, m: m.m, rev: parseJ(m.rev, []), mult: minesMult(m.m, parseJ(m.rev, []).length) } : null, tradesIn: tr ? tr.c : 0, tower: tw ? { bet: tw.bet, risk: tw.risk, rows: TOWER[tw.risk].rows, picks: parseJ(tw.picks, []), mult: towerMult(tw.risk, Math.max(0, parseJ(tw.picks, []).length)) , next: towerMult(tw.risk, parseJ(tw.picks, []).length + 1) } : null });
  }

  if (A === 'league') return J({ u: pubUser(u), lg: await leagueInfo(env, u, t) });
  if (A === 'rb_claim') {
    const lg = await leagueInfo(env, u, t);
    if (!lg.canClaim) return J({ err: 'Рейкбэк можно забрать после 21:00' });
    if (lg.rb < 1) return J({ err: 'Пока нечего забирать' });
    const r = await env.DB.prepare('UPDATE n_users SET coins=coins+rb, rb=0 WHERE id=? AND rb=?').bind(u.id, lg.rb).run();
    if (!(r.meta && r.meta.changes)) return J({ err: 'Попробуй ещё раз' });
    u.coins += lg.rb; return J({ u: pubUser(u), got: lg.rb, lg: await leagueInfo(env, u, t) });
  }
  if (A === 'hist') {
    const rs = (await env.DB.prepare('SELECT game,net,ts FROM n_hist WHERE uid=? ORDER BY id DESC LIMIT 50').bind(u.id).all()).results || [];
    return J({ h: rs, now: t });
  }
  if (A === 'ach' || A === 'equip') {
    const list = await achInfo(env, u), lg = leagueIdx((await env.DB.prepare('SELECT turn FROM n_users WHERE id=?').bind(u.id).first() || {}).turn);
    if (A === 'equip') {
      const title = String(body.title || ''), frame = String(body.frame || '');
      if (title && !list.some(a => a.done && a.name === title)) return J({ err: 'Титул не открыт' });
      if (frame && !(frame in FRAMES && FRAMES[frame] > 0 && FRAMES[frame] <= lg)) return J({ err: 'Рамка не открыта' });
      await env.DB.prepare('UPDATE n_users SET title=?, frame=? WHERE id=?').bind(title, frame, u.id).run(); u.title = title; u.frame = frame;
    }
    return J({ u: pubUser(u), ach: list, lgk: lg, frames: Object.keys(FRAMES).filter(f => FRAMES[f] > 0).map(f => ({ id: f, need: FRAMES[f], ok: FRAMES[f] <= lg })), cur: { title: u.title || '', frame: u.frame || '' } });
  }
  if (A === 'friends') {
    const mp = x => ({ id: x.id, name: x.name, title: x.title || '', frame: x.frame || '', online: t - (x.seen || 0) < 300000, seen: x.seen || 0 });
    const rows = (await env.DB.prepare("SELECT id,name,title,frame,seen FROM n_users WHERE ref_by=? ORDER BY seen DESC LIMIT 60").bind(u.id).all()).results || [];
    let up = null; if (u.ref_by) up = await env.DB.prepare('SELECT id,name,title,frame,seen FROM n_users WHERE id=?').bind(u.ref_by).first();
    return J({ friends: (up ? [{ ...mp(up), inviter: true }] : []).concat(rows.map(mp)), now: t });
  }
  if (A === 'friend_invite') {
    const uid = String(body.uid || ''), tgt = await env.DB.prepare('SELECT id,ref_by,name FROM n_users WHERE id=?').bind(uid).first();
    if (!tgt || !(tgt.ref_by === u.id || u.ref_by === tgt.id)) return J({ err: 'Это не твой друг по ссылке' });
    const key = u.id + ':' + uid, last = seenCache.get('inv' + key) || 0; if (t - last < 20000) return J({ err: 'Подожди немного перед повторным приглашением' });
    const rr = await roomsApi(env, u, 'rm_new', { game: body.game, stake: body.stake }, t, origin);
    const jj = await rr.clone().json(); if (jj.err || !jj.room) return rr;
    seenCache.set('inv' + key, t);
    await tg(env, 'sendMessage', { chat_id: uid, text: `🎮 ${u.name} зовёт тебя играть: «${jj.room.gname}»${jj.room.stake ? ' на ' + jj.room.stake + ' монет' : ''}. Нажми, чтобы зайти.`, reply_markup: appBtn(origin + '/?r=' + jj.room.id, '▶️ Зайти') });
    return rr;
  }

  if (A.startsWith('rm_')) return await roomsApi(env, u, A, body, t, origin);

  if (A === 'tasks') return J({ u: pubUser(u), tk: await taskInfo(env, u.id, t) });
  if (A === 'task_claim') {
    const id = String(body.id || ''), k = id[0] === 'd' ? 'd' : id[0] === 'w' ? 'w' : '';
    if (!k) return J({ err: 'bad' }, 400);
    const info = await taskInfo(env, u.id, t); let rew = 0;
    if (id === k + 'all') { if (info[k].chest.ready && !info[k].chest.claimed) rew = CHEST[k]; }
    else { const x = info[k].list.find(y => y.id === id); if (x && x.prog >= x.goal && !x.claimed) rew = x.rew; }
    if (!rew) return J({ err: 'Награда недоступна' });
    const r = await env.DB.prepare('INSERT OR IGNORE INTO n_claim(uid,id,per) VALUES(?,?,?)').bind(u.id, id, perOf(k, t)).run();
    if (!(r.meta && r.meta.changes)) return J({ err: 'Уже получено' });
    await addCoins(env, u.id, rew, false); u.coins += rew;
    return J({ u: pubUser(u), got: rew, tk: await taskInfo(env, u.id, t) });
  }
  if (A === 'wheel') {
    const d = dayIdx(t);
    const r = await env.DB.prepare('UPDATE n_users SET wheel_day=? WHERE id=? AND wheel_day<?').bind(d, u.id, d).run();
    if (!(r.meta && r.meta.changes)) return J({ err: 'Колесо уже крутил сегодня' });
    const idx = wpick(WHEEL.map(w => w[1])), prize = WHEEL[idx][0];
    await addCoins(env, u.id, prize, false); u.coins += prize; u.wheel_day = d;
    return J({ u: pubUser(u), idx, prize });
  }
  if (A === 'slots') {
    const bet = Math.floor(num(body.bet));
    if (bet < 10 || bet > 200000) return J({ err: 'Ставка 10 – 200 000' });
    if (!(await spend(env, u.id, bet))) return J({ err: 'Не хватает монет' });
    const reels = [0, 1, 2].map(() => wpick(SLOT_W));
    let mult = 0; const [a, b, c] = reels;
    if (a === b && b === c) mult = SLOT_3[a];
    else if (a === b || a === c) mult = SLOT_2[a]; else if (b === c) mult = SLOT_2[b];
    const pay = Math.floor(bet * mult);
    if (pay > 0) await env.DB.prepare('UPDATE n_users SET coins=coins+?, earned=earned+?, wins=wins+(?>=?) WHERE id=?').bind(pay, Math.max(0, pay - bet), pay, bet, u.id).run();
    if (pay < bet) await refCut(env, u, bet - pay);
    u.coins += pay - bet;
    return J({ u: pubUser(u), reels, mult, pay, win: pay > bet ? pay : 0 });
  }
  if (A === 'duck_start' || A === 'duck_jump' || A === 'duck_cash') {
    const dv = g => ({ bet: g.bet, diff: g.diff, steps: g.steps, mult: g.mult, n: DUCK[g.diff].steps, next: +(g.mult * 0.97 / DUCK[g.diff].p).toFixed(3) });
    if (A === 'duck_start') {
      const bet = Math.floor(num(body.bet)), diff = Math.floor(num(body.diff, 1));
      if (!DUCK[diff]) return J({ err: 'bad' }, 400);
      if (bet < 10 || bet > 200000) return J({ err: 'Ставка 10 – 200 000' });
      if (await env.DB.prepare('SELECT uid FROM n_duck WHERE uid=?').bind(u.id).first()) return J({ err: 'Сначала закончи текущую игру' });
      if (!(await spend(env, u.id, bet))) return J({ err: 'Не хватает монет' });
      await env.DB.prepare('INSERT OR REPLACE INTO n_duck(uid,bet,diff,steps,mult,ts) VALUES(?,?,?,0,1,?)').bind(u.id, bet, diff, t).run();
      u.coins -= bet; return J({ u: pubUser(u), duck: dv({ bet, diff, steps: 0, mult: 1 }) });
    }
    const g = await env.DB.prepare('SELECT * FROM n_duck WHERE uid=?').bind(u.id).first();
    if (!g) return J({ err: 'Нет активной игры' });
    const D = DUCK[g.diff];
    if (A === 'duck_cash') {
      if (g.steps < 1) return J({ err: 'Сначала прыгни' });
      const win = Math.floor(g.bet * g.mult);
      await env.DB.batch([env.DB.prepare('DELETE FROM n_duck WHERE uid=?').bind(u.id), env.DB.prepare('UPDATE n_users SET coins=coins+?, earned=earned+?, wins=wins+1 WHERE id=?').bind(win, Math.max(0, win - g.bet), u.id)]);
      u.coins += win; return J({ u: pubUser(u), win, mult: g.mult });
    }
    if (rnd() >= D.p) { await env.DB.prepare('DELETE FROM n_duck WHERE uid=?').bind(u.id).run(); await refCut(env, u, g.bet); return J({ u: pubUser(u), fall: true, lost: g.bet, steps: g.steps }); }
    const mult = Math.min(1000, +(g.mult * 0.97 / D.p).toFixed(4)), steps = g.steps + 1;
    if (steps >= D.steps) {
      const win = Math.floor(g.bet * mult);
      await env.DB.batch([env.DB.prepare('DELETE FROM n_duck WHERE uid=?').bind(u.id), env.DB.prepare('UPDATE n_users SET coins=coins+?, earned=earned+?, wins=wins+1 WHERE id=?').bind(win, Math.max(0, win - g.bet), u.id)]);
      u.coins += win; return J({ u: pubUser(u), done: true, win, mult, steps });
    }
    await env.DB.prepare('UPDATE n_duck SET steps=?, mult=? WHERE uid=?').bind(steps, mult, u.id).run();
    return J({ u: pubUser(u), ok: true, duck: dv({ bet: g.bet, diff: g.diff, steps, mult }) });
  }

  if (A === 'coin') {
    const bet = Math.floor(num(body.bet)), side = body.side === 1 ? 1 : 0;
    if (bet < 10 || bet > 200000) return J({ err: 'Ставка 10 – 200 000' });
    if (!(await spend(env, u.id, bet))) return J({ err: 'Не хватает монет' });
    const win = rnd() < 0.485, res = win ? side : 1 - side, pay = win ? Math.floor(bet * 2 * 0.97) : 0;
    if (win) await env.DB.prepare('UPDATE n_users SET coins=coins+?, earned=earned+?, wins=wins+1 WHERE id=?').bind(pay, Math.max(0, pay - bet), u.id).run();
    else await refCut(env, u, bet);
    u.coins += pay - bet;
    return J({ u: pubUser(u), res, win, pay });
  }
  if (A === 'hilo' || A === 'hilo_guess' || A === 'hilo_cash' || A === 'hilo_skip') {
    const hv = g => { const c = g.card; return { bet: g.bet, card: c, mult: g.mult, steps: g.steps, mHi: c < 14 ? +(0.97 * 13 / (14 - c)).toFixed(2) : 0, mLo: c > 2 ? +(0.97 * 13 / (c - 2)).toFixed(2) : 0 }; };
    if (A === 'hilo') {
      const bet = Math.floor(num(body.bet));
      if (bet < 10 || bet > 200000) return J({ err: 'Ставка 10 – 200 000' });
      if (await env.DB.prepare('SELECT uid FROM n_hilo WHERE uid=?').bind(u.id).first()) return J({ err: 'Сначала закончи текущую игру' });
      if (!(await spend(env, u.id, bet))) return J({ err: 'Не хватает монет' });
      const g = { bet, card: 2 + rint(13), mult: 1, steps: 0 };
      await env.DB.prepare('INSERT OR REPLACE INTO n_hilo(uid,bet,card,mult,steps,ts) VALUES(?,?,?,?,?,?)').bind(u.id, bet, g.card, 1, 0, t).run();
      u.coins -= bet; return J({ u: pubUser(u), hilo: hv(g) });
    }
    const g = await env.DB.prepare('SELECT * FROM n_hilo WHERE uid=?').bind(u.id).first();
    if (!g) return J({ err: 'Нет активной игры' });
    if (A === 'hilo_skip') {
      let c = g.card; while (c === g.card) c = 2 + rint(13);
      await env.DB.prepare('UPDATE n_hilo SET card=? WHERE uid=?').bind(c, u.id).run(); g.card = c; return J({ u: pubUser(u), hilo: hv(g) });
    }
    if (A === 'hilo_cash') {
      if (g.steps < 1) return J({ err: 'Сделай хотя бы одну попытку' });
      const win = Math.floor(g.bet * g.mult);
      await env.DB.batch([env.DB.prepare('DELETE FROM n_hilo WHERE uid=?').bind(u.id), env.DB.prepare('UPDATE n_users SET coins=coins+?, earned=earned+?, wins=wins+1 WHERE id=?').bind(win, Math.max(0, win - g.bet), u.id)]);
      u.coins += win; return J({ u: pubUser(u), win, mult: g.mult });
    }
    const hi = body.dir === 'hi', c = g.card, p = hi ? (14 - c) / 13 : (c - 2) / 13;
    if (p <= 0) return J({ err: 'Так нельзя' });
    const nx = 2 + rint(13), ok = hi ? nx > c : nx < c;
    if (!ok) { await env.DB.prepare('DELETE FROM n_hilo WHERE uid=?').bind(u.id).run(); await refCut(env, u, g.bet); return J({ u: pubUser(u), next: nx, boom: true, lost: g.bet }); }
    const mult = Math.min(1000, +(g.mult * 0.97 / p).toFixed(4));
    await env.DB.prepare('UPDATE n_hilo SET card=?, mult=?, steps=steps+1 WHERE uid=?').bind(nx, mult, u.id).run();
    return J({ u: pubUser(u), next: nx, hilo: hv({ bet: g.bet, card: nx, mult, steps: g.steps + 1 }) });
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
      app: APP_NAME, bot: botName, wheel: WHEEL.map(w => w[0]), slotSym: SLOT_SYM, slot3: SLOT_3, duckD: DUCK, gifts: GIFTS.map(g => [g[0], g[1], g[2]]), skins: SKINS, xs: XS, upgX: UPG_X, sellRate: SELL_RATE,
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
        const st = []; let id = r ? r.id : 0, start = r ? r.end_ts + XR.SHOW : t; if (r && t - start > 30000) start = t;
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
    return J({ p: { id: r.id, name: r.name, uname: r.uname, level: levelOf(r.earned), earned: r.earned, lost: r.lost || 0, streak: r.streak || 0, opened: r.opened, best: r.best, wins: r.wins, tapped: r.tapped, worth, count: inv.length, title: r.title || '', frame: r.frame || '', lg: leagueIdx(r.turn) }, top: inv.slice(0, 8).map(itemOut) });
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

async function inlineQ(env, q, origin) {
  const code = ((q.query || '').match(/room_([A-Z0-9]{4,8})/i) || [])[1];
  const me = (await tg(env, 'getMe', {}))?.result?.username || '';
  let results = [];
  if (code) {
    await init(env);
    const r = await env.DB.prepare('SELECT game,stake FROM n_rooms WHERE id=?').bind(code.toUpperCase()).first();
    const link = env.APP_LINK ? env.APP_LINK + (env.APP_LINK.includes('?') ? '&' : '?') + 'startapp=r_' + code.toUpperCase() : `https://t.me/${me}?start=room_${code.toUpperCase()}`;
    const gn = r && RMS[r.game] ? RMS[r.game].n : 'игру';
    results = [{ type: 'article', id: 'room' + code, title: '🎮 Позвать играть: ' + gn, description: r && r.stake ? 'Ставка ' + r.stake + ' 🪙' : 'Без ставки', input_message_content: { message_text: `🎮 <b>${APP_NAME}</b>: ${gn}${r && r.stake ? ' на ' + r.stake + ' 🪙' : ''}\nЗаходи, играем!`, parse_mode: 'HTML' }, reply_markup: { inline_keyboard: [[{ text: '▶️ Зайти', url: link }]] } }];
  } else {
    results = [{ type: 'article', id: 'inv', title: '🎮 Позвать в ' + APP_NAME, description: 'Игры на монеты и с друзьями', input_message_content: { message_text: `🎮 <b>${APP_NAME}</b> — игры с друзьями, кейсы, ракета и подарки!`, parse_mode: 'HTML' }, reply_markup: { inline_keyboard: [[{ text: '▶️ Играть', url: env.APP_LINK || `https://t.me/${me}` }]] } }];
  }
  await tg(env, 'answerInlineQuery', { inline_query_id: q.id, results, cache_time: 0, is_personal: true });
  return new Response('ok');
}

// ---- бот ----
async function webhook(env, req, origin) {
  if (req.headers.get('x-telegram-bot-api-secret-token') !== env.WEBHOOK_SECRET) return new Response('no', { status: 403 });
  const up = await req.json().catch(() => null);
  if (up && up.inline_query) return await inlineQ(env, up.inline_query, origin);
  const m = up && up.message; if (!m || !m.from || m.chat.type !== 'private') return new Response('ok');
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
    const rm = sp.match(/^room_([A-Z0-9]{4,8})$/i);
    if (rm) { await tg(env, 'sendMessage', { chat_id: uid, text: '🎮 Тебя зовут в игру! Нажми, чтобы зайти:', reply_markup: appBtn(origin + '/?r=' + rm[1].toUpperCase(), '▶️ Зайти') }); return new Response('ok'); }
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
        const r1 = await tg(env, 'setWebhook', { url: origin + '/webhook', secret_token: env.WEBHOOK_SECRET, allowed_updates: ['message', 'inline_query'] });
        const r2 = await tg(env, 'setChatMenuButton', { menu_button: { type: 'web_app', text: 'Играть', web_app: { url: origin } } });
        const r3 = await tg(env, 'setMyCommands', { commands: [{ command: 'start', description: 'Открыть игру' }, { command: 'ref', description: 'Моя реферальная ссылка' }] });
        return J({ webhook: r1, menu: r2, cmds: r3 });
      }
      return new Response('not found', { status: 404 });
    } catch (e) { return J({ err: 'server', msg: String(e && e.message || e) }, 500); }
  },
};
export const __test = { LEAGUES, ACH, QUIZ, WHEEL, SLOT_W, SLOT_3, SLOT_2, DUCK, TASKS, GIFTS, CASES, caseItems, minesMult, UP, upCost, SKINS, crashX, towerMult, crMult, xOutcome };
const HTML = "\u003c!doctype html>\n\u003chtml lang=\"ru\">\u003chead>\u003cmeta charset=\"utf-8\">\n\u003cmeta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no\">\n\u003ctitle>MPlay\u003c/title>\n\u003clink rel=\"preconnect\" href=\"https://fonts.googleapis.com\">\u003clink rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>\u003clink href=\"https://fonts.googleapis.com/css2?family=Rubik:wght@500;700;800;900&display=swap\" rel=\"stylesheet\">\n\u003cscript src=\"https://telegram.org/js/telegram-web-app.js\">\u003c/script>\n\u003cstyle>\n:root{--bg:#02040a;--t:#f4f4fb;--m:#9a9ab5;--g:rgba(255,255,255,.05);--gb:rgba(255,255,255,.14);--ac:#2563ff;--ac2:#22d3ee;--ok:#3ddc84;--bad:#ff5a6a;--r0:#9aa3b2;--r1:#4aa3ff;--r2:#b266ff;--r3:#ffb020;--r4:#ff4d6d}\n*{box-sizing:border-box;-webkit-tap-highlight-color:transparent;user-select:none}\nhtml,body{margin:0;height:100%;background:var(--bg);color:var(--t);font:500 15px/1.35 Rubik,-apple-system,Segoe UI,Roboto,system-ui,sans-serif;overflow:hidden}\n.aurora{position:fixed;inset:0;z-index:0;overflow:hidden}\n.aurora i{position:absolute;width:70vmax;height:70vmax;border-radius:50%;filter:blur(80px);opacity:.3;animation:fl 18s ease-in-out infinite alternate}\n.aurora i:nth-child(1){background:#0b3aa8;left:-30vmax;top:-30vmax}\n.aurora i:nth-child(2){background:#0369a1;right:-35vmax;top:20vh;animation-delay:-6s}\n.aurora i:nth-child(3){background:#0b2a7a;left:-20vmax;bottom:-40vmax;animation-delay:-11s;opacity:.3}\n@keyframes fl{to{transform:translate(8vmax,6vmax) scale(1.15)}}\n#app{position:relative;z-index:1;height:100%;display:flex;flex-direction:column}\n.top{display:flex;gap:10px;align-items:center;padding:calc(10px + env(safe-area-inset-top)) 14px 8px}\n.pill{background:var(--g);border:1px solid var(--gb);backdrop-filter:blur(18px) saturate(1.5);-webkit-backdrop-filter:blur(18px) saturate(1.5);border-radius:99px;padding:8px 14px;font-weight:700}\n.coins{flex:1;display:flex;align-items:center;gap:8px;font-size:18px}\n.lvl{font-size:13px;color:var(--m)}\nmain{flex:1;overflow-y:auto;overflow-x:hidden;padding:6px 14px calc(110px + env(safe-area-inset-bottom));-webkit-overflow-scrolling:touch}\n.page{animation:in .35s cubic-bezier(.2,.8,.2,1)}\n@keyframes in{from{opacity:0;transform:translateY(14px)}}\n.card{background:var(--g);border:1px solid var(--gb);backdrop-filter:blur(18px) saturate(1.4);-webkit-backdrop-filter:blur(18px) saturate(1.4);border-radius:22px;padding:14px;margin-bottom:12px}\nh2{margin:6px 2px 10px;font-size:20px}h3{margin:0 0 8px;font-size:16px}\n.sub{color:var(--m);font-size:13px}\n.row{display:flex;gap:10px;align-items:center}.sp{flex:1}\n.btn{border:0;border-radius:16px;padding:13px 16px;font-weight:700;font-size:15px;color:#fff;background:linear-gradient(135deg,var(--ac),var(--ac2));box-shadow:0 8px 24px rgba(37,99,255,.35);transition:transform .15s,opacity .2s;width:100%}\n.btn:active{transform:scale(.96)}.btn.dis{opacity:.4;pointer-events:none}\n.btn.gl{background:var(--g);border:1px solid var(--gb);box-shadow:none}\n.btn.ok{background:linear-gradient(135deg,#1fbf75,#8be04a);box-shadow:0 8px 24px rgba(40,200,120,.3)}\n.btn.bad{background:linear-gradient(135deg,#ff5a6a,#ff8a5a)}\n.btn.sm{padding:9px 12px;font-size:13px;width:auto;border-radius:13px}\n.chips{display:flex;gap:8px;flex-wrap:wrap}\n.chip{padding:9px 14px;border-radius:14px;background:var(--g);border:1px solid var(--gb);font-weight:700;transition:all .2s}\n.chip.on{background:linear-gradient(135deg,var(--ac),var(--ac2));border-color:transparent;box-shadow:0 6px 18px rgba(37,99,255,.35)}\ninput[type=text],input[type=number],input:not([type]){width:100%;background:rgba(0,0,0,.28);border:1px solid var(--gb);border-radius:14px;padding:12px 14px;color:var(--t);font-size:16px;outline:0;user-select:text}\ninput[type=range]{width:100%;accent-color:var(--ac)}\n.nav{position:fixed;left:14px;right:14px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:20;display:flex;padding:6px;border-radius:30px;background:rgba(10,16,34,.55);border:1px solid rgba(255,255,255,.18);backdrop-filter:blur(26px) saturate(1.8);-webkit-backdrop-filter:blur(26px) saturate(1.8);box-shadow:0 10px 40px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.2)}\n.nav .ind{position:absolute;top:6px;bottom:6px;border-radius:24px;background:linear-gradient(135deg,rgba(37,99,255,.8),rgba(34,211,238,.55));box-shadow:0 4px 18px rgba(37,99,255,.5);transition:left .38s cubic-bezier(.3,1.3,.5,1),width .3s}\n.nav button{position:relative;flex:1;background:0;border:0;color:var(--m);padding:8px 0 6px;font-size:11px;font-weight:600;display:flex;flex-direction:column;align-items:center;gap:2px;transition:color .25s}\n.nav button b{font-size:22px;line-height:1;transition:transform .3s cubic-bezier(.3,1.5,.5,1)}\n.nav button.on{color:#fff}.nav button.on b{transform:translateY(-2px) scale(1.15)}\n.nav .dot{position:absolute;top:4px;right:calc(50% - 22px);background:var(--bad);color:#fff;border-radius:9px;font-size:10px;padding:1px 5px}\n/* clicker */\n.tapwrap{display:flex;flex-direction:column;align-items:center;padding:8px 0 4px}\n.tap{width:230px;height:230px;border-radius:50%;border:0;font-size:110px;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 35% 30%,#ffe58a,#ffb020 45%,#c77700);box-shadow:0 0 0 10px rgba(255,200,60,.12),0 0 60px rgba(255,180,30,.45),inset 0 -10px 30px rgba(0,0,0,.25);transition:transform .08s;touch-action:manipulation}\n.tap:active,.tap.p{transform:scale(.93)}\n.bar{height:12px;border-radius:9px;background:rgba(255,255,255,.1);overflow:hidden;width:100%}\n.bar>i{display:block;height:100%;background:linear-gradient(90deg,var(--ac2),var(--ac));border-radius:9px;transition:width .2s}\n.fl{position:fixed;font-weight:800;font-size:22px;color:#ffe58a;pointer-events:none;z-index:50;text-shadow:0 2px 8px rgba(0,0,0,.5);animation:up .9s ease-out forwards}\n@keyframes up{to{transform:translateY(-90px);opacity:0}}\n/* items */\n.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}\n.it{position:relative;border-radius:18px;padding:10px 6px 8px;text-align:center;background:linear-gradient(160deg,rgba(255,255,255,.1),rgba(255,255,255,.03));border:1px solid var(--rc);box-shadow:0 0 18px -6px var(--rc),inset 0 0 22px -14px var(--rc);transition:transform .2s,box-shadow .2s;overflow:hidden}\n.it .e{font-size:38px;line-height:1.15;filter:drop-shadow(0 4px 8px rgba(0,0,0,.4))}\n.it .n{font-size:11px;font-weight:700;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.it .v{font-size:11px;color:var(--m)}\n.it.sel{transform:scale(.94);outline:2px solid #fff}\n.it.sel::after{content:'✓';position:absolute;top:5px;right:7px;font-weight:800;color:#fff;background:var(--ac);border-radius:50%;width:18px;height:18px;font-size:12px;line-height:18px}\n.r0{--rc:rgba(154,163,178,.55)}.r1{--rc:rgba(74,163,255,.8)}.r2{--rc:rgba(178,102,255,.85)}.r3{--rc:rgba(255,176,32,.9)}.r4{--rc:rgba(255,77,109,.95)}\n.k-rad{background:linear-gradient(160deg,rgba(120,255,60,.28),rgba(20,60,10,.35));animation:rad 2s ease-in-out infinite alternate;--rc:rgba(120,255,60,.95)}\n.k-rad .e{filter:drop-shadow(0 0 10px #7dff3c) hue-rotate(0deg)}\n@keyframes rad{to{box-shadow:0 0 28px 0 rgba(120,255,60,.75),inset 0 0 26px -8px rgba(120,255,60,.6)}}\n.k-void{background:linear-gradient(160deg,rgba(120,80,255,.3),rgba(10,10,40,.5));--rc:rgba(150,110,255,.95)}\n.k-gold{background:linear-gradient(160deg,rgba(255,200,60,.28),rgba(80,50,0,.35));--rc:rgba(255,200,60,.95)}\n.tag{position:absolute;left:5px;top:4px;font-size:10px}\n/* cases */\n.cases{display:grid;grid-template-columns:1fr 1fr;gap:12px}\n.case{border-radius:22px;padding:16px 10px;text-align:center;background:linear-gradient(160deg,rgba(255,255,255,.12),rgba(255,255,255,.03));border:1px solid var(--gb);transition:transform .2s}\n.case:active{transform:scale(.96)}\n.case .e{font-size:56px;animation:bob 3s ease-in-out infinite}\n@keyframes bob{50%{transform:translateY(-5px) rotate(-3deg)}}\n.case.rad{border-color:rgba(120,255,60,.7);box-shadow:0 0 30px -8px rgba(120,255,60,.7)}\n.sheet{position:fixed;inset:0;z-index:40;display:flex;align-items:flex-end;background:rgba(0,0,0,.55);animation:fade .25s}\n@keyframes fade{from{opacity:0}}\n.sheet>div{width:100%;max-height:92%;overflow-y:auto;background:rgba(24,24,40,.78);backdrop-filter:blur(30px) saturate(1.6);-webkit-backdrop-filter:blur(30px) saturate(1.6);border:1px solid rgba(255,255,255,.18);border-radius:28px 28px 0 0;padding:18px 16px calc(22px + env(safe-area-inset-bottom));animation:sl .38s cubic-bezier(.2,.9,.2,1)}\n@keyframes sl{from{transform:translateY(100%)}}\n.roul{position:relative;overflow:hidden;border-radius:18px;background:rgba(0,0,0,.3);border:1px solid var(--gb);padding:10px 0;margin:10px 0}\n.roul::before{content:'';position:absolute;left:50%;top:0;bottom:0;width:3px;margin-left:-1.5px;background:#fff;z-index:2;box-shadow:0 0 12px #fff}\n.strip{display:flex;gap:8px;will-change:transform}\n.strip .it{flex:0 0 92px}\n.pop{animation:pop .5s cubic-bezier(.3,1.6,.5,1) backwards}\n@keyframes pop{from{transform:scale(.3);opacity:0}}\n/* mines */\n.mg{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}\n.mc{aspect-ratio:1;border-radius:16px;border:1px solid var(--gb);background:linear-gradient(160deg,rgba(255,255,255,.14),rgba(255,255,255,.04));font-size:28px;display:flex;align-items:center;justify-content:center;transition:transform .15s,background .3s;color:#fff}\n.mc:active{transform:scale(.9)}\n.mc.s{background:linear-gradient(160deg,rgba(60,220,130,.5),rgba(20,90,50,.5));animation:pop .4s}\n.mc.b{background:linear-gradient(160deg,rgba(255,90,106,.6),rgba(100,10,30,.6));animation:pop .4s}\n.mc.g{opacity:.55}\n.big{font-size:34px;font-weight:800;text-align:center;margin:4px 0}\n.wheel{display:flex;gap:8px;margin:10px 0}\n.wheel div{flex:1;text-align:center;padding:18px 0;border-radius:16px;background:var(--g);border:1px solid var(--gb);font-weight:800;font-size:18px;transition:all .12s}\n.wheel div.h{background:linear-gradient(135deg,var(--ac),var(--ac2));transform:scale(1.07)}\n.wheel div.w{background:linear-gradient(135deg,#1fbf75,#8be04a);transform:scale(1.12)}\n.wheel div.l{background:linear-gradient(135deg,#ff5a6a,#ff8a5a)}\n.xb{flex:1;padding:12px 0;border-radius:16px;background:var(--g);border:1px solid var(--gb);text-align:center;font-weight:800;font-size:18px;transition:all .2s}\n.xb small{display:block;font-size:11px;color:var(--m);font-weight:600}\n.xb.on{background:linear-gradient(135deg,var(--ac),var(--ac2));border-color:transparent;transform:scale(1.05)}\n.ring{width:150px;height:150px;border-radius:50%;margin:8px auto;display:flex;align-items:center;justify-content:center;font-size:44px;position:relative}\n.ring svg{position:absolute;inset:0;transform:rotate(-90deg)}\n.seg{display:flex;background:var(--g);border:1px solid var(--gb);border-radius:16px;padding:4px;margin-bottom:12px}\n.seg button{flex:1;border:0;background:0;color:var(--m);padding:9px;border-radius:12px;font-weight:700;transition:all .25s}\n.seg button.on{background:linear-gradient(135deg,var(--ac),var(--ac2));color:#fff}\n.toast{position:fixed;left:50%;top:calc(14px + env(safe-area-inset-top));transform:translateX(-50%);z-index:90;padding:11px 18px;border-radius:16px;background:rgba(30,30,50,.85);backdrop-filter:blur(20px);border:1px solid var(--gb);font-weight:600;animation:tt 2.4s forwards;max-width:90%;text-align:center}\n@keyframes tt{0%{opacity:0;transform:translate(-50%,-14px)}10%,85%{opacity:1;transform:translate(-50%,0)}100%{opacity:0}}\n.up{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--gb)}.up:first-child{border-top:0}\n.av{width:62px;height:62px;border-radius:50%;background:linear-gradient(135deg,var(--ac),var(--ac2));display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:800}\n.stat{display:grid;grid-template-columns:1fr 1fr;gap:10px}.stat div{background:rgba(0,0,0,.2);border-radius:16px;padding:10px 12px}.stat b{display:block;font-size:17px}\n.top-r{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--gb)}.top-r:first-child{border-top:0}\n.mini{display:flex;gap:6px;flex-wrap:wrap}.mini .it{flex:0 0 58px;padding:5px 2px}.mini .it .e{font-size:26px}.mini .it .n,.mini .it .v{display:none}\n.actbar{position:fixed;left:14px;right:14px;bottom:calc(88px + env(safe-area-inset-bottom));z-index:19;display:flex;gap:8px;padding:8px;border-radius:22px;background:rgba(30,30,50,.6);border:1px solid var(--gb);backdrop-filter:blur(22px);animation:in .3s}\n\n.tiles{display:grid;grid-template-columns:1fr 1fr;gap:12px}\n.tile{border-radius:22px;padding:16px 12px;background:linear-gradient(160deg,rgba(255,255,255,.13),rgba(255,255,255,.03));border:1px solid var(--gb);transition:transform .2s;backdrop-filter:blur(14px)}\n.tile:active{transform:scale(.96)}.tile .e{font-size:40px}.tile b{display:block;margin-top:4px}.tile.w{grid-column:span 2;display:flex;align-items:center;gap:14px}\n.hist{display:flex;gap:6px;overflow-x:auto;padding:2px 0 8px}.hist span{flex:0 0 auto;padding:5px 10px;border-radius:12px;font-weight:800;font-size:13px;background:rgba(255,255,255,.1)}\n.h0{color:#ff8a98}.h1{color:#7cc0ff}.h2{color:#ffd166}.h3{color:#ff5a6a}\n.cv{width:100%;height:240px;border-radius:20px;background:rgba(0,0,0,.28);border:1px solid var(--gb);display:block}\n.sticky{position:static;padding-top:12px;margin-bottom:6px}\n.rost{display:flex;align-items:center;gap:8px;padding:8px 0;border-top:1px solid var(--gb);font-size:14px}.rost:first-child{border-top:0}\n.rost.me{color:#fff;font-weight:800}\n.tw{display:flex;flex-direction:column;gap:8px}\n.twr{display:flex;align-items:center;gap:8px;opacity:.5;transition:opacity .3s}.twr.cur{opacity:1}.twr.done{opacity:.85}\n.twr .m{width:62px;font-size:12px;color:var(--m);text-align:right;font-weight:700}\n.twr .cells{flex:1;display:grid;grid-template-columns:repeat(4,1fr);gap:6px}\n.tc{height:44px;border-radius:13px;border:1px solid var(--gb);background:linear-gradient(160deg,rgba(255,255,255,.16),rgba(255,255,255,.04));color:#fff;font-size:22px;transition:transform .15s}\n.tc:active{transform:scale(.92)}.tc.s{background:linear-gradient(160deg,rgba(60,220,130,.55),rgba(20,90,50,.55));animation:pop .35s}.tc.b{background:linear-gradient(160deg,rgba(255,90,106,.65),rgba(100,10,30,.6));animation:pop .35s}.tc.g{opacity:.5}\n.wheelw{--r:140px;position:relative;width:280px;height:280px;margin:6px auto}\n.wheelw svg{width:100%;height:100%}\n.arrow{position:absolute;left:50%;top:50%;width:0;height:0;transform-origin:0 0}\n.arrow i{position:absolute;left:-11px;top:calc(var(--r) * -1);border:11px solid transparent;border-bottom:30px solid #ffe14a;border-top:0;filter:drop-shadow(0 0 8px #ffb814) drop-shadow(0 2px 2px rgba(0,0,0,.6))}\n.arrow b{position:absolute;left:-2px;top:calc(var(--r) * -1 + 26px);width:4px;height:calc(var(--r) * .5);background:linear-gradient(#fff,transparent);border-radius:2px}\n.arrow s{display:none;position:absolute;left:-9px;top:-9px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 0 10px #fff}\n.wcen{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;flex-direction:column;pointer-events:none;font-weight:800}\n.msg{margin:6px 0;max-width:86%;padding:8px 12px;border-radius:16px 16px 16px 5px;background:var(--g);border:1px solid var(--gb)}\n.msg.me{margin-left:auto;border-radius:16px 16px 5px 16px;background:linear-gradient(135deg,rgba(124,92,255,.5),rgba(39,211,255,.35))}\n.msg small{display:block;color:var(--m);font-size:11px;font-weight:700}\n.msg.wd{max-width:100%;background:linear-gradient(135deg,rgba(255,176,32,.2),rgba(255,90,106,.15));border-color:rgba(255,176,32,.5)}\n.chatbar{position:sticky;bottom:calc(88px + env(safe-area-inset-bottom));display:flex;gap:8px;padding:8px;border-radius:22px;background:rgba(30,30,50,.7);border:1px solid var(--gb);backdrop-filter:blur(22px);margin-top:10px}\n.chatbar input{flex:1}.chatbar button{width:auto;padding:0 18px}\n.step{display:flex;align-items:center;gap:8px}.step button{width:44px;height:44px;border-radius:14px;border:1px solid var(--gb);background:var(--g);color:#fff;font-size:22px;font-weight:800}\n.step b{flex:1;text-align:center;font-size:22px}\n.cs .strip .it{flex:0 0 74px}.cs .it .n,.cs .it .v{display:none}.cs .it .e{font-size:30px}.cs.roul{padding:6px 0;margin:6px 0}\n.chk{display:flex;align-items:center;gap:8px;margin:8px 0;color:var(--m)}.chk input{width:20px;height:20px;accent-color:var(--ac)}\n.two{display:grid;grid-template-columns:1fr 1fr;gap:10px}\n.win{color:var(--ok)}.lose{color:var(--bad)}\n\nbutton,input{font-family:inherit}\nh2{font-weight:900;font-size:24px;letter-spacing:-.3px}h3{font-weight:800}\n.btn{font-weight:800;letter-spacing:.2px}.chip{font-weight:800}\n.cn{display:inline-block;width:1.08em;height:1.08em;border-radius:50%;vertical-align:-.2em;position:relative;background:radial-gradient(circle at 30% 26%,#fffbd0 0,#ffe066 22%,#ffb814 58%,#d98300 100%);box-shadow:inset 0 0 0 .09em #ffd45c,inset 0 -.12em .2em rgba(160,80,0,.55),0 0 .5em rgba(255,190,40,.55)}\n.cn::after{content:'M';position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:900 .62em/1 Rubik,sans-serif;color:#9a5a00;text-shadow:0 .06em 0 rgba(255,245,170,.9)}\n.tap .cn{width:1em;height:1em}\n.mg{grid-template-columns:repeat(5,minmax(0,1fr))}\n.mc{aspect-ratio:auto;height:calc((min(100vw,560px) - 92px)/5);min-width:0;min-height:0;width:100%;padding:0;overflow:hidden;font-size:24px;line-height:1;touch-action:manipulation;flex:none}\n.case{position:relative;overflow:hidden;border-color:var(--cc);box-shadow:0 0 26px -12px var(--cc),inset 0 0 30px -18px var(--cc);background:linear-gradient(170deg,rgba(255,255,255,.1),rgba(0,0,0,.18))}\n.case::before{content:'';position:absolute;inset:0;background:radial-gradient(circle at 50% 28%,var(--cc),transparent 68%);opacity:.34;pointer-events:none}\n.case>*{position:relative}\n.case .e{font-size:58px;filter:drop-shadow(0 8px 14px var(--cc))}\n.case b{display:block;font-weight:900;font-size:15px}\n.case .pr{display:inline-block;margin-top:7px;padding:5px 13px;border-radius:99px;background:rgba(0,0,0,.4);border:1px solid var(--cc);font-weight:800;font-size:13px;color:#fff}\n.rl{position:absolute;right:5px;top:4px;font-size:9px;font-weight:900;text-transform:uppercase;letter-spacing:.4px;color:var(--rc)}\n.r0{--rc:rgba(154,163,178,.7)}.r1{--rc:rgba(74,163,255,.9)}.r2{--rc:rgba(178,102,255,.95)}.r3{--rc:rgba(255,176,32,1)}\n.r4{--rc:rgba(255,77,109,1);background:linear-gradient(160deg,rgba(255,77,109,.3),rgba(255,176,32,.18));animation:leg 1.6s ease-in-out infinite alternate}\n@keyframes leg{to{box-shadow:0 0 30px 0 rgba(255,77,109,.85),inset 0 0 26px -6px rgba(255,176,32,.7)}}\n.r3{background:linear-gradient(160deg,rgba(255,176,32,.2),rgba(255,255,255,.03))}.r2{background:linear-gradient(160deg,rgba(178,102,255,.2),rgba(255,255,255,.03))}.r1{background:linear-gradient(160deg,rgba(74,163,255,.15),rgba(255,255,255,.03))}\n.days{display:grid;grid-template-columns:repeat(7,1fr);gap:6px}\n.dy{border-radius:14px;padding:8px 0;text-align:center;background:var(--g);border:1px solid var(--gb);font-size:10px}.dy b{display:block;font-size:14px;margin-top:2px}\n.dy.dn{background:rgba(61,220,132,.2);border-color:rgba(61,220,132,.6)}.dy.dn small::after{content:' ✓'}\n.dy.cur{background:linear-gradient(135deg,var(--ac),var(--ac2));border-color:transparent;transform:scale(1.07)}\n.xb{font-size:20px;font-weight:900}\n.xb[data-x=\"2\"]{border-color:#3b82f6}.xb[data-x=\"3\"]{border-color:#a855f7}.xb[data-x=\"10\"]{border-color:#f59e0b}.xb[data-x=\"50\"]{border-color:#ef4444}\n.wheelw svg{filter:drop-shadow(0 0 22px rgba(37,99,255,.45))}\n\n.pl2{padding:7px 14px;border-radius:99px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.2);font-weight:800;font-size:13px;white-space:nowrap}\n.bank{padding:6px 14px;border-radius:14px;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.12);font-size:13px;color:var(--mut,#aab)}.bank b{color:#fff;font-size:16px}\n.xg{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}\n.xbt{position:relative;border:2px solid var(--c);background:linear-gradient(160deg,rgba(255,255,255,.12),rgba(0,0,0,.25));border-radius:18px;padding:12px 8px;color:#fff;font:inherit;display:flex;flex-direction:column;align-items:center;gap:2px;box-shadow:0 0 22px -10px var(--c),inset 0 0 28px -16px var(--c);cursor:pointer}\n.xbt b{font-size:30px;font-weight:900;color:var(--c);text-shadow:0 0 14px var(--c)}.xbt small{opacity:.85;font-weight:700}.xbt .tot{font-size:12px;opacity:.9}.xbt .mi{font-size:12px;font-weight:800;color:#7cf0b0;min-height:15px}\n.xbt:active{transform:scale(.97)}.xbt.dis{opacity:.4;pointer-events:none}\n.prow{display:flex;align-items:center;gap:10px;padding:7px 0;border-bottom:1px solid rgba(255,255,255,.07)}.prow:last-child{border:0}\n.pav{width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:900;color:#fff;font-size:14px;flex:none}\n.xtag{padding:2px 9px;border-radius:9px;font-weight:900;font-size:13px;color:#fff}\n.cf{width:130px;height:130px;margin:6px auto;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff3b0,#f5b301 55%,#a56b00);display:flex;align-items:center;justify-content:center;font-size:54px;font-weight:900;color:#7a4b00;box-shadow:0 10px 40px rgba(245,179,1,.35),inset 0 -6px 14px rgba(0,0,0,.25)}\n.cf.spin{animation:cfs 1.1s ease-in-out}.cf.w{box-shadow:0 0 40px rgba(61,220,132,.7)}.cf.l{filter:saturate(.5) brightness(.8)}\n@keyframes cfs{0%{transform:translateY(0) rotateY(0)}50%{transform:translateY(-70px) rotateY(900deg)}100%{transform:translateY(0) rotateY(1800deg)}}\n.cs.on{background:linear-gradient(135deg,var(--ac),var(--ac2));border-color:transparent}\n.hc{display:flex;justify-content:center;margin:12px 0}\n.pc{width:120px;height:170px;border-radius:16px;background:#f4f7ff;color:#0b1020;position:relative;box-shadow:0 10px 30px rgba(0,0,0,.5);font-weight:800}\n.pc.rd{color:#e11d48}.pc i{position:absolute;left:10px;top:8px;font-style:normal;font-size:20px}.pc i.b{left:auto;top:auto;right:10px;bottom:8px}\n.pc b{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:64px}\n.pc.back{background:linear-gradient(135deg,#1d4ed8,#0b1b4d);color:#7aa7ff}.pc.flip{animation:fcl .5s}.pc.lose{outline:3px solid var(--bad)}\n@keyframes fcl{from{transform:rotateY(90deg)}to{transform:none}}\n.rbar{height:6px;border-radius:4px;background:rgba(255,255,255,.1);overflow:hidden;margin:8px 0 4px}.rbar i{display:block;height:100%;width:100%;background:linear-gradient(90deg,var(--ac),var(--ac2))}\n.ttt{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;max-width:300px;margin:0 auto 10px}\n.tt{aspect-ratio:1;border-radius:16px;border:1px solid var(--gb);background:rgba(255,255,255,.06);font-size:44px;font-weight:900;color:#fff}\n.tt.x{color:#4d8dff}.tt.o{color:#22d3ee}.tt.ln{background:rgba(34,211,238,.25);box-shadow:0 0 20px rgba(34,211,238,.5)}\n.rp{font-size:40px;padding:16px 0}.rpsh{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:8px;font-size:22px}\n.twg{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}.twc{background:rgba(0,0,0,.25);border-radius:16px;padding:8px}\n.twr2{display:flex;gap:5px;margin-top:6px}.twr2 .tc{flex:1;aspect-ratio:1.3;border-radius:10px;border:1px solid var(--gb);background:rgba(255,255,255,.07);display:flex;align-items:center;justify-content:center;color:#fff;font-size:18px;padding:0}\n.twr2.cur .tc{background:rgba(37,99,255,.25);border-color:#4d8dff}.twr2 .tc.s{background:rgba(61,220,132,.25)}.twr2 .tc.b{background:rgba(255,90,106,.2)}.twr2 .tc.bx{background:rgba(255,90,106,.55)}\n.qt{font-size:19px;font-weight:800;text-align:center;margin:10px 0}.qo{display:grid;gap:8px;margin-top:10px}\n.qb.on{border-color:var(--ac2);background:rgba(34,211,238,.18)}.qb.ok{background:rgba(61,220,132,.3);border-color:var(--ok)}.qb.no{background:rgba(255,90,106,.3);border-color:var(--bad)}\n.safe{font-size:34px;letter-spacing:2px}.rres.w{border-color:var(--ok);box-shadow:0 0 30px rgba(61,220,132,.25)}.rres.l{border-color:var(--bad)}\n.bnrs{display:flex;gap:8px;overflow-x:auto;margin:0 0 12px;padding:2px 0 4px;scrollbar-width:none}.bnrs::-webkit-scrollbar{display:none}\n.bnr{flex:1 0 auto;min-width:215px;display:flex;gap:10px;align-items:center;padding:10px 14px;border-radius:18px;background:linear-gradient(135deg,rgba(37,99,255,.5),rgba(34,211,238,.22));border:1px solid rgba(120,180,255,.45);box-shadow:0 6px 20px rgba(37,99,255,.25);animation:pls 2.4s ease-in-out infinite}\n.bnr i{font-size:28px;font-style:normal}.bnr b{display:block}.bnr small{color:#b8cdf0;font-size:12px}\n@keyframes pls{50%{box-shadow:0 6px 28px rgba(34,211,238,.5)}}\n.slots{display:flex;gap:10px;justify-content:center}.reel{width:92px;height:110px;border-radius:18px;background:linear-gradient(#050b1e,#0d1b45 50%,#050b1e);border:2px solid #2d56c9;display:flex;align-items:center;justify-content:center;font-size:56px;box-shadow:inset 0 0 20px rgba(0,0,0,.6)}\n.pt{display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:15px}.pt b{color:#7cf0b0}\n.river{position:relative;display:flex;align-items:flex-end;gap:14px;overflow-x:auto;padding:46px 12px 22px;margin-top:10px;border-radius:18px;background:linear-gradient(#0a2a55,#0b3b7a);scrollbar-width:none}.river::-webkit-scrollbar{display:none}\n.bank0,.isle{flex:0 0 auto;width:62px;height:62px;border-radius:50%;background:radial-gradient(#3fbf5f,#1a7a38);display:flex;align-items:center;justify-content:center;font-size:30px}\n.pad{flex:0 0 auto;position:relative;width:54px;height:54px;border-radius:50%;background:radial-gradient(circle at 40% 35%,#5ee27a,#1f8f43);border:3px solid #0e5a2a;box-shadow:0 6px 0 rgba(0,0,0,.25)}\n.pad small{position:absolute;left:50%;top:-20px;transform:translateX(-50%);font-size:11px;color:#bfe;white-space:nowrap;font-weight:700}\n.pad.ok{background:radial-gradient(circle at 40% 35%,#9ef0b0,#34b862)}.pad.bad{background:radial-gradient(#ff8a8a,#c0283a);border-color:#7a1624}\n.duck{position:absolute;bottom:42px;left:20px;font-size:34px;transition:left .45s cubic-bezier(.3,.8,.4,1);z-index:2}.duck.hop{animation:hop .45s}\n@keyframes hop{50%{transform:translateY(-34px) scale(1.1)}}\n.tkr{display:flex;gap:10px;align-items:center;padding:9px 0;border-top:1px solid rgba(255,255,255,.08)}.pbar{height:6px;border-radius:4px;background:rgba(255,255,255,.1);margin:5px 0 3px;overflow:hidden}.pbar i{display:block;height:100%;background:linear-gradient(90deg,var(--ac),var(--ac2))}\n.tkr.chest{background:rgba(34,211,238,.07);border-radius:12px;padding:9px 8px;margin-top:6px;border:0}\n.dc{display:inline-block;font-size:44px;line-height:1;margin:0 3px}\n.gg{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;max-width:320px;margin:8px auto}.gc{aspect-ratio:1;border-radius:12px;border:1px solid var(--gb);background:rgba(37,99,255,.18);font-size:22px;display:flex;align-items:center;justify-content:center;color:#fff;padding:0}\n.gc.o{background:rgba(255,255,255,.07)}.gc.gd{background:rgba(255,200,40,.45)}\n/* ===== v7 design ===== */\n:root{--cardbg:rgba(255,255,255,.05);--inbg:rgba(0,0,0,.28);--navbg:rgba(10,16,34,.55)}\n[data-theme=light]{--bg:#eaf0fb;--t:#0e1630;--m:#5b6684;--g:rgba(255,255,255,.72);--gb:rgba(30,60,140,.16);--inbg:rgba(255,255,255,.8);--navbg:rgba(255,255,255,.75)}\n[data-theme=light] .aurora i{opacity:.35}\n[data-theme=light] .nav{background:var(--navbg);border-color:rgba(30,60,140,.2)}\n[data-theme=light] .nav button.on{color:#fff}\n[data-theme=light] input[type=text],[data-theme=light] input[type=number],[data-theme=light] input:not([type]){background:var(--inbg);color:var(--t)}\n[data-theme=light] .twc,[data-theme=light] .sheet{background-color:#f4f7ff}\n[data-theme=light] .btn.gl{color:var(--t)}\n[data-theme=light] .toast{background:#0e1630;color:#fff}\n.aurora i:nth-child(1){background:#1448d8}.aurora i:nth-child(2){background:#06a3d6}.aurora i:nth-child(3){background:#5b2bd6;opacity:.22}\n.card{position:relative;box-shadow:0 10px 30px -18px rgba(37,99,255,.55),inset 0 1px 0 rgba(255,255,255,.08)}\n.card::before{content:'';position:absolute;inset:0;border-radius:inherit;padding:1px;background:linear-gradient(140deg,rgba(80,150,255,.55),transparent 38%,transparent 62%,rgba(34,211,238,.4));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;pointer-events:none}\nh2{background:linear-gradient(90deg,var(--t),#7db4ff 70%,#22d3ee);-webkit-background-clip:text;background-clip:text;color:transparent}\n[data-theme=light] h2{background:linear-gradient(90deg,#0e1630,#2563ff);-webkit-background-clip:text;background-clip:text}\n.btn{position:relative;overflow:hidden}\n.btn:not(.gl):not(.dis)::after{content:'';position:absolute;top:0;left:-60%;width:40%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.35),transparent);transform:skewX(-20deg);animation:shn 4.5s ease-in-out infinite}\n@keyframes shn{0%,60%{left:-60%}100%{left:130%}}\n.tile{transition:transform .2s,box-shadow .25s}.tile:active{transform:scale(.95)}\n.tile{box-shadow:0 8px 24px -14px rgba(34,211,238,.6)}\n.pill.coins{box-shadow:0 0 22px -6px rgba(34,211,238,.6)}\n.nav{box-shadow:0 10px 40px -10px rgba(37,99,255,.6)}\n.tap{background:radial-gradient(circle at 35% 30%,#bff4ff,#22a8ff 42%,#1146d6 100%)!important;box-shadow:0 0 0 10px rgba(34,160,255,.18),0 0 70px rgba(34,211,238,.55),inset 0 -14px 30px rgba(10,30,120,.5)!important}\n.fl{color:#7ff0ff}\n/* новая монета */\n.cn{background:radial-gradient(circle at 32% 26%,#d9fbff 0,#5be3ff 26%,#1c7bff 62%,#1a2fb8 100%)!important;box-shadow:inset 0 0 0 .08em #9be9ff,inset 0 -.14em .2em rgba(5,20,110,.6),0 0 .55em rgba(40,200,255,.75)!important}\n.cn::before{content:'';position:absolute;inset:.17em;border-radius:50%;border:.07em solid rgba(255,255,255,.55);box-shadow:inset 0 0 .2em rgba(255,255,255,.35)}\n.cn::after{content:'◆'!important;color:#fff!important;font:900 .5em/1 Rubik,sans-serif!important;text-shadow:0 0 .4em #bff!important}\n.cn{animation:cnp 3.2s ease-in-out infinite}@keyframes cnp{50%{filter:brightness(1.25)}}\n/* рамки */\n.av{position:relative}\n.av.fr-cyan{box-shadow:0 0 0 3px #22d3ee,0 0 18px #22d3ee}\n.av.fr-gold{box-shadow:0 0 0 3px #ffcf33,0 0 20px #ffb400}\n.av.fr-violet{box-shadow:0 0 0 3px #b266ff,0 0 22px #b266ff;animation:frp 2.4s ease-in-out infinite}\n.av.fr-diamond{box-shadow:0 0 0 3px #bdf6ff,0 0 26px #6ee7ff,0 0 0 6px rgba(110,231,255,.35);animation:frp 1.8s ease-in-out infinite}\n@keyframes frp{50%{filter:brightness(1.35)}}\n.ttl{display:inline-block;font-size:11px;font-weight:800;padding:2px 8px;border-radius:99px;background:linear-gradient(135deg,rgba(37,99,255,.5),rgba(34,211,238,.4));border:1px solid rgba(120,200,255,.5);margin-left:6px;vertical-align:middle}\n.pbar{height:10px;border-radius:9px;background:rgba(127,150,200,.2);overflow:hidden}.pbar>i{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,#22d3ee,#2563ff)}\n.srow{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--gb)}.srow:last-child{border:0}\n.pgrid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}\n.pgrid .btn{font-size:14px;padding:14px 8px}\n.dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:#6b7280;margin-right:6px}.dot.on{background:#3ddc84;box-shadow:0 0 8px #3ddc84}\n.ach{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--gb)}.ach .ic{width:46px;height:46px;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:26px;background:var(--g);border:1px solid var(--gb)}.ach.done .ic{background:linear-gradient(135deg,rgba(37,99,255,.5),rgba(34,211,238,.4));box-shadow:0 0 16px -4px #22d3ee}.ach:not(.done) .ic{filter:grayscale(1);opacity:.55}\n.frm{width:54px;height:54px;border-radius:50%;background:linear-gradient(135deg,var(--ac),var(--ac2));display:flex;align-items:center;justify-content:center;font-weight:800;margin:6px}.frm.no{opacity:.35}.frm.sel{outline:2px solid #fff;outline-offset:3px}\n.wel{position:fixed;inset:0;z-index:90;background:var(--bg);overflow-y:auto;padding:calc(30px + env(safe-area-inset-top)) 18px 30px;animation:in .4s}\n.wel .logo{font-size:64px;text-align:center;filter:drop-shadow(0 0 24px #22d3ee)}\n.hw summary{font-weight:700;padding:12px 0;cursor:pointer;list-style:none}.hw summary::-webkit-details-marker{display:none}.hw details{border-bottom:1px solid var(--gb)}.hw details p{margin:0 0 12px;color:var(--m);font-size:14px}\n.lgc{display:flex;align-items:center;gap:12px;padding:10px;border-radius:16px;border:1px solid var(--gb);margin-bottom:8px;background:var(--g)}.lgc.me{border-color:#22d3ee;box-shadow:0 0 18px -6px #22d3ee}\n/* башни 1×1 компактно */\n.twg{gap:8px}.twc{padding:6px;display:flex;flex-direction:column;justify-content:flex-end;min-height:110px}\n.twc .nk{font-size:12px;font-weight:700;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:4px;color:var(--m)}\n.twr2{margin-top:4px;gap:4px}.twr2 .tc{aspect-ratio:auto!important;height:32px;font-size:15px;border-radius:9px}\n.twr2.old{opacity:.55}\n/* ===== Новый год ===== */\n#snow{position:fixed;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;filter:blur(1.2px);opacity:.9}\n.card::after,.tile::after,.case::after{content:'';position:absolute;left:16px;right:16px;top:-5px;height:11px;pointer-events:none;z-index:3;border-radius:10px 10px 7px 7px;background:radial-gradient(circle at 9px 100%,#fff 6px,transparent 6.5px) 0 0/26px 11px repeat-x,radial-gradient(circle at 20px 100%,#eaf4ff 5px,transparent 5.5px) 0 2px/26px 11px repeat-x,linear-gradient(#fff,#e8f2ff) 0 0/100% 6px no-repeat;filter:drop-shadow(0 2px 2px rgba(120,170,255,.45));-webkit-mask:none;mask:none;padding:0}\n.card::after{left:22px;right:22px}\n.tile{position:relative}\n.case::after{top:0;left:10px;right:10px;border-radius:0 0 10px 10px;height:12px;background:linear-gradient(#fff,#e8f2ff) 0 0/100% 5px no-repeat,radial-gradient(circle at 9px 0,#fff 6px,transparent 6.5px) 0 0/24px 12px repeat-x}\n.case::after{transform:none}\n.nav::after{content:'';position:absolute;left:26px;right:26px;top:-6px;height:10px;pointer-events:none;border-radius:8px 8px 4px 4px;background:radial-gradient(circle at 10px 100%,#fff 6px,transparent 6.5px) 0 0/28px 10px repeat-x,linear-gradient(#fff,#e8f2ff) 0 4px/100% 6px no-repeat;filter:drop-shadow(0 2px 3px rgba(120,170,255,.5))}\n.top{position:relative}\n.top::after{content:'';position:absolute;left:0;right:0;top:0;height:6px;pointer-events:none;background:radial-gradient(circle at 12px 3px,#ff4d6d 3px,transparent 3.5px) 0 0/48px 6px,radial-gradient(circle at 24px 3px,#ffd33d 3px,transparent 3.5px) 0 0/48px 6px,radial-gradient(circle at 36px 3px,#3ddc84 3px,transparent 3.5px) 0 0/48px 6px,radial-gradient(circle at 48px 3px,#4aa3ff 3px,transparent 3.5px) 0 0/48px 6px;background-repeat:repeat-x;animation:lit 1.6s steps(2) infinite;filter:drop-shadow(0 0 4px currentColor)}\n@keyframes lit{50%{opacity:.45}}\n.pill.lvl{font-size:18px;padding:8px 14px}\n\u003c/style>\u003c/head>\u003cbody>\n\u003cdiv class=\"aurora\">\u003ci>\u003c/i>\u003ci>\u003c/i>\u003ci>\u003c/i>\u003c/div>\u003ccanvas id=\"snow\">\u003c/canvas>\n\u003cdiv id=\"app\">\n  \u003cdiv class=\"top\">\u003cdiv class=\"pill coins\">\u003cspan>🪙\u003c/span>\u003cspan id=\"bal\">0\u003c/span>\u003c/div>\u003cdiv class=\"pill lvl\" id=\"lv\">🎄\u003c/div>\u003c/div>\n  \u003cmain id=\"main\">\u003c/main>\n\u003c/div>\n\u003cdiv class=\"nav\" id=\"nav\">\u003cdiv class=\"ind\" id=\"ind\">\u003c/div>\u003c/div>\n\u003cdiv id=\"layer\">\u003c/div>\n\u003cscript>\nconst tg=window.Telegram&&Telegram.WebApp;if(tg){try{tg.ready();tg.expand();tg.setHeaderColor('#04060d');tg.setBackgroundColor('#04060d');tg.disableVerticalSwipes&&tg.disableVerticalSwipes()}catch(e){}}\nlet SET={lang:'ru',theme:'dark',snd:1,vib:1,snow:1,seen:0};try{Object.assign(SET,JSON.parse(localStorage.getItem('mp_set')||'{}'))}catch(e){}\nconst saveSet=()=>{try{localStorage.setItem('mp_set',JSON.stringify(SET))}catch(e){}};\nfunction applyTheme(){let t=SET.theme;if(t==='auto')t=tg&&tg.colorScheme==='light'?'light':'dark';document.documentElement.dataset.theme=t;try{tg.setHeaderColor(t==='light'?'#eaf0fb':'#04060d');tg.setBackgroundColor(t==='light'?'#eaf0fb':'#04060d')}catch(e){}}\napplyTheme();\nif(SET.lang==='en')document.documentElement.lang='en';\nconst SNW={f:[],on:false};\nfunction snowInit(){const c=document.getElementById('snow');if(!c)return;const g=c.getContext('2d');\n  const rs=()=>{c.width=innerWidth;c.height=innerHeight};rs();addEventListener('resize',rs);\n  const N=70;for(let i=0;i\u003cN;i++)SNW.f.push({x:Math.random(),y:Math.random(),r:.8+Math.random()*3.2,v:.25+Math.random()*.9,w:Math.random()*6,a:.35+Math.random()*.55});\n  let last=0;const loop=t=>{requestAnimationFrame(loop);if(!SET.snow||document.hidden){if(SNW.on){g.clearRect(0,0,c.width,c.height);SNW.on=false}return}SNW.on=true;if(t-last\u003c33)return;last=t;\n    g.clearRect(0,0,c.width,c.height);const W=c.width,H=c.height;\n    for(const f of SNW.f){f.y+=f.v*.0016*(t-(f.t||t)>200?1:(t-(f.t||t))/16);f.t=t;f.y+=f.v*.0009;f.x+=Math.sin(t/1700+f.w)*.0004;if(f.y>1.03){f.y=-.03;f.x=Math.random()}if(f.x>1.03)f.x=-.03;if(f.x\u003c-.03)f.x=1.03;\n      const x=f.x*W,y=f.y*H,gr=g.createRadialGradient(x,y,0,x,y,f.r*1.8);gr.addColorStop(0,'rgba(255,255,255,'+f.a+')');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,f.r*1.8,0,6.3);g.fill()}};\n  requestAnimationFrame(loop)}\nsnowInit();\nlet LASTB=0;try{LASTB=+localStorage.getItem('mp_lb')||0}catch(e){}\nlet AU=null,sndT=0;\nfunction tone(f,d,ty='sine',v=.06,dl=0){try{if(!AU)AU=new(window.AudioContext||window.webkitAudioContext)();if(AU.state==='suspended')AU.resume();const t=AU.currentTime+dl,o=AU.createOscillator(),g=AU.createGain();o.type=ty;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(AU.destination);o.start(t);o.stop(t+d+.02)}catch(e){}}\nfunction snd(k){if(!SET.snd)return;const n=Date.now();if(n-sndT\u003c45&&k!=='success'&&k!=='error')return;sndT=n;\n  if(k==='light')tone(620,.05,'sine',.05);else if(k==='medium')tone(420,.08,'triangle',.07);else if(k==='heavy'||k==='rigid')tone(180,.14,'sawtooth',.06);else if(k==='soft')tone(520,.05,'sine',.03);\n  else if(k==='success'){tone(523,.12,'triangle',.07);tone(659,.12,'triangle',.07,.1);tone(784,.2,'triangle',.08,.2)}\n  else if(k==='error'){tone(200,.18,'square',.05);tone(150,.22,'square',.05,.12)}else if(k==='warning'){tone(330,.15,'triangle',.06)}else tone(500,.05)}\nconst hap=(k='light')=>{if(SET.vib)try{tg.HapticFeedback.impactOccurred(k)}catch(e){};snd(k)};\nconst hapN=k=>{if(SET.vib)try{tg.HapticFeedback.notificationOccurred(k)}catch(e){};snd(k)};\nconst $=s=>document.querySelector(s);\nconst S={u:null,inv:[],meta:null,mines:null,tower:null,tab:'games',sel:new Set(),sub:'items',tradesIn:0};\nconst Q=new URLSearchParams(location.search);\nconst fmt=n=>{n=Math.floor(n);if(n>=1e6)return(n/1e6).toFixed(n>=1e7?1:2).replace(/\\.?0+$/,'')+'M';if(n>=1e4)return(n/1e3).toFixed(1).replace(/\\.0$/,'')+'K';return String(n).replace(/\\B(?=(\\d{3})+(?!\\d))/g,' ')};\nconst full=n=>String(Math.floor(n)).replace(/\\B(?=(\\d{3})+(?!\\d))/g,' ');\nconst esc=s=>String(s==null?'':s).replace(/[&\u003c>\"]/g,c=>({'&':'&amp;','\u003c':'&lt;','>':'&gt;','\"':'&quot;'}[c]));\nconst sleep=ms=>new Promise(r=>setTimeout(r,ms));\n\nfunction toast(t){const d=document.createElement('div');d.className='toast';d.textContent=t;document.body.appendChild(d);setTimeout(()=>d.remove(),2500)}\nconst HOLD={on:false,u:null,t:0};\nfunction holdOn(){clearTimeout(HOLD.t);HOLD.on=true}\nfunction holdOff(d=0){clearTimeout(HOLD.t);const f=()=>{HOLD.on=false;if(HOLD.u){setU(HOLD.u);HOLD.u=null}};d?HOLD.t=setTimeout(f,d):f()}\nasync function api(p,b={}){\n  try{const r=await fetch('/api/'+p,{method:'POST',headers:{'content-type':'application/json','x-init':tg?tg.initData:''},body:JSON.stringify(b)});\n    const j=await r.json();if(b&&b.bet>=10&&!j.err&&!b._q){LASTB=Math.floor(b.bet);try{localStorage.setItem('mp_lb',LASTB)}catch(e){}}if(j.u){if(HOLD.on)HOLD.u=j.u;else setU(j.u)}if(j.err&&!b._q){if(j.err==='auth')toast('Открой игру через бота');else toast(j.err);hapN('error')}return j}\n  catch(e){toast('Нет связи');return{err:'net'}}}\nfunction setU(u){S.u=u;$('#bal').textContent=full(u.coins)}\nconst rar=v=>v\u003c1000?0:v\u003c6000?1:v\u003c30000?2:v\u003c250000?3:4;\nconst G=i=>S.meta.gifts[i];\nconst RL=['Обычный','Необычный','Редкий','Эпик','Легенда'];\nconst rarP=p=>p\u003c.01?4:p\u003c.03?3:p\u003c.09?2:p\u003c.2?1:0;\nconst rp=(c,g)=>{const i=c.items.find(x=>x.g===g);return i?rarP(i.p):0};\nfunction fixCoins(root){const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),a=[];let n;while(n=w.nextNode()){if(n.nodeValue.indexOf('🪙')>=0)a.push(n)}\n  a.forEach(n=>{const ps=n.nodeValue.split('🪙'),f=document.createDocumentFragment();ps.forEach((p,i)=>{if(i){const c=document.createElement('i');c.className='cn';f.appendChild(c)}if(p)f.appendChild(document.createTextNode(p))});n.replaceWith(f)})}\nnew MutationObserver(ms=>{for(const m of ms)m.addedNodes.forEach(x=>{if(x.nodeType===3){if(x.nodeValue.indexOf('🪙')>=0&&x.parentNode)fixCoins(x.parentNode)}else if(x.nodeType===1)fixCoins(x)})}).observe(document.body,{childList:true,subtree:true});\n/* ---------- язык ---------- */\nconst EN={'Игры':'Games','С друзьями':'Friends','Клик':'Tap','Задания':'Tasks','Профиль':'Profile','Назад':'Back','Ставка':'Bet','Макс':'Max','Забрать':'Claim','Позже':'Later','Закрыть':'Close','Загрузка…':'Loading…',\n'Краш':'Crash','Ракета взлетает, забери до взрыва · онлайн':'Cash out before the rocket explodes · online','Кейсы':'Cases','Мины':'Mines','Открывай клетки':'Open the cells','Башня':'Tower','Поднимайся выше':'Climb higher','Иксы':'X Game','Онлайн-колесо':'Online wheel','Апгрейд':'Upgrade','Шанс на колесе':'Odds on the wheel','Монетка':'Coin','Орёл или решка':'Heads or tails','Карточки':'Cards','Выше или ниже':'Higher or lower','Слоты':'Slots','Три в ряд':'Three in a row','Утка':'Duck','Прыгай по лужам':'Hop over puddles','Колесо удачи':'Wheel of Fortune','Бесплатно раз в день':'Free once a day','Дуэли':'Duels','1 на 1 на монеты':'1v1 for coins','Битвы кейсов':'Case Battles','Побеждает дороже':'Higher value wins','Айс-арена':'Ice Arena','Общая арена · шайба выбирает победителя':'Shared arena · the puck picks the winner','Трейд':'Trade','Отправить монеты и подарки, обмен':'Send coins and gifts, swap','Общий чат':'Global chat','Вызовы и общение':'Challenges & chat','Склад':'Storage','Подарки и обмены':'Gifts & trades','Топ игроков':'Top players','За день, неделю, месяц и всё время':'Day, week, month, all time',\n'Игровые монеты нельзя купить или вывести. Это просто игра.':'Game coins can’t be bought or withdrawn. It’s just a game.',\n'Крестики-нолики':'Tic-Tac-Toe','Камень-ножницы-бумага':'Rock Paper Scissors','Башни 1×1':'Towers 1v1','Викторина':'Quiz','Сейф':'Safe','Кости':'Dice','Золотая жила':'Gold Mine','2 игрока':'2 players','До 2 побед':'First to 2 wins','Кто первый на мину — проиграл':'Hit a mine — you lose','игроков':'players',\n'Ставка с каждого игрока (0 — играем просто так)':'Bet per player (0 — just for fun)','Без ставки':'No bet','Есть код комнаты?':'Have a room code?','Код':'Code','Зайти':'Join','Мои комнаты':'My rooms','Открыть':'Open','Победитель забирает банк минус 5%. Ничья — ставки возвращаются.':'Winner takes the pot minus 5%. A draw refunds the bets.',\n'Ждём друзей…':'Waiting for friends…','Все в сборе':'Everyone is here','нажми на код, чтобы скопировать':'tap the code to copy','Пригласить друга':'Invite a friend','Ссылка':'Link','Через бота':'Via bot','Начать игру':'Start game','Игру начнёт хозяин комнаты':'The host will start the game','Выйти':'Leave','вернём ставку':'bet refunded','Сдаться':'Resign','Победа!':'Victory!','Проигрыш':'Defeat','Ничья':'Draw','Победитель:':'Winner:','Ставка возвращена':'Bet refunded','В меню':'Menu','Реванш':'Rematch','войти':'join',\n'Твой ход':'Your turn','Ходит':'Turn:','Осталось':'Left','Ты выбрал':'You chose','ждём соперника…':'waiting for opponent…','Бросить кубики':'Roll dice','Попытки':'Attempts','Пока никто не пробовал':'No guesses yet','Ввести':'Enter','Очки':'Score','Приготовься!':'Get ready!','Викторина начинается…':'Quiz is starting…','Вопрос':'Question','Верно!':'Correct!','Неверно':'Wrong','Ты не ответил':'No answer','Ответ принят':'Answer accepted','Отвечай быстрее — больше очков':'Answer faster — more points',\n'Профиль':'Profile','Уровень':'Level','Состояние':'Net worth','Заработано':'Earned','Проиграно':'Lost','Кейсов открыто':'Cases opened','Лучший дроп':'Best drop','Побед':'Wins','Серия входов':'Login streak','Тапов':'Taps','Лучшие предметы':'Best items','Реферальная ссылка':'Referral link','Копировать':'Copy','Позвать друга':'Invite a friend','Инвентарь':'Inventory','История':'History','Достижения':'Achievements','Лига':'League','Настройки':'Settings','Как играть':'How to play','Друзья по ссылке':'Friends by link','Позвать':'Invite','онлайн':'online','не в сети':'offline',\n'Ежедневный бонус':'Daily bonus','День':'Day','серия':'streak','Бесплатная рулетка':'Free wheel','Крути и получи монеты':'Spin and win coins','Бонус дня':'Daily bonus','Нажми, чтобы забрать':'Tap to claim','Забери награды':'Claim rewards','готово':'ready',\n'Язык':'Language','Тема':'Theme','Тёмная':'Dark','Светлая':'Light','Авто':'Auto','Звук':'Sound','Снег':'Snow','Вибрация':'Vibration','Вкл':'On','Выкл':'Off','Показать приветствие':'Show welcome','Оформление':'Appearance',\n'Добро пожаловать в MPlay':'Welcome to MPlay','Выбери язык и тему':'Choose language and theme','Подарки для старта':'Starter gifts','Бесплатный кейс':'Free case','Бесплатная рулетка':'Free wheel','Доступно сейчас':'Available now','Открыть кейс':'Open case','Крутить колесо':'Spin the wheel','Начать играть':'Start playing','Далее':'Next','Пропустить':'Skip',\n'Рейкбэк':'Rakeback','Оборот':'Turnover','До следующей лиги':'To next league','Забрать рейкбэк':'Claim rakeback','Накоплено':'Accumulated','Доступно с 21:00':'Available from 21:00','Рейкбэк копится, можно забрать каждый день после 21:00':'Rakeback accumulates; claim daily after 21:00','Все лиги':'All leagues','Твоя лига':'Your league',\n'Титулы и рамки':'Titles & frames','Титул':'Title','Рамка аватара':'Avatar frame','Без титула':'No title','Без рамки':'No frame','Выполнено':'Done','Игр сыграно':'Games played','Пока пусто':'Nothing yet','Выигрыш':'Win','Проигрыш':'Loss',\n'Реванш — войти':'Rematch — join','Быстрая ставка':'Quick bet','Нет связи':'No connection','Скопировано':'Copied','Ссылка скопирована':'Link copied','Код скопирован':'Code copied','Не хватает монет':'Not enough coins'};\nconst ENK=Object.keys(EN).sort((a,b)=>b.length-a.length),CYR=/[А-Яа-яЁё]/;\nfunction trT(s){let o=s;for(const k of ENK)if(o.indexOf(k)>=0)o=o.split(k).join(EN[k]);return o}\nfunction trNode(root){if(SET.lang!=='en'||!root)return;if(root.nodeType===3){if(CYR.test(root.nodeValue))root.nodeValue=trT(root.nodeValue);return}const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),a=[];let n;while(n=w.nextNode())if(CYR.test(n.nodeValue))a.push(n);a.forEach(n=>n.nodeValue=trT(n.nodeValue));if(root.querySelectorAll)root.querySelectorAll('[placeholder]').forEach(e=>{if(CYR.test(e.placeholder))e.placeholder=trT(e.placeholder)})}\nif(SET.lang==='en'){new MutationObserver(ms=>{for(const m of ms)m.addedNodes.forEach(trNode)}).observe(document.body,{childList:true,subtree:true});trNode(document.body)}\nfunction itemEl(it,o={}){const g=G(it.g),sk=it.skin,sn=S.meta.skins[sk].name;\n  return `\u003cdiv class=\"it r${o.r!=null?o.r:rar(it.v)} ${sk!='n'?'k-'+sk:''} ${o.sel&&S.sel.has(it.id)?'sel':''} ${o.cls||''}\" data-id=\"${it.id}\" style=\"${o.st||''}\">${sk=='rad'?'\u003cspan class=\"tag\">☢️\u003c/span>':''}\u003cdiv class=\"e\">${g[1]}\u003c/div>\u003cdiv class=\"n\">${esc(g[0])}\u003c/div>\u003cdiv class=\"v\">${sn?esc(sn)+' · ':''}${fmt(it.v)}\u003c/div>\u003c/div>`}\nconst TABS=[['games','🎮','Игры'],['friends','🤝','С друзьями'],['tap','🪙','Клик'],['tasks','📅','Задания'],['me','👤','Профиль']];\nfunction buildNav(){const n=$('#nav');TABS.forEach(t=>{const b=document.createElement('button');b.dataset.t=t[0];b.innerHTML=`\u003cb>${t[1]}\u003c/b>${t[2]}`;b.onclick=()=>go(t[0]);n.appendChild(b)})}\nfunction moveInd(){const i=TABS.findIndex(t=>t[0]===S.tab),n=$('#nav'),ind=$('#ind'),w=(n.clientWidth-12)/TABS.length;\n  ind.style.opacity=i\u003c0?0:1;if(i>=0){ind.style.width=w+'px';ind.style.left=(6+i*w)+'px'}\n  n.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.t===S.tab));\n  n.querySelectorAll('.dot').forEach(d=>d.remove());if(S.tradesIn){const b=n.querySelector('[data-t=inv]');const d=document.createElement('span');d.className='dot';d.textContent=S.tradesIn;b.appendChild(d)}}\nconst T={};\nfunction stopTimers(){holdOff();clearTimeout(T.iceT);T.ice=false;clearTimeout(T.xoT);T.xo=false;clearTimeout(T.crash);clearTimeout(T.chat);clearTimeout(T.rmT);T.rmT=null;T.rmOn=false;clearInterval(T.rmI);cancelAnimationFrame(T.raf);T.crash=T.chat=null;T.cr=null;T.polling=0;T.kb=0;T.rf=0}\nlet flushing=null,pend=0,gameView=null;\nasync function flushTaps(){if(!pend)return;const n=pend;pend=0;const r=await api('tap',{n,_q:1});if(r.u&&S.tab==='tap')updTap()}\nfunction go(t){flushTaps();stopTimers();meView=null;S.tab=t;S.sel.clear();S.sub='items';gameView=null;moveInd();hap();render()}\nfunction render(){stopTimers();const m=$('#main');m.scrollTop=0;clearAct();({games:vGames,friends:vFriends,cases:vCases,tap:vTap,inv:vInv,chat:vChat,me:vMe,tasks:vTasks})[S.tab](m)}\nfunction gv(v){gameView=v;render()}\nconst back=()=>`\u003cbutton class=\"btn gl sm\" onclick=\"gameView=null;render()\" style=\"margin-bottom:10px\">← Игры\u003c/button>`;\nfunction sheet(html,close=true){const l=$('#layer');l.innerHTML=`\u003cdiv class=\"sheet\">\u003cdiv id=\"sh\">${html}\u003c/div>\u003c/div>`;if(close)l.firstChild.onclick=e=>{if(e.target===l.firstChild)closeSheet()}}\nfunction closeSheet(){$('#layer').innerHTML=''}\nconst tm=ms=>{const s=Math.ceil(ms/1000),h=Math.floor(s/3600),mi=Math.floor(s%3600/60);return h?h+'ч '+mi+'м':mi+'м '+(s%60)+'с'};\nfunction copyTxt(t,msg){const ok=()=>toast(msg||'Скопировано');try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(ok,fb);return}}catch(e){}fb();\n  function fb(){try{const a=document.createElement('textarea');a.value=t;a.style.cssText='position:fixed;left:-999px;top:0;opacity:0';document.body.appendChild(a);a.focus();a.select();const r=document.execCommand('copy');a.remove();r?ok():toast(t)}catch(e){toast(t)}}}\n/* ---------- общие виджеты ---------- */\nlet LAST={slots:100,duck:100,mines:100,tower:100,x:100,crash:100,up:100,duel:500,ice:500};\nfunction betBox(id,val,title='Ставка'){return `\u003cdiv class=\"card\">\u003cdiv class=\"sub\" style=\"margin-bottom:6px\">${title}\u003c/div>\u003cinput type=\"number\" inputmode=\"numeric\" id=\"${id}\" value=\"${val}\">\u003cdiv class=\"chips\" style=\"margin-top:8px\">${[['100',100],['500',500],['1K',1000],['5K',5000],['½','h'],['×2','d'],['Макс','m']].concat(LASTB>=10?[['↺ '+fmt(LASTB),'p']]:[]).map(a=>`\u003cdiv class=\"chip\" data-b=\"${a[1]}\">${a[0]}\u003c/div>`).join('')}\u003c/div>\u003c/div>`}\nfunction bindBet(id,set){const i=$('#'+id);i.oninput=()=>set(+i.value||0);document.querySelectorAll('[data-b]').forEach(e=>e.onclick=()=>{let v=+i.value||0,k=e.dataset.b;v=k==='h'?Math.floor(v/2):k==='d'?v*2:k==='m'?S.u.coins:k==='p'?LASTB:+k;v=Math.max(10,Math.min(200000,Math.floor(v),Math.max(10,S.u.coins)));i.value=v;set(v);hap()})}\nconst getBet=id=>Math.floor(+$('#'+id).value||0);\n/* ---------- колесо ---------- */\nfunction arc(cx,cy,r,a0,a1){const p=a=>[cx+r*Math.sin(a*Math.PI/180),cy-r*Math.cos(a*Math.PI/180)];const[x0,y0]=p(a0),[x1,y1]=p(a1);return `M${cx} ${cy}L${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${a1-a0>180?1:0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}Z`}\nconst ring=(r0,r1,a0,a1)=>{const P=(r,a)=>[(100+r*Math.sin(a*Math.PI/180)).toFixed(2),(100-r*Math.cos(a*Math.PI/180)).toFixed(2)],L=a1-a0>180?1:0,A=P(r1,a0),B=P(r1,a1),C=P(r0,a1),D=P(r0,a0);return `M${A[0]} ${A[1]}A${r1} ${r1} 0 ${L} 1 ${B[0]} ${B[1]}L${C[0]} ${C[1]}A${r0} ${r0} 0 ${L} 0 ${D[0]} ${D[1]}Z`};\nfunction wheelSvg(segs){let b='';for(let i=0;i\u003c32;i++){const a=i*360/32*Math.PI/180;b+=`\u003ccircle cx=\"${(100+96.8*Math.sin(a)).toFixed(1)}\" cy=\"${(100-96.8*Math.cos(a)).toFixed(1)}\" r=\"1.7\" fill=\"${i%2?'#7fd2ff':'#fff3b0'}\"/>`}\n  return `\u003csvg viewBox=\"0 0 200 200\">\u003cdefs>\u003clinearGradient id=\"wsh\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\u003cstop offset=\"0\" stop-color=\"#fff\" stop-opacity=\".4\"/>\u003cstop offset=\".5\" stop-color=\"#fff\" stop-opacity=\"0\"/>\u003cstop offset=\"1\" stop-color=\"#000\" stop-opacity=\".3\"/>\u003c/linearGradient>\u003c/defs>\n  \u003ccircle cx=\"100\" cy=\"100\" r=\"99.5\" fill=\"#050b1e\" stroke=\"#2d56c9\" stroke-width=\"1\"/>\u003ccircle cx=\"100\" cy=\"100\" r=\"95.6\" fill=\"none\" stroke=\"rgba(120,170,255,.25)\" stroke-width=\"1\"/>${b}\n  ${segs.map(s=>`\u003cpath d=\"${ring(58,94,s.a0,s.a1)}\" fill=\"${s.c}\" stroke=\"rgba(4,8,20,.95)\" stroke-width=\"1.1\"/>\u003cpath d=\"${ring(58,94,s.a0,s.a1)}\" fill=\"url(#wsh)\"/>${s.t?`\u003ctext transform=\"rotate(${((s.a0+s.a1)/2).toFixed(1)} 100 100)\" x=\"100\" y=\"31\" text-anchor=\"middle\" font-size=\"9\" font-weight=\"900\" fill=\"#fff\" stroke=\"rgba(0,0,20,.5)\" stroke-width=\".4\">${s.t}\u003c/text>`:''}`).join('')}\n  \u003ccircle cx=\"100\" cy=\"100\" r=\"57\" fill=\"#070d22\" stroke=\"#2d56c9\" stroke-width=\"2\"/>\u003ccircle cx=\"100\" cy=\"100\" r=\"50\" fill=\"none\" stroke=\"rgba(255,255,255,.1)\"/>\u003c/svg>`}\nlet ARR=0;\nfunction spinArrow(el,target,ms=4200){const cur=ARR%360;let d=((target-cur)%360+360)%360;ARR+=360*5+d;el.style.transition=`transform ${ms}ms cubic-bezier(.08,.7,.12,1)`;el.style.transform=`rotate(${ARR}deg)`;return sleep(ms+80)}\nfunction arrowHtml(){return `\u003cdiv class=\"arrow\" id=\"arr\">\u003ci>\u003c/i>\u003cb>\u003c/b>\u003c/div>`}\nfunction resetArrow(){const a=$('#arr');if(a){a.style.transition='none';ARR=ARR%360;a.style.transform=`rotate(${ARR}deg)`}}\n/* ---------- игры: хаб ---------- */\nfunction vGames(m){\n  if(gameView){return({crash:vCrash,mines:vMines,tower:vTower,x:vX,up:vUp,duel:vDuel,battle:vBattle,top:vTop,ice:vIce,trade:vTrade,coin:vCoin,hilo:vHilo,wheel:vWheel,slots:vSlots,duck:vDuck})[gameView](m)}\n  m.innerHTML=`\u003cdiv class=\"page\">${bnr()}\u003ch2>Игры\u003c/h2>\u003cdiv class=\"tiles\">\n  \u003cdiv class=\"tile w\" data-g=\"crash\">\u003cdiv class=\"e\">🚀\u003c/div>\u003cdiv>\u003cb style=\"margin:0\">Краш\u003c/b>\u003cdiv class=\"sub\">Ракета взлетает, забери до взрыва · онлайн\u003c/div>\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile w\" data-g=\"cases\">\u003cdiv class=\"e\">📦\u003c/div>\u003cdiv>\u003cb style=\"margin:0\">Кейсы\u003c/b>\u003cdiv class=\"sub\">${S.meta.cases.length-1} кейсов с подарками · ежедневный бесплатно\u003c/div>\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile\" data-g=\"mines\">\u003cdiv class=\"e\">💣\u003c/div>\u003cb>Мины\u003c/b>\u003cdiv class=\"sub\">Открывай клетки\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile\" data-g=\"tower\">\u003cdiv class=\"e\">🗼\u003c/div>\u003cb>Башня\u003c/b>\u003cdiv class=\"sub\">Поднимайся выше\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile\" data-g=\"x\">\u003cdiv class=\"e\">🎯\u003c/div>\u003cb>Иксы\u003c/b>\u003cdiv class=\"sub\">Онлайн-колесо x2–x50\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile\" data-g=\"up\">\u003cdiv class=\"e\">⚡\u003c/div>\u003cb>Апгрейд\u003c/b>\u003cdiv class=\"sub\">Шанс на колесе\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile\" data-g=\"coin\">\u003cdiv class=\"e\">🪙\u003c/div>\u003cb>Монетка\u003c/b>\u003cdiv class=\"sub\">Орёл или решка ×1.94\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile\" data-g=\"hilo\">\u003cdiv class=\"e\">🃏\u003c/div>\u003cb>Карточки\u003c/b>\u003cdiv class=\"sub\">Выше или ниже\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile\" data-g=\"slots\">\u003cdiv class=\"e\">🎰\u003c/div>\u003cb>Слоты\u003c/b>\u003cdiv class=\"sub\">Три в ряд\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile\" data-g=\"duck\">\u003cdiv class=\"e\">🦆\u003c/div>\u003cb>Утка\u003c/b>\u003cdiv class=\"sub\">Прыгай по лужам\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile w\" data-g=\"wheel\">\u003cdiv class=\"e\">🎡\u003c/div>\u003cdiv>\u003cb style=\"margin:0\">Колесо удачи\u003c/b>\u003cdiv class=\"sub\">Бесплатно раз в день · до 50 000 🪙\u003c/div>\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile\" data-g=\"duel\">\u003cdiv class=\"e\">⚔️\u003c/div>\u003cb>Дуэли\u003c/b>\u003cdiv class=\"sub\">1 на 1 на монеты\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile\" data-g=\"battle\">\u003cdiv class=\"e\">🥊\u003c/div>\u003cb>Битвы кейсов\u003c/b>\u003cdiv class=\"sub\">Побеждает дороже\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile w\" data-g=\"ice\">\u003cdiv class=\"e\">🏒\u003c/div>\u003cdiv>\u003cb style=\"margin:0\">Айс-арена\u003c/b>\u003cdiv class=\"sub\">Общая арена · шайба выбирает победителя\u003c/div>\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile w\" data-g=\"trade\">\u003cdiv class=\"e\">🤝\u003c/div>\u003cdiv>\u003cb style=\"margin:0\">Трейд\u003c/b>\u003cdiv class=\"sub\">Отправить монеты и подарки, обмен\u003c/div>\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile\" data-g=\"chat\">\u003cdiv class=\"e\">💬\u003c/div>\u003cb>Общий чат\u003c/b>\u003cdiv class=\"sub\">Вызовы и общение\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile\" data-g=\"inv\">\u003cdiv class=\"e\">🎒\u003c/div>\u003cb>Склад\u003c/b>\u003cdiv class=\"sub\">Подарки и обмены\u003c/div>\u003c/div>\n  \u003cdiv class=\"tile w\" data-g=\"top\">\u003cdiv class=\"e\">🏆\u003c/div>\u003cdiv>\u003cb style=\"margin:0\">Топ игроков\u003c/b>\u003cdiv class=\"sub\">За день, неделю, месяц и всё время\u003c/div>\u003c/div>\u003c/div>\u003c/div>\n  \u003cdiv class=\"sub\" style=\"text-align:center;margin-top:14px\">Игровые монеты нельзя купить или вывести. Это просто игра.\u003c/div>\u003c/div>`;\n  m.querySelectorAll('[data-g]').forEach(e=>e.onclick=()=>{hap();const g=e.dataset.g;if(g==='chat'||g==='inv'||g==='cases')go(g);else gv(g)})}\n/* ---------- КРАШ ---------- */\nconst C={d:null,off:0,me:null,disp:1,boom:0,fin:null};\nfunction vCrash(m){\n  C.d=null;C.me=null;C.fin=null;\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003cdiv class=\"hist\" id=\"ch\">\u003c/div>\u003ccanvas class=\"cv\" id=\"cv\" width=\"700\" height=\"460\">\u003c/canvas>\n  \u003cdiv class=\"card\" style=\"margin-top:12px\" id=\"cb\">\u003c/div>\n  \u003cdiv class=\"card\">\u003ch3>Игроки раунда\u003c/h3>\u003cdiv id=\"cr\">\u003cdiv class=\"sub\">Загрузка…\u003c/div>\u003c/div>\u003c/div>\u003c/div>`;\n  T.cr=true;T.ep=(T.ep||0)+1;T.polling=0;poll();drawLoop()}\nasync function poll(){if(!T.cr||T.polling)return;clearTimeout(T.crash);const ep=T.ep;T.polling=1;const r=await api('crash',{_q:1});T.polling=0;if(!T.cr||T.ep!==ep)return;\n  if(r.round){const first=!C.d;C.d=r;C.off=r.now-Date.now();C.me=r.me;if(r.phase!=='crashed')C.fin=null;else C.fin=r.x;renderCrashUi(first)}\n  const ph=C.d?C.d.phase:'bet';T.crash=setTimeout(poll,ph==='fly'?650:ph==='crashed'?1000:1400)}\nconst crA=()=>C.d?C.d.a:.05,crB=()=>C.d?C.d.b:.012;\nconst crLn=ms=>{const t=Math.max(0,ms)/1000;return crA()*t+crB()*t*t};\nconst crInv=L=>(-crA()+Math.sqrt(crA()*crA()+4*crB()*L))/(2*crB());\nfunction crNow(){return Date.now()+C.off}\nfunction crPhase(){const d=C.d;if(!d)return{p:'load'};const n=crNow();\n  if(d.phase==='crashed')return{p:'crashed',x:d.x,next:Math.max(0,d.now+d.nextIn-n)};\n  if(n\u003cd.flyStart)return{p:'bet',left:d.flyStart-n};\n  return{p:'fly',m:Math.floor(Math.exp(crLn(n-d.flyStart))*100)/100}}\nfunction renderCrashUi(){const d=C.d;if(!d||!$('#cb'))return;\n  $('#ch').innerHTML=d.hist.map(x=>`\u003cspan class=\"${x\u003c2?'h0':x\u003c10?'h1':x\u003c50?'h2':'h3'}\">${x.toFixed(2)}x\u003c/span>`).join('')||'\u003cspan>нет игр\u003c/span>';\n  const me=C.me,ph=crPhase();\n  let btn='';\n  if(ph.p==='bet'&&!me)btn=`\u003cbutton class=\"btn\" id=\"cbb\">Поставить\u003c/button>`;\n  else if(ph.p==='bet'&&me)btn=`\u003cbutton class=\"btn dis\">Ставка ${full(me.bet)} принята ✓\u003c/button>`;\n  else if(ph.p==='fly'&&me&&!me.cash)btn=`\u003cbutton class=\"btn ok\" id=\"ccc\">Забрать\u003c/button>`;\n  else if(me&&me.cash)btn=`\u003cbutton class=\"btn dis\">Забрал ×${me.cash.toFixed(2)} · +${full(me.pay)}\u003c/button>`;\n  else btn=`\u003cbutton class=\"btn dis\">Жди следующий раунд\u003c/button>`;\n  if(!$('#cbet')||$('#cb').dataset.sig!==(me?'m':'n')){$('#cb').dataset.sig=me?'m':'n';\n    $('#cb').innerHTML=(me?'':`\u003cdiv class=\"sub\" style=\"margin-bottom:6px\">Ставка · авто-вывод (необязательно)\u003c/div>\u003cdiv class=\"two\">\u003cinput type=\"number\" inputmode=\"numeric\" id=\"cbet\" value=\"${LAST.crash}\">\u003cinput type=\"number\" inputmode=\"decimal\" id=\"cauto\" placeholder=\"Авто ×\" step=\"0.1\">\u003c/div>\u003cdiv class=\"chips\" style=\"margin:8px 0\">${[['100',100],['500',500],['1K',1000],['5K',5000],['½','h'],['×2','d'],['Макс','m']].map(a=>`\u003cdiv class=\"chip\" data-b=\"${a[1]}\">${a[0]}\u003c/div>`).join('')}\u003c/div>`)+`\u003cdiv id=\"cbtn\">${btn}\u003c/div>`;\n    if(!me)bindBet('cbet',v=>LAST.crash=v)}\n  else $('#cbtn').innerHTML=btn;\n  const bb=$('#cbb');if(bb)bb.onclick=async()=>{const bet=getBet('cbet'),auto=+($('#cauto').value||0);const r=await api('crash_bet',{bet,auto});if(r.me){C.me=r.me;hap('medium');renderCrashUi()}};\n  const cc=$('#ccc');if(cc)cc.onclick=async()=>{const r=await api('crash_cash');if(r.m){C.me={...C.me,cash:r.m,pay:r.pay};hapN('success');toast('+'+full(r.pay)+' 🪙 · ×'+r.m.toFixed(2));renderCrashUi()}else poll()};\n  $('#cr').innerHTML=d.players.length?d.players.map(p=>`\u003cdiv class=\"rost ${p.id===S.u.id?'me':''}\">\u003cspan class=\"sp\">${esc(p.n)}\u003c/span>\u003cspan>${fmt(p.b)} 🪙\u003c/span>\u003cspan style=\"width:96px;text-align:right\">${p.c?`\u003cb class=\"win\">×${p.c.toFixed(2)} +${fmt(p.p)}\u003c/b>`:(d.phase==='crashed'?'\u003cspan class=\"lose\">−'+fmt(p.b)+'\u003c/span>':'\u003cspan class=\"sub\">в игре\u003c/span>')}\u003c/span>\u003c/div>`).join(''):'\u003cdiv class=\"sub\">Пока никто не поставил\u003c/div>'}\nfunction drawLoop(){const cv=$('#cv');if(!cv)return;const g=cv.getContext('2d'),W=cv.width,H=cv.height;\n  const f=()=>{if(!$('#cv')||!T.cr)return;g.clearRect(0,0,W,H);const ph=crPhase();let m=1,txt='',sub='',boom=false;\n    if(ph.p==='load'){txt='…'}\n    else if(ph.p==='bet'){txt=(ph.left/1000).toFixed(1)+'с';sub='Принимаем ставки';\n      if(ph.left\u003c80&&!T.kb){T.kb=1;setTimeout(()=>{T.kb=0;poll()},60)}}\n    else if(ph.p==='fly'){m=ph.m;txt='×'+m.toFixed(2)}\n    else{m=ph.x;txt='×'+ph.x.toFixed(2);sub='Взрыв! Следующий раунд через '+Math.ceil(ph.next/1000)+'с';boom=true;if(ph.next\u003c50&&!T.rf){T.rf=1;setTimeout(()=>{T.rf=0;poll()},80)}}\n    // фон и звёзды\n    const bg=g.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#0d0a2a');bg.addColorStop(1,'#1b0f3d');g.fillStyle=bg;g.fillRect(0,0,W,H);\n    for(let q=0;q\u003c26;q++){const sx=(q*137.5)%W,sy=(q*71.3)%H;g.fillStyle='rgba(255,255,255,'+(.15+.25*((q*7)%5)/5)+')';g.fillRect(sx,sy,2,2)}\n    {const tt=Date.now()/1000;for(let q=0;q\u003c40;q++){const sp=14+(q%5)*9,x=((q*97.3+Math.sin(tt*.7+q)*14)%W+W)%W,y=((q*53.7+tt*sp)%(H+8))-4;g.fillStyle='rgba(255,255,255,'+(.35+.4*((q*3)%4)/4)+')';g.beginPath();g.arc(x,y,1+(q%3)*.7,0,6.3);g.fill()}}\n    g.strokeStyle='rgba(255,255,255,.07)';g.lineWidth=1;for(let i=1;i\u003c5;i++){g.beginPath();g.moveTo(0,H*i/5);g.lineTo(W,H*i/5);g.stroke()}\n    // кривая: сначала медленно, потом всё быстрее\n    const lnM=Math.log(Math.max(1,m)),tNow=m>1?crInv(lnM):0,tmax=Math.max(12,tNow*1.12),lmax=Math.max(Math.log(3),lnM*1.15);\n    const px=t=>46+(W-110)*Math.min(1,t/tmax),py=l=>H-34-(H-90)*Math.min(1,l/lmax),lnAt=t=>crA()*t+crB()*t*t;\n    const col=boom?'#ff5a6a':m>=10?'#ffd166':m>=2?'#7cf0b0':'#27d3ff';\n    if(ph.p==='fly'||ph.p==='crashed'){\n      g.beginPath();g.moveTo(px(0),py(0));const stp=Math.max(tNow/70,.01);for(let t=stp;t\u003c=tNow;t+=stp)g.lineTo(px(t),py(lnAt(t)));g.lineTo(px(tNow),py(lnM));\n      const ex=px(tNow),ey=py(lnM);g.lineWidth=6;g.lineCap='round';g.strokeStyle=col;g.shadowColor=col;g.shadowBlur=22;g.stroke();g.shadowBlur=0;\n      g.lineTo(ex,H-34);g.lineTo(px(0),H-34);g.closePath();const gr=g.createLinearGradient(0,ey,0,H);gr.addColorStop(0,col+'55');gr.addColorStop(1,col+'00');g.fillStyle=gr;g.fill();\n      const t2=Math.max(0,tNow-.4),ang=Math.atan2(py(lnAt(tNow))-py(lnAt(t2)),px(tNow)-px(t2));\n      g.save();g.translate(ex,ey);g.rotate(boom?0:ang+Math.PI/4);g.font='54px serif';g.textAlign='center';g.textBaseline='middle';\n      if(!boom){const fl=10+Math.random()*10;g.fillStyle='rgba(255,170,40,.9)';g.beginPath();g.ellipse(-22,22,7,fl,Math.PI/4,0,7);g.fill()}\n      g.fillText(boom?'💥':'🚀',0,0);g.restore();g.textBaseline='alphabetic'}\n    else{g.save();g.translate(px(0)+6,py(0)-8);g.rotate(Math.PI/4*.0);g.font='54px serif';g.textAlign='center';g.fillText('🚀',0,0);g.restore()}\n    g.fillStyle=boom?'#ff5a6a':'#fff';g.font='900 76px Rubik,system-ui,sans-serif';g.textAlign='center';g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=14;g.fillText(txt,W/2,H/2-6);g.shadowBlur=0;\n    if(sub){g.font='600 26px -apple-system,system-ui,sans-serif';g.fillStyle='rgba(255,255,255,.7)';g.fillText(sub,W/2,H/2+36)}\n    if(ph.p==='fly'&&C.me&&!C.me.cash){const cc=$('#ccc');if(cc)cc.textContent='Забрать +'+full(C.me.bet*m)+' 🪙 (×'+m.toFixed(2)+')'}\n    if(ph.p==='fly'&&hapT\u003cDate.now()-350){hapT=Date.now();hap('light')}\n    T.raf=requestAnimationFrame(f)};f()}\nlet hapT=0;\n/* ---------- МИНЫ ---------- */\nlet mM=3;\nfunction vMines(m){const mg=S.mines;\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003ch2>💣 Мины\u003c/h2>\n  ${mg?'':betBox('bet',LAST.mines)+`\u003cdiv class=\"card\">\u003cdiv class=\"sub\" style=\"margin-bottom:8px\">Количество мин\u003c/div>\u003cdiv class=\"step\">\u003cbutton id=\"mm1\">−\u003c/button>\u003cb id=\"mv\">${mM}\u003c/b>\u003cbutton id=\"mm2\">+\u003c/button>\u003c/div>\u003cdiv class=\"chips\" style=\"margin-top:10px\">${[1,3,5,10,20,24].map(n=>`\u003cdiv class=\"chip ${n==mM?'on':''}\" data-m=\"${n}\">${n}\u003c/div>`).join('')}\u003c/div>\u003c/div>`}\n  \u003cdiv class=\"row\" style=\"margin-bottom:12px\">\u003cbutton class=\"btn gl sm\" id=\"rnd\" style=\"${mg?'':'display:none'}\">🎲 Случайная\u003c/button>\u003cbutton class=\"btn ${mg?(mg.rev.length?'ok':'dis'):''}\" id=\"mgo\">${mg?'Забрать '+full(Math.floor(mg.bet*mg.mult)):'Начать игру'}\u003c/button>\u003c/div>\n  \u003cdiv class=\"card\">\u003cdiv class=\"big\" id=\"mm\">${mg?'×'+mg.mult.toFixed(2):'×1.00'}\u003c/div>\u003cdiv class=\"sub\" style=\"text-align:center;margin-bottom:10px\" id=\"mi\">${mg?infoMines():'Выбери ставку и мины'}\u003c/div>\n  \u003cdiv class=\"mg\" id=\"mgd\">${Array.from({length:25},(_,i)=>`\u003cbutton class=\"mc ${mg&&mg.rev.includes(i)?'s':''}\" data-i=\"${i}\">${mg&&mg.rev.includes(i)?'💎':''}\u003c/button>`).join('')}\u003c/div>\u003c/div>\n  \u003c/div>`;\n  if(!mg){bindBet('bet',v=>LAST.mines=v);const setM=n=>{mM=Math.max(1,Math.min(24,n));$('#mv').textContent=mM;document.querySelectorAll('[data-m]').forEach(c=>c.classList.toggle('on',+c.dataset.m===mM));hap()};$('#mm1').onclick=()=>setM(mM-1);$('#mm2').onclick=()=>setM(mM+1);document.querySelectorAll('[data-m]').forEach(e=>e.onclick=()=>setM(+e.dataset.m))}\n  $('#mgo').onclick=async()=>{if(!S.mines){const bet=getBet('bet');const r=await api('mines_start',{bet,m:mM});if(!r.err){S.mines=r.mines;hap('medium');vMines($('#main'))}}\n    else{const r=await api('mines_cash');if(!r.err){hapN('success');S.mines=null;reveal(r.mines,r.rev);$('#mm').textContent='+'+full(r.win)+' 🪙';$('#mi').textContent='Забрал ×'+r.mult.toFixed(2);endBtn()}}};\n  $('#rnd').onclick=()=>{const free=[...document.querySelectorAll('.mc')].filter(b=>!b.classList.contains('s'));if(free.length)free[Math.floor(Math.random()*free.length)].click()};\n  document.querySelectorAll('.mc').forEach(b=>b.onclick=async()=>{if(!S.mines||b.classList.contains('s'))return;const r=await api('mines_pick',{i:+b.dataset.i});if(r.err){if(r.err==='Нет активной игры'){S.mines=null;vMines($('#main'))}return}\n    if(r.boom){hapN('error');S.mines=null;b.className='mc b';b.textContent='💥';reveal(r.mines,r.rev,b);$('#mm').textContent='−'+full(r.lost);$('#mi').textContent='Мина! Попробуй ещё';endBtn()}\n    else if(r.done){hapN('success');S.mines=null;b.className='mc s';b.textContent='💎';$('#mm').textContent='+'+full(r.win)+' 🪙';$('#mi').textContent='Все клетки открыты!';reveal(r.mines,r.rev);endBtn()}\n    else{hap('medium');b.className='mc s';b.textContent='💎';S.mines.rev=r.rev;S.mines.mult=r.mult;$('#mm').textContent='×'+r.mult.toFixed(2);$('#mi').textContent=infoMines(r.next);$('#mgo').textContent='Забрать '+full(Math.floor(S.mines.bet*r.mult));$('#mgo').className='btn ok'}})}\nfunction infoMines(next){const g=S.mines;return `Ставка ${full(g.bet)} · мин ${g.m}`+(next?` · следующая ×${next.toFixed(2)}`:'')}\nfunction reveal(mines,rev,skip){document.querySelectorAll('.mc').forEach(b=>{const i=+b.dataset.i;if(b===skip)return;if(mines.includes(i)){b.className='mc b g';b.textContent='💣'}else if(!rev.includes(i)){b.className='mc g'}});const r=$('#rnd');if(r)r.style.display='none'}\nfunction endBtn(){const b=$('#mgo');b.className='btn';b.textContent='Новая игра';b.onclick=()=>vMines($('#main'))}\n/* ---------- БАШНЯ ---------- */\nlet tRisk=1;const TW=[{rows:10,mines:1,n:'Низкий'},{rows:8,mines:2,n:'Средний'},{rows:5,mines:3,n:'Высокий'}];\nconst twMult=(r,k)=>k===0?1:Math.floor(Math.min(1000,.97*Math.pow(4/(4-TW[r].mines),k))*100)/100;\nfunction vTower(m){const tw=S.tower,risk=tw?tw.risk:tRisk,R=TW[risk].rows,picks=tw?tw.picks:[];\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003ch2>🗼 Башня\u003c/h2>\n  ${tw?'':betBox('bet',LAST.tower)+`\u003cdiv class=\"card\">\u003cdiv class=\"sub\" style=\"margin-bottom:8px\">Риск (мин в ряду из 4)\u003c/div>\u003cdiv class=\"seg\" style=\"margin:0\">${TW.map((t,i)=>`\u003cbutton data-r=\"${i}\" class=\"${i==tRisk?'on':''}\">${t.n} · ${t.mines}\u003c/button>`).join('')}\u003c/div>\u003c/div>`}\n  \u003cdiv style=\"margin-bottom:12px\">\u003cbutton class=\"btn ${tw?(picks.length?'ok':'dis'):''}\" id=\"tgo\">${tw?'Забрать '+full(Math.floor(tw.bet*tw.mult)):'Начать игру'}\u003c/button>\u003c/div>\n  \u003cdiv class=\"card\">\u003cdiv class=\"big\" id=\"tm\">${tw?'×'+tw.mult.toFixed(2):'×1.00'}\u003c/div>\u003cdiv class=\"sub\" style=\"text-align:center;margin-bottom:10px\" id=\"ti\">${tw?`Ставка ${full(tw.bet)} · следующий ряд ×${twMult(risk,picks.length+1).toFixed(2)}`:'Выбери ставку и риск'}\u003c/div>\n  \u003cdiv class=\"tw\" id=\"twd\">${Array.from({length:R},(_,k)=>R-1-k).map(r=>`\u003cdiv class=\"twr ${tw&&r===picks.length?'cur':''} ${r\u003cpicks.length?'done':''}\" data-r=\"${r}\">\u003cdiv class=\"m\">×${twMult(risk,r+1).toFixed(2)}\u003c/div>\u003cdiv class=\"cells\">${[0,1,2,3].map(c=>`\u003cbutton class=\"tc ${r\u003cpicks.length&&picks[r]===c?'s':''}\" data-c=\"${c}\">${r\u003cpicks.length&&picks[r]===c?'💎':''}\u003c/button>`).join('')}\u003c/div>\u003c/div>`).join('')}\u003c/div>\u003c/div>\n  \u003c/div>`;\n  if(!tw){bindBet('bet',v=>LAST.tower=v);document.querySelectorAll('[data-r].on,.seg [data-r]').forEach(e=>e.onclick=()=>{tRisk=+e.dataset.r;vTower($('#main'))})}\n  const endT=(res)=>{S.tower=null;const b=$('#tgo');b.className='btn';b.textContent='Новая игра';b.onclick=()=>vTower($('#main'));document.querySelectorAll('.twr').forEach(w=>w.classList.remove('cur'))};\n  $('#tgo').onclick=async()=>{if(!S.tower){const r=await api('tower_start',{bet:getBet('bet'),risk:tRisk});if(!r.err){S.tower=r.tower;S.tower.mult=1;hap('medium');vTower($('#main'))}}\n    else{const r=await api('tower_cash');if(!r.err){hapN('success');$('#tm').textContent='+'+full(r.win)+' 🪙';$('#ti').textContent='Забрал ×'+r.mult.toFixed(2);showMines(r.rows);endT()}}};\n  document.querySelectorAll('.tc').forEach(b=>b.onclick=async()=>{const tw2=S.tower;if(!tw2)return;const row=+b.closest('.twr').dataset.r;if(row!==tw2.picks.length)return;\n    const r=await api('tower_pick',{i:+b.dataset.c});if(r.err){if(r.err==='Нет активной игры'){S.tower=null;vTower($('#main'))}return}\n    if(r.boom){hapN('error');b.className='tc b';b.textContent='💥';showMines(r.rows,b);$('#tm').textContent='−'+full(r.lost);$('#ti').textContent='Мина! Попробуй ещё';endT()}\n    else{hap('medium');b.className='tc s';b.textContent='💎';tw2.picks=r.picks;tw2.mult=r.mult;\n      if(r.done){hapN('success');$('#tm').textContent='+'+full(r.win)+' 🪙';$('#ti').textContent='Вершина! ×'+r.mult.toFixed(2);endT()}\n      else{$('#tm').textContent='×'+r.mult.toFixed(2);$('#ti').textContent=`Ставка ${full(tw2.bet)} · следующий ряд ×${r.next.toFixed(2)}`;$('#tgo').textContent='Забрать '+full(Math.floor(tw2.bet*r.mult));$('#tgo').className='btn ok';\n        document.querySelectorAll('.twr').forEach(w=>{const rr=+w.dataset.r;w.classList.toggle('cur',rr===r.picks.length);w.classList.toggle('done',rr\u003cr.picks.length)})}}})}\nfunction showMines(rows,skip){document.querySelectorAll('.twr').forEach(w=>{const r=+w.dataset.r;w.querySelectorAll('.tc').forEach(c=>{if(c===skip)return;const i=+c.dataset.c;if(rows[r]&&rows[r].includes(i)){if(!c.classList.contains('s')){c.className='tc b g';c.textContent='💣'}}})})}\n/* ---------- ИКСЫ (онлайн) ---------- */\nconst XC={0:'#475569',2:'#3b82f6',3:'#a855f7',10:'#f59e0b',50:'#ef4444'};\nfunction xSlices(){const cnt={2:19,3:13,10:4,50:1,0:3},keys=Object.keys(cnt).map(Number),items=[];keys.forEach(k=>{for(let i=0;i\u003ccnt[k];i++)items.push({o:k,s:(i+.5)/cnt[k]})});items.sort((a,b)=>a.s-b.s||a.o-b.o);return items.map((s,i)=>({o:s.o,a0:i*9,a1:(i+1)*9,c:XC[s.o]}))}\nconst XX={d:null,off:0,sl:null,fb:0};\nfunction vX(m){XX.sl=xSlices();XX.d=null;XX.fb=0;\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003cdiv class=\"row\" style=\"margin-bottom:6px\">\u003ch2 class=\"sp\" style=\"margin:0\">🎯 Иксы онлайн\u003c/h2>\u003cspan class=\"pl2\" id=\"xst\">…\u003c/span>\u003c/div>\u003cdiv class=\"hist\" id=\"xh\">\u003c/div>\n  \u003cdiv class=\"wheelw\" style=\"width:290px;height:290px;--r:136px;margin:6px auto 0\">${wheelSvg(XX.sl)}\u003cdiv class=\"wcen\">\u003cspan id=\"xr\" style=\"font-size:34px\">?\u003c/span>\u003c/div>${arrowHtml()}\u003c/div>\n  \u003cdiv class=\"sub\" style=\"text-align:center;min-height:20px;margin-top:6px\" id=\"xi\">\u003c/div>\n  ${betBox('bet',LAST.x,'Сумма ставки')}\n  \u003cdiv class=\"xg\" id=\"xg\">${S.meta.xs.map(x=>`\u003cbutton class=\"xbt\" data-x=\"${x}\" style=\"--c:${XC[x]}\">\u003cb>x${x}\u003c/b>\u003csmall>шанс ${(97/x).toFixed(1).replace(/\\.0$/,'')}%\u003c/small>\u003cspan class=\"tot\" id=\"xt${x}\">ставки: 0\u003c/span>\u003cspan class=\"mi\" id=\"xm${x}\">\u003c/span>\u003c/button>`).join('')}\u003c/div>\n  \u003cdiv class=\"sub\" style=\"text-align:center;margin:8px 0\">Нажми на икс, чтобы поставить. Выпал твой икс — получишь ставку × икс. Можно ставить на несколько иксов.\u003c/div>\n  \u003cdiv class=\"card\">\u003ch3>Ставки игроков\u003c/h3>\u003cdiv id=\"xp\">\u003c/div>\u003c/div>\u003c/div>`;\n  bindBet('bet',v=>LAST.x=v);\n  document.querySelectorAll('.xbt').forEach(b=>b.onclick=async()=>{if(xPhase().p!=='bet'){toast('Ставки закрыты');return}const x=+b.dataset.x,bet=getBet('bet');const r=await api('xo_bet',{x,bet});if(r.ok){hap('medium');XX.d.mine[x]=(XX.d.mine[x]||0)+bet;XX.d.tot[x]=(XX.d.tot[x]||0)+bet;XX.d.players.unshift({n:S.u.name,x,b:bet,me:true});xRender()}});\n  T.xo=true;T.ep=(T.ep||0)+1;xPoll();xAnim()}\nfunction xPhase(){const d=XX.d;if(!d)return{p:'load'};const n=Date.now()+XX.off;if(n\u003cd.spinStart)return{p:'bet',left:d.spinStart-n};if(n\u003cd.endTs)return{p:'spin',s:(n-d.spinStart)/(d.endTs-d.spinStart)};return{p:'show'}}\nfunction xFinal(d){const c=XX.sl.filter(s=>s.o===d.res),sg=c[d.round%c.length];return 360*4+(sg.a0+sg.a1)/2}\nasync function xPoll(){if(!T.xo)return;const ep=T.ep;if(xPhase().p==='spin')holdOn();const r=await api('xo',{_q:1});if(!T.xo||T.ep!==ep)return;\n  if(r.round===undefined){T.xoT=setTimeout(xPoll,3000);return}\n  const nr=!XX.d||XX.d.round!==r.round;XX.d=r;XX.off=r.now-Date.now();if(nr)XX.fb=0;xRender();const ph=xPhase(),now=Date.now()+XX.off;if(ph.p==='spin')holdOn();else holdOff(600);\n  let nx=1500;if(ph.p==='bet')nx=Math.min(1500,Math.max(250,ph.left+150));else if(ph.p==='spin')nx=r.res==null?300:Math.max(400,r.endTs-now+250);else nx=Math.min(1500,Math.max(300,r.endTs+r.show-now+150));\n  T.xoT=setTimeout(xPoll,nx)}\nfunction xRender(){const d=XX.d;if(!d||!$('#xst'))return;const ph=xPhase();\n  $('#xh').innerHTML=d.hist.map(o=>`\u003cspan style=\"color:${XC[o]}\">${o?'x'+o:'мимо'}\u003c/span>`).join('')||'\u003cspan>нет игр\u003c/span>';\n  S.meta.xs.forEach(x=>{$('#xt'+x).textContent='ставки: '+fmt(d.tot[x]||0);$('#xm'+x).textContent=d.mine[x]?'твоя: '+fmt(d.mine[x]):''});\n  document.querySelectorAll('.xbt').forEach(b=>b.classList.toggle('dis',ph.p!=='bet'));\n  $('#xp').innerHTML=d.players.length?d.players.slice(0,40).map(p=>`\u003cdiv class=\"prow\">\u003cspan class=\"sp\">\u003cb>${p.me?'Ты':esc(p.n)}\u003c/b>\u003c/span>\u003cspan class=\"xtag\" style=\"background:${XC[p.x]}\">x${p.x}\u003c/span>\u003cb>${fmt(p.b)} 🪙\u003c/b>\u003c/div>`).join(''):'\u003cdiv class=\"sub\">Пока нет ставок\u003c/div>';\n  if(ph.p==='show'&&d.res!=null&&XX.fb!==d.round){XX.fb=d.round;const w=d.mine[d.res];$('#xr').textContent=d.res?'x'+d.res:'💨';$('#xr').style.color=XC[d.res];const my=Object.keys(d.mine).length;\n    $('#xi').innerHTML=w?`\u003cb class=\"win\">Выиграл +${full(w*d.res-w)} 🪙 · x${d.res}\u003c/b>`:my?`\u003cb class=\"lose\">Не повезло, выпало ${d.res?'x'+d.res:'мимо'}\u003c/b>`:`Выпало ${d.res?'x'+d.res:'мимо'}`;\n    if(my)hapN(w?'success':'error')}}\nfunction xAnim(){cancelAnimationFrame(T.raf);const f=()=>{if(!T.xo||!$('#arr'))return;const d=XX.d;if(d){const ph=xPhase(),ar=$('#arr');ar.style.transition='none';\n    const st=$('#xst');\n    if(ph.p==='bet'){ar.style.transform='rotate(0deg)';st.textContent='Ставки: '+Math.ceil(ph.left/1000)+' с';if(XX.shown!==d.round){XX.shown=d.round;$('#xr').textContent='?';$('#xr').style.color='';$('#xi').textContent=''}}\n    else if(ph.p==='spin'&&d.res!=null){const fin=xFinal(d),e=1-Math.pow(1-ph.s,3.2);ar.style.transform=`rotate(${fin*e}deg)`;st.textContent='Крутится…';if(Math.random()\u003c.1)hap('light')}\n    else if(ph.p==='spin'){st.textContent='Крутится…'}\n    else if(d.res!=null){ar.style.transform=`rotate(${xFinal(d)}deg)`;st.textContent=d.res?'Выпало x'+d.res:'Выпало мимо'}}\n    T.raf=requestAnimationFrame(f)};f()}\n/* ---------- АПГРЕЙД ---------- */\nlet uSel=null,uMode='item',uT={k:'x',x:2},uAmt='';\nfunction upBase(){if(uMode==='coins')return Math.max(0,+LAST.up||0);const it=S.inv.find(x=>x.id===uSel);return it?it.v:0}\nfunction upCalc(){const b=upBase();if(!b)return null;let tv=0,want=null;\n  if(uT.k==='x')tv=b*uT.x;else if(uT.k==='amt')tv=Math.floor(+uAmt||0);else{want=uT.g;tv=G(uT.g)[2]}\n  if(uMode==='item'&&want==null){let best=-1,bd=1e18;S.meta.gifts.forEach((g,i)=>{if(g[2]>b*1.05&&g[2]\u003c=b*50){const d=Math.abs(g[2]-tv);if(d\u003cbd){bd=d;best=i}}});if(best\u003c0)return{b,bad:'Нет подходящего приза'};want=best;tv=G(best)[2]}\n  if(!(tv>b*1.05))return{b,tv,bad:'Приз должен быть дороже'};if(tv>b*50)return{b,tv,bad:'Максимум ×50'};\n  return{b,tv,want,ch:Math.min(.9,.95*b/tv)}}\nfunction upWheel(c){const ch=c&&c.ch;return wheelSvg(ch?[{a0:-ch*180,a1:ch*180,c:'#22e07a'},{a0:ch*180,a1:360-ch*180,c:'#ff4d63'}]:[{a0:0,a1:359.9,c:'#334155'}])}\nfunction updUp(){const c=upCalc();$('#uws').innerHTML=upWheel(c);\n  $('#uc').innerHTML=`\u003cspan style=\"font-size:26px\">${c&&c.ch?(c.ch*100).toFixed(1)+'%':'—'}\u003c/span>`+(c&&c.want!=null&&uMode=='item'?`\u003cspan style=\"font-size:28px\">${G(c.want)[1]}\u003c/span>`:'');\n  $('#ui').innerHTML=!c?(uMode=='item'?'Выбери подарок ниже':'Введи ставку'):c.bad?`\u003cspan class=\"lose\">${c.bad}\u003c/span>`:(c.want!=null?esc(G(c.want)[0])+' · ':'Приз: ')+fmt(c.tv)+' 🪙';\n  const g=$('#go');if(g)g.classList.toggle('dis',!(c&&c.ch))}\nfunction upGiftSheet(){const b=upBase();if(!b){toast(uMode=='item'?'Сначала выбери свой подарок':'Сначала введи ставку');return}\n  const list=S.meta.gifts.map((g,i)=>({g,i})).filter(x=>x.g[2]>b*1.05&&x.g[2]\u003c=b*50).sort((a,c)=>a.g[2]-c.g[2]);\n  sheet(`\u003cdiv class=\"row\">\u003ch3 class=\"sp\" style=\"margin:0\">Желаемый приз\u003c/h3>\u003cbutton class=\"btn gl sm\" onclick=\"closeSheet()\">✕\u003c/button>\u003c/div>\u003cdiv class=\"sub\" style=\"margin:6px 0 10px\">Чем дороже приз, тем меньше шанс\u003c/div>${list.length?`\u003cdiv class=\"grid\">${list.map(x=>`\u003cdiv class=\"it r${rar(x.g[2])}\" data-gi=\"${x.i}\">\u003cdiv class=\"e\">${x.g[1]}\u003c/div>\u003cdiv class=\"n\">${esc(x.g[0])}\u003c/div>\u003cdiv class=\"v\">${fmt(x.g[2])} · ${(Math.min(.9,.95*b/x.g[2])*100).toFixed(1)}%\u003c/div>\u003c/div>`).join('')}\u003c/div>`:'\u003cdiv class=\"sub\">Нет подходящих призов\u003c/div>'}`);\n  document.querySelectorAll('[data-gi]').forEach(e=>e.onclick=()=>{uT={k:'gift',g:+e.dataset.gi};uAmt='';closeSheet();hap();const mm=$('#main'),sc=mm.scrollTop;vUp(mm);mm.scrollTop=sc})}\nfunction vUp(m){const inv=S.inv;\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003ch2>⚡ Апгрейд\u003c/h2>\u003cdiv class=\"seg\">\u003cbutton data-md=\"item\" class=\"${uMode=='item'?'on':''}\">Предмет\u003c/button>\u003cbutton data-md=\"coins\" class=\"${uMode=='coins'?'on':''}\">Монеты\u003c/button>\u003c/div>\n  \u003cdiv class=\"wheelw\" style=\"width:240px;height:240px;--r:113px\">\u003cdiv id=\"uws\" style=\"width:100%;height:100%\">\u003c/div>\u003cdiv class=\"wcen\" id=\"uc\">\u003c/div>${arrowHtml()}\u003c/div>\n  \u003cdiv class=\"sub\" style=\"text-align:center;margin-top:6px\" id=\"ui\">\u003c/div>\u003cdiv class=\"sub\" style=\"text-align:center;font-size:12px\">Возврат игрокам (RTP) 95% · шанс = 95% × ставка / приз\u003c/div>\n  ${uMode=='coins'?betBox('bet',LAST.up):''}\n  \u003cdiv class=\"card\" style=\"margin-top:12px\">\u003cdiv class=\"sub\" style=\"margin-bottom:8px\">Желаемый приз\u003c/div>\u003cdiv class=\"chips\">${UPXS.map(x=>`\u003cdiv class=\"chip ${uT.k=='x'&&uT.x==x?'on':''}\" data-x=\"${x}\">×${x}\u003c/div>`).join('')}\u003c/div>\n  \u003cdiv class=\"row\" style=\"margin-top:10px\">\u003cinput type=\"number\" inputmode=\"numeric\" id=\"uamt\" placeholder=\"Своя сумма 🪙\" value=\"${uT.k=='amt'?uAmt:''}\">\u003cbutton class=\"btn gl sm ${uT.k=='gift'?'on':''}\" id=\"upg\" style=\"white-space:nowrap\">🎁 ${uT.k=='gift'?esc(G(uT.g)[0]):'Подарок'}\u003c/button>\u003c/div>\u003c/div>\n  \u003cdiv class=\"sticky\">\u003cbutton class=\"btn\" id=\"go\">Улучшить\u003c/button>\u003c/div>\n  ${uMode=='item'?`\u003ch3 style=\"margin-top:16px\">Твои подарки\u003c/h3>${inv.length?`\u003cdiv class=\"grid\" id=\"ig\">${inv.map(it=>itemEl(it,{cls:it.id===uSel?'sel':''})).join('')}\u003c/div>`:'\u003cdiv class=\"sub\">Пока пусто. Открой кейс!\u003c/div>'}`:''}\u003c/div>`;\n  const re=()=>{const mm=$('#main'),sc=mm.scrollTop;vUp(mm);mm.scrollTop=sc};\n  document.querySelectorAll('[data-md]').forEach(e=>e.onclick=()=>{uMode=e.dataset.md;if(uT.k=='gift')uT={k:'x',x:2};re()});\n  document.querySelectorAll('.chip[data-x]').forEach(e=>e.onclick=()=>{uT={k:'x',x:+e.dataset.x};uAmt='';hap();re()});\n  $('#uamt').oninput=e=>{uAmt=e.target.value;uT={k:'amt'};document.querySelectorAll('.chip[data-x]').forEach(z=>z.classList.remove('on'));$('#upg').textContent='🎁 Подарок';updUp()};\n  $('#upg').onclick=upGiftSheet;\n  if(uMode=='coins')bindBet('bet',v=>{LAST.up=v;updUp()});\n  document.querySelectorAll('#ig .it').forEach(e=>e.onclick=()=>{uSel=+e.dataset.id;hap();re()});\n  updUp();\n  $('#go').onclick=async()=>{const c=upCalc();if(!c||!c.ch){if(c&&c.bad)toast(c.bad);return}$('#go').classList.add('dis');holdOn();\n    const bet=uMode=='coins'?getBet('bet'):0;\n    const r=uMode=='coins'?await api('upgrade_coins',{bet,...(uT.k=='gift'?{want:uT.g}:uT.k=='amt'?{target:c.tv}:{x:uT.x})}):await api('upgrade_item',{id:uSel,x:2,want:c.want});\n    if(r.err){$('#go').classList.remove('dis');holdOff();return}\n    const ch=r.chance,ang=r.win?(Math.random()-.5)*ch*180*1.7:(ch*180+6+Math.random()*(360-ch*360-12));\n    const tk=setInterval(()=>hap('light'),170);await spinArrow($('#arr'),(ang+360)%360);clearInterval(tk);holdOff();hapN(r.win?'success':'error');\n    if(uMode=='item'){const id=uSel;uSel=null;S.inv=S.inv.filter(x=>x.id!==id);if(r.got)S.inv.unshift(r.got);$('#ui').innerHTML=r.win?`\u003cb class=\"win\">Получилось! ${G(r.got.g)[1]} ${esc(G(r.got.g)[0])}\u003c/b>`:`\u003cb class=\"lose\">Не вышло, подарок сгорел\u003c/b>`}\n    else{if(r.got)S.inv.unshift(r.got);$('#ui').innerHTML=r.win?(r.got?`\u003cb class=\"win\">Получилось! ${G(r.got.g)[1]} ${esc(G(r.got.g)[0])}\u003c/b>`:`\u003cb class=\"win\">+${full(r.pay-bet)} 🪙\u003c/b>`):`\u003cb class=\"lose\">−${full(bet)} 🪙\u003c/b>`}\n    setTimeout(()=>{if(S.tab==='games'&&gameView==='up')re()},1800)}}\nconst UPXS=[1.5,2,3,5,10];\n/* ---------- ДУЭЛИ ---------- */\nasync function vDuel(m){\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003ch2>⚔️ Дуэли\u003c/h2>${betBox('bet',LAST.duel,'Ставка дуэли')}\n  \u003clabel class=\"chk\">\u003cinput type=\"checkbox\" id=\"dc\" checked> Показать вызов в общем чате\u003c/label>\u003cbutton class=\"btn\" id=\"dn\">Бросить вызов\u003c/button>\u003cdiv style=\"height:14px\">\u003c/div>\n  \u003cdiv class=\"card\">\u003ch3>Открытые дуэли\u003c/h3>\u003cdiv id=\"dl\">\u003cdiv class=\"sub\">Загрузка…\u003c/div>\u003c/div>\u003c/div>\u003cdiv class=\"card\">\u003ch3>Последние бои\u003c/h3>\u003cdiv id=\"dh\">\u003cdiv class=\"sub\">…\u003c/div>\u003c/div>\u003c/div>\u003c/div>`;\n  bindBet('bet',v=>LAST.duel=v);\n  $('#dn').onclick=async()=>{const r=await api('duel_create',{bet:getBet('bet'),chat:$('#dc').checked});if(r.id){hapN('success');toast('Вызов создан');duelShare(r.id);loadDuels()}};\n  loadDuels()}\nasync function loadDuels(){const r=await api('duel_list',{_q:1});if(!r.list||!$('#dl'))return;\n  $('#dl').innerHTML=r.list.length?r.list.map(d=>`\u003cdiv class=\"rost\">\u003cspan class=\"sp\">\u003cb>${esc(d.name)}\u003c/b>\u003c/span>\u003cb>${fmt(d.bet)} 🪙\u003c/b>${d.mine?`\u003cbutton class=\"btn gl sm\" data-s=\"${d.id}\">Ссылка\u003c/button>\u003cbutton class=\"btn bad sm\" data-c=\"${d.id}\">✕\u003c/button>`:`\u003cbutton class=\"btn sm\" data-j=\"${d.id}\">Принять\u003c/button>`}\u003c/div>`).join(''):'\u003cdiv class=\"sub\">Пока нет открытых дуэлей. Брось вызов!\u003c/div>';\n  $('#dh').innerHTML=r.hist.length?r.hist.map(h=>`\u003cdiv class=\"rost\">\u003cspan class=\"sp\">${esc(h.an)} ⚔️ ${esc(h.bn)}\u003c/span>\u003cb>${fmt(h.bet)} 🪙\u003c/b>\u003c/div>`).join(''):'\u003cdiv class=\"sub\">Пока пусто\u003c/div>';\n  document.querySelectorAll('[data-j]').forEach(b=>b.onclick=()=>duelJoin(+b.dataset.j));\n  document.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>duelShare(+b.dataset.s));\n  document.querySelectorAll('[data-c]').forEach(b=>b.onclick=async()=>{const x=await api('duel_cancel',{id:+b.dataset.c});if(x.ok){toast('Дуэль отменена, ставка возвращена');loadDuels()}})}\nfunction duelShare(id){const l=`https://t.me/${S.meta.bot}?start=duel_${id}`,u='https://t.me/share/url?url='+encodeURIComponent(l)+'&text='+encodeURIComponent('⚔️ Принимай вызов на дуэль в MPlay!');tg&&tg.openTelegramLink?tg.openTelegramLink(u):window.open(u)}\nasync function duelJoin(id){const r=await api('duel_join',{id});if(r.err){loadDuels&&$('#dl')&&loadDuels();return}\n  sheet(`\u003cdiv class=\"big\" id=\"dd\">⚔️\u003c/div>\u003cdiv class=\"sub\" style=\"text-align:center\">Дуэль против ${esc(r.vs)} · ставка ${full(r.bet)} 🪙\u003c/div>\u003cdiv class=\"big\" id=\"dr\" style=\"font-size:60px;margin:14px 0\">🪙\u003c/div>\u003cdiv id=\"dm\">\u003c/div>`,false);\n  const c=$('#dr');for(let i=0;i\u003c10;i++){c.style.transform=`rotateY(${i*180}deg)`;c.style.transition='transform .25s';hap('light');await sleep(250)}\n  c.textContent=r.win?'🏆':'💔';c.style.transform='none';hapN(r.win?'success':'error');\n  $('#dm').innerHTML=`\u003cdiv class=\"big ${r.win?'win':'lose'}\">${r.win?'Победа! +'+full(r.pot-r.bet):'Поражение −'+full(r.bet)} 🪙\u003c/div>\u003cbutton class=\"btn gl\" onclick=\"closeSheet();render()\" style=\"margin-top:10px\">Закрыть\u003c/button>`}\n/* ---------- БИТВЫ КЕЙСОВ ---------- */\nlet bPick=[];\nasync function vBattle(m){\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003ch2>🥊 Битва кейсов\u003c/h2>\u003cbutton class=\"btn\" id=\"bnew\">⚔️ Создать битву\u003c/button>\u003cdiv class=\"sub\" style=\"margin:8px 2px 12px\">Побеждает тот, у кого выпало дороже. Победитель забирает все предметы.\u003c/div>\n  \u003cdiv class=\"card\">\u003ch3>Открытые битвы\u003c/h3>\u003cdiv id=\"bl\">\u003cdiv class=\"sub\">Загрузка…\u003c/div>\u003c/div>\u003c/div>\u003c/div>`;\n  $('#bnew').onclick=()=>{hap();battleCreateSheet()};\n  loadBattles()}\nfunction battleCreateSheet(){const cs=S.meta.cases.filter(c=>!c.daily);\n  sheet(`\u003ch3 style=\"text-align:center\">Создать битву\u003c/h3>\u003cdiv class=\"sub\" style=\"margin-bottom:8px;text-align:center\">Выбери до 3 кейсов\u003c/div>\u003cdiv class=\"chips\" style=\"max-height:38vh;overflow:auto\">${cs.map(c=>`\u003cdiv class=\"chip\" data-k=\"${c.id}\">${c.emoji} ${esc(c.name)} · ${fmt(c.price)}\u003c/div>`).join('')}\u003c/div>\n  \u003cdiv class=\"sub\" style=\"margin:10px 0;text-align:center\" id=\"bp\">\u003c/div>\u003clabel class=\"chk\">\u003cinput type=\"checkbox\" id=\"bc\" checked> Показать в общем чате\u003c/label>\u003cbutton class=\"btn\" id=\"bn\">Создать битву\u003c/button>\u003cbutton class=\"btn gl\" style=\"margin-top:8px\" onclick=\"closeSheet()\">Отмена\u003c/button>`);\n  bPick=[];const upd=()=>{const tot=bPick.reduce((s,id)=>s+cs.find(c=>c.id===id).price,0);$('#bp').innerHTML=bPick.length?bPick.map(id=>cs.find(c=>c.id===id).emoji).join(' ')+' · итого '+full(tot)+' 🪙':'Кейсы не выбраны';document.querySelectorAll('#sh [data-k]').forEach(e=>e.classList.toggle('on',bPick.includes(e.dataset.k)))};\n  document.querySelectorAll('#sh [data-k]').forEach(e=>e.onclick=()=>{const id=e.dataset.k,i=bPick.indexOf(id);if(i>=0)bPick.splice(i,1);else if(bPick.length\u003c3)bPick.push(id);else toast('Максимум 3 кейса');hap();upd()});upd();\n  $('#bn').onclick=async()=>{if(!bPick.length)return toast('Выбери кейсы');const r=await api('battle_create',{cases:bPick,chat:$('#bc').checked});if(r.id){hapN('success');closeSheet();toast('Битва создана');battleShare(r.id);bPick=[];vBattle($('#main'))}}}\nasync function loadBattles(){const r=await api('battle_list',{_q:1});if(!r.list||!$('#bl'))return;\n  $('#bl').innerHTML=r.list.length?r.list.map(d=>`\u003cdiv class=\"rost\">\u003cspan class=\"sp\">\u003cb>${esc(d.name)}\u003c/b> ${d.cases.map(id=>(S.meta.cases.find(c=>c.id===id)||{}).emoji).join('')}\u003c/span>\u003cb>${fmt(d.cost)} 🪙\u003c/b>${d.mine?`\u003cbutton class=\"btn gl sm\" data-s=\"${d.id}\">Ссылка\u003c/button>\u003cbutton class=\"btn bad sm\" data-c=\"${d.id}\">✕\u003c/button>`:`\u003cbutton class=\"btn sm\" data-j=\"${d.id}\">Играть\u003c/button>`}\u003c/div>`).join(''):'\u003cdiv class=\"sub\">Пока нет открытых битв\u003c/div>';\n  document.querySelectorAll('#bl [data-j]').forEach(b=>b.onclick=()=>battleJoin(+b.dataset.j));\n  document.querySelectorAll('#bl [data-s]').forEach(b=>b.onclick=()=>battleShare(+b.dataset.s));\n  document.querySelectorAll('#bl [data-c]').forEach(b=>b.onclick=async()=>{const x=await api('battle_cancel',{id:+b.dataset.c});if(x.ok){toast('Битва отменена, монеты возвращены');loadBattles()}})}\nfunction battleShare(id){const l=`https://t.me/${S.meta.bot}?start=battle_${id}`,u='https://t.me/share/url?url='+encodeURIComponent(l)+'&text='+encodeURIComponent('🥊 Заходи на битву кейсов в MPlay!');tg&&tg.openTelegramLink?tg.openTelegramLink(u):window.open(u)}\nasync function battleJoin(id){const r=await api('battle_join',{id});if(r.err){$('#bl')&&loadBattles();return}\n  const col=(arr,tot,name)=>`\u003cdiv class=\"sp\">\u003cdiv class=\"sub\" style=\"text-align:center\">${esc(name)}\u003c/div>\u003cdiv class=\"mini\" style=\"justify-content:center\">${arr.map(it=>itemEl({...it,id:0})).join('')}\u003c/div>\u003cdiv style=\"text-align:center;font-weight:800;margin-top:6px\">${fmt(tot)} 🪙\u003c/div>\u003c/div>`;\n  sheet(`\u003ch3 style=\"text-align:center\">🥊 Битва кейсов\u003c/h3>\u003cdiv class=\"row\" style=\"align-items:flex-start\">${col(r.b,r.tb,'Ты')}\u003cdiv style=\"font-size:22px;align-self:center\">VS\u003c/div>${col(r.a,r.ta,r.vs)}\u003c/div>\u003cdiv id=\"bm\" class=\"big\" style=\"margin-top:14px\">…\u003c/div>`,false);\n  await sleep(1400);hapN(r.win?'success':'error');\n  $('#bm').innerHTML=r.win?`\u003cspan class=\"win\">Победа! Все предметы твои\u003c/span>`:`\u003cspan class=\"lose\">Проигрыш\u003c/span>`;\n  if(r.win&&r.items)S.inv=r.items.concat(S.inv);\n  $('#bm').insertAdjacentHTML('afterend','\u003cbutton class=\"btn gl\" style=\"margin-top:10px\" onclick=\"closeSheet();render()\">Закрыть\u003c/button>')}\n/* ---------- ТОП ---------- */\nlet topP='day';\nasync function vTop(m){\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003ch2>🏆 Топ игроков\u003c/h2>\u003cdiv class=\"seg\">${[['day','День'],['week','Неделя'],['month','Месяц'],['all','Всё время']].map(a=>`\u003cbutton data-p=\"${a[0]}\" class=\"${a[0]==topP?'on':''}\">${a[1]}\u003c/button>`).join('')}\u003c/div>\u003cdiv class=\"card\" id=\"tl\">\u003cdiv class=\"sub\">Загрузка…\u003c/div>\u003c/div>\u003c/div>`;\n  document.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{topP=b.dataset.p;hap();vTop(m)});\n  const r=await api('top',{p:topP});if(!r.top||!$('#tl'))return;\n  $('#tl').innerHTML=(r.top.length?r.top.map((x,i)=>`\u003cdiv class=\"top-r ${x.id===S.u.id?'me':''}\">\u003cb style=\"width:28px\">${i\u003c3?['🥇','🥈','🥉'][i]:i+1}\u003c/b>\u003cdiv class=\"sp\">\u003cb>${esc(x.name)}\u003c/b>\u003cdiv class=\"sub\">Ур. ${x.level}\u003c/div>\u003c/div>\u003cb>${topP=='all'?fmt(x.w)+' 🪙':'+'+fmt(x.w)+' 🪙'}\u003c/b>\u003c/div>`).join(''):'\u003cdiv class=\"sub\">За этот период пока никого. Заработай монеты и попади в топ!\u003c/div>')+`\u003cdiv class=\"sub\" style=\"margin-top:10px\">${topP=='all'?'Считаются монеты и стоимость подарков':'Считается, сколько монет заработано за период'}\u003c/div>`}\n/* ---------- КЕЙСЫ ---------- */\nfunction vCases(m){const u=S.u;\n  m.innerHTML=`\u003cdiv class=\"page\">\u003cbutton class=\"btn gl sm\" onclick=\"go('games')\" style=\"margin-bottom:10px\">← Игры\u003c/button>${bnr()}\u003ch2>Кейсы\u003c/h2>\u003cdiv class=\"cases\">${S.meta.cases.map(c=>{const free=c.daily;const lock=free&&u.dailyIn>0;\n    return `\u003cdiv class=\"case\" style=\"--cc:${c.col||'#7c5cff'}\" data-c=\"${c.id}\">\u003cdiv class=\"e\">${c.emoji}\u003c/div>\u003cb>${esc(c.name)}\u003c/b>\u003cdiv class=\"pr\">${free?(lock?'через '+tm(u.dailyIn):'🎁 Бесплатно'):fmt(c.price)+' 🪙'}\u003c/div>\u003c/div>`}).join('')}\u003c/div>\u003c/div>`;\n  m.querySelectorAll('.case').forEach(e=>e.onclick=()=>{hap();caseSheet(e.dataset.c)})}\nfunction caseSheet(id){const c=S.meta.cases.find(x=>x.id===id),u=S.u;let cnt=1;\n  const body=()=>{const free=c.daily,lock=free&&u.dailyIn>0,cost=c.price*cnt;\n    return `\u003cdiv class=\"row\">\u003cdiv style=\"font-size:48px\">${c.emoji}\u003c/div>\u003cdiv class=\"sp\">\u003ch3 style=\"margin:0\">${esc(c.name)}\u003c/h3>\u003cdiv class=\"sub\">${free?'Раз в 24 часа':fmt(c.price)+' 🪙 за кейс'}\u003c/div>\u003c/div>\u003cbutton class=\"btn gl sm\" onclick=\"closeSheet()\">✕\u003c/button>\u003c/div>\n    ${free?'':`\u003cdiv class=\"chips\" style=\"margin:12px 0\">${[1,2,3,4,5].map(n=>`\u003cdiv class=\"chip ${n==cnt?'on':''}\" data-n=\"${n}\">×${n}\u003c/div>`).join('')}\u003c/div>`}\n    \u003cbutton class=\"btn ${lock||(!free&&u.coins\u003ccost)?'dis':''}\" id=\"op\">${lock?'Откроется через '+tm(u.dailyIn):free?'Открыть бесплатно':'Открыть ×'+cnt+' · '+fmt(cost)+' 🪙'}\u003c/button>\n    \u003ch3 style=\"margin-top:16px\">Что внутри\u003c/h3>\u003cdiv class=\"grid\">${c.items.slice().reverse().map(x=>`\u003cdiv class=\"it r${rarP(x.p)} ${c.skin!='n'?'k-'+c.skin:''}\">\u003cspan class=\"rl\">${RL[rarP(x.p)]}\u003c/span>\u003cdiv class=\"e\">${G(x.g)[1]}\u003c/div>\u003cdiv class=\"n\">${esc(G(x.g)[0])}\u003c/div>\u003cdiv class=\"v\">${fmt(x.v)} · ${x.p>=.01?(x.p*100).toFixed(1):(x.p*100).toFixed(2)}%\u003c/div>\u003c/div>`).join('')}\u003c/div>`};\n  const draw=()=>{sheet(body());document.querySelectorAll('#sh .chip').forEach(e=>e.onclick=()=>{cnt=+e.dataset.n;hap();draw()});$('#op').onclick=()=>openCase(c,cnt)};draw()}\nasync function openCase(c,cnt){const r=await api('open',{c:c.id,n:cnt});if(r.err){if(r.dailyIn!=null)S.u.dailyIn=r.dailyIn;return}\n  S.u.dailyIn=r.u.dailyIn;S.inv=r.out.concat(S.inv);hap('heavy');\n  const pool=c.items,N=44,W=34,small=cnt>1;\n  const pickRand=()=>{let x=Math.random(),s=0;for(const i of pool){s+=i.p;if(x\u003cs)return i}return pool[pool.length-1]};\n  const strips=r.out.map(it=>Array.from({length:N},(_,i)=>{const p=i===W?{g:it.g,v:it.v}:pickRand();return{id:i,g:p.g,skin:c.skin,v:p.v,r:rp(c,p.g)}}));\n  sheet(`\u003cdiv class=\"row\">\u003ch3 style=\"margin:0\" class=\"sp\">${esc(c.name)}${small?' ×'+cnt:''}\u003c/h3>\u003c/div>\u003cdiv class=\"${small?'cs':''}\">${strips.map((a,k)=>`\u003cdiv class=\"roul\">\u003cdiv class=\"strip\" data-k=\"${k}\">${a.map(x=>itemEl(x,{r:x.r})).join('')}\u003c/div>\u003c/div>`).join('')}\u003c/div>\u003cdiv class=\"sub\" style=\"text-align:center\" id=\"rt\">Крутим…\u003c/div>`,false);\n  const w=(small?74:92)+8;\n  document.querySelectorAll('.strip').forEach((st,k)=>{const box=st.parentElement;const off=W*w+(small?37:46)-box.clientWidth/2+(Math.random()*30-15);\n    st.style.transition='none';st.style.transform='translateX(0)';st.getBoundingClientRect();\n    st.style.transition=`transform ${4.6+k*.35}s cubic-bezier(.08,.75,.12,1)`;st.style.transform=`translateX(${-off}px)`});\n  const tk=setInterval(()=>hap('light'),190);\n  await sleep(4800+(cnt-1)*350);clearInterval(tk);hapN('success');result(r.out,c)}\nfunction result(out,c){const tot=out.reduce((s,x)=>s+x.v,0),sell=Math.floor(tot*S.meta.sellRate);\n  const t=$('#rt');if(t)t.outerHTML=`\u003cdiv class=\"grid\" style=\"grid-template-columns:repeat(${Math.min(3,out.length)},1fr);margin-top:8px\">${out.map(it=>itemEl(it,{cls:'pop',r:rp(c,it.g)})).join('')}\u003c/div>\u003cdiv class=\"sub\" style=\"text-align:center;margin:12px 0\">Стоимость: \u003cb>${full(tot)}\u003c/b> 🪙\u003c/div>\u003cdiv class=\"row\">\u003cbutton class=\"btn gl\" onclick=\"closeSheet();render()\">Оставить\u003c/button>\u003cbutton class=\"btn ok\" id=\"sl\">Продать за ${fmt(sell)}\u003c/button>\u003c/div>\u003cdiv style=\"height:8px\">\u003c/div>\u003cbutton class=\"btn gl\" id=\"ag\">Ещё раз\u003c/button>`;\n  $('#sl').onclick=async()=>{const ids=out.map(x=>x.id);const r=await api('sell',{ids});if(r.sold){S.inv=S.inv.filter(x=>!r.sold.includes(x.id));toast('+'+full(r.got)+' 🪙');hapN('success')}closeSheet();render()};\n  $('#ag').onclick=()=>{closeSheet();caseSheet(c.id)};if(S.tab==='cases')vCases($('#main'))}\n/* ---------- КЛИКЕР ---------- */\nfunction vTap(m){\n  m.innerHTML=`\u003cdiv class=\"page\">\u003cdiv class=\"card tapwrap\">\u003cbutton class=\"tap\" id=\"tp\">🪙\u003c/button>\n  \u003cdiv class=\"row\" style=\"width:100%;margin-top:14px\">\u003cspan class=\"sub\">⚡ Энергия\u003c/span>\u003cspan class=\"sp\">\u003c/span>\u003cb id=\"en\">\u003c/b>\u003c/div>\u003cdiv class=\"bar\">\u003ci id=\"enb\">\u003c/i>\u003c/div>\n  \u003cdiv class=\"sub\" style=\"margin-top:8px\">+\u003cb id=\"pw\">\u003c/b> за тап · восстановление \u003cb id=\"rg\">\u003c/b>/с\u003c/div>\u003c/div>\n  \u003cdiv class=\"card\">\u003ch3>Прокачка\u003c/h3>\u003cdiv id=\"ups\">\u003c/div>\u003c/div>\u003c/div>`;\n  const tp=$('#tp');\n  const hit=(e,tt)=>{e.preventDefault&&e.preventDefault();const u=S.u,k=u.tpt;if(u.energy\u003ck){hapN('warning');return}\n    u.energy-=k;u.coins+=u.power*k;pend++;$('#bal').textContent=full(u.coins);hap('light');\n    tp.classList.add('p');setTimeout(()=>tp.classList.remove('p'),70);\n    const t=tt||e;const f=document.createElement('div');f.className='fl';f.textContent='+'+(u.power*k);f.style.left=(t.clientX-12+(Math.random()*30-15))+'px';f.style.top=(t.clientY-40)+'px';document.body.appendChild(f);setTimeout(()=>f.remove(),900);updEn();\n    clearTimeout(flushing);flushing=setTimeout(flushTaps,1500);if(pend>=40)flushTaps()};\n  tp.addEventListener('touchstart',e=>{e.preventDefault();for(const t of e.changedTouches)hit({},t)},{passive:false});tp.addEventListener('mousedown',e=>{if(!('ontouchstart' in window))hit(e,e)});\n  updTap()}\nfunction updEn(){const u=S.u;if(!$('#en'))return;$('#en').textContent=Math.floor(u.energy)+' / '+u.enMax;$('#enb').style.width=Math.min(100,u.energy/u.enMax*100)+'%'}\nfunction updTap(){const u=S.u;if(!$('#tp'))return;updEn();$('#pw').textContent=u.power*u.tpt;$('#rg').textContent=u.regenS;\n  const nm=S.meta.up,ic={tap:'👆',en:'⚡',regen:'🔋',inc:'🏭',multi:'✌️'},lv={tap:u.tap,en:u.en,regen:u.regen,inc:u.inc,multi:u.multi};\n  $('#ups').innerHTML=Object.keys(nm).map(k=>`\u003cdiv class=\"up\">\u003cdiv style=\"font-size:26px\">${ic[k]}\u003c/div>\u003cdiv class=\"sp\">\u003cb>${nm[k]}\u003c/b>\u003cdiv class=\"sub\">Уровень ${lv[k]}${k=='multi'?' · '+(u.multi+1)+' клика за тап':''}\u003c/div>\u003c/div>${u.costs[k]?`\u003cbutton class=\"btn sm ${u.coins\u003cu.costs[k]?'dis':''}\" data-k=\"${k}\">${fmt(u.costs[k])} 🪙\u003c/button>`:'\u003cspan class=\"sub\">MAX\u003c/span>'}\u003c/div>`).join('');\n  document.querySelectorAll('#ups [data-k]').forEach(b=>b.onclick=async()=>{await flushTaps();const r=await api('upgrade',{k:b.dataset.k});if(!r.err){hapN('success');updTap()}})}\nsetInterval(()=>{if(!S.u)return;const u=S.u;u.energy=Math.min(u.enMax,u.energy+u.regenS/4);if(S.tab==='tap')updEn()},250);\nsetInterval(()=>{if(S.u&&S.tab==='tap'&&S.u.incH){const u=S.u;u.pending=Math.min(u.incH*u.incCap,u.pending+u.incH/3600*5)|0;if($('#cl')){$('#cl').textContent='Собрать '+fmt(u.pending);$('#cl').className='btn sm '+(u.pending\u003c1?'dis':'ok')}}},5000);\n/* ---------- СКЛАД ---------- */\nfunction clearAct(){const a=$('#act');if(a)a.remove()}\nfunction vInv(m){\n  m.innerHTML=`\u003cdiv class=\"page\">\u003cbutton class=\"btn gl sm\" onclick=\"go('games')\" style=\"margin-bottom:10px\">← Игры\u003c/button>\u003ch2>Склад\u003c/h2>\u003cdiv class=\"seg\">\u003cbutton data-s=\"items\" class=\"${S.sub=='items'?'on':''}\">Предметы\u003c/button>\u003cbutton data-s=\"tr\" class=\"${S.sub=='tr'?'on':''}\">Обмены${S.tradesIn?' ('+S.tradesIn+')':''}\u003c/button>\u003c/div>\u003cdiv id=\"ic\">\u003c/div>\u003c/div>`;\n  m.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{S.sub=b.dataset.s;S.sel.clear();hap();vInv(m)});\n  S.sub==='items'?invItems():invTrades()}\nfunction invItems(){const c=$('#ic');\n  if(!S.inv.length){c.innerHTML='\u003cdiv class=\"card sub\" style=\"text-align:center\">Склад пуст. Открой кейс или улучши предметы.\u003c/div>';return}\n  const worth=S.inv.reduce((s,x)=>s+x.v,0);\n  c.innerHTML=`\u003cdiv class=\"sub\" style=\"margin:0 2px 8px\">${S.inv.length} предметов · общая цена ${fmt(worth)} 🪙 · нажми, чтобы выбрать\u003c/div>\u003cdiv class=\"grid\" id=\"ig\">${S.inv.map(it=>itemEl(it,{sel:1})).join('')}\u003c/div>`;\n  c.querySelectorAll('.it').forEach(e=>e.onclick=()=>{const id=+e.dataset.id;S.sel.has(id)?S.sel.delete(id):S.sel.add(id);e.classList.toggle('sel');hap();actbar()});actbar()}\nfunction actbar(){clearAct();if(!S.sel.size||S.tab!=='inv'||S.sub!=='items')return;const ids=[...S.sel],its=S.inv.filter(x=>S.sel.has(x.id)),sum=Math.floor(its.reduce((s,x)=>s+x.v,0)*S.meta.sellRate);\n  const d=document.createElement('div');d.id='act';d.className='actbar';d.innerHTML=`\u003cbutton class=\"btn ok sm sp\" id=\"a1\">Продать ${fmt(sum)}\u003c/button>\u003cbutton class=\"btn sm sp\" id=\"a2\">Подарить\u003c/button>\u003cbutton class=\"btn gl sm\" id=\"a3\">✕\u003c/button>`;document.body.appendChild(d);\n  $('#a3').onclick=()=>{S.sel.clear();invItems()};\n  $('#a1').onclick=async()=>{const r=await api('sell',{ids});if(r.sold){S.inv=S.inv.filter(x=>!r.sold.includes(x.id));S.sel.clear();hapN('success');toast('+'+full(r.got)+' 🪙');invItems()}};\n  $('#a2').onclick=()=>giftSheet(ids)}\nfunction friendBox(cb,txt){sheet(`\u003cdiv class=\"row\">\u003ch3 class=\"sp\" style=\"margin:0\">${txt}\u003c/h3>\u003cbutton class=\"btn gl sm\" onclick=\"closeSheet()\">✕\u003c/button>\u003c/div>\u003cdiv style=\"height:10px\">\u003c/div>\u003cinput type=\"text\" id=\"fq\" placeholder=\"@ник или ID друга\" autocapitalize=\"none\">\u003cdiv style=\"height:10px\">\u003c/div>\u003cbutton class=\"btn\" id=\"fb\">Найти\u003c/button>\u003cdiv id=\"fr\">\u003c/div>`);\n  $('#fb').onclick=async()=>{const q=$('#fq').value;const r=await api('find',{q});if(r.err)return;cb(r)}}\nfunction giftSheet(ids){friendBox(r=>{const p=r.p;$('#fr').innerHTML=`\u003cdiv class=\"card\" style=\"margin-top:12px\">\u003cdiv class=\"row\">\u003cdiv class=\"av\" style=\"width:46px;height:46px;font-size:20px\">${esc(p.name[0]||'?')}\u003c/div>\u003cdiv class=\"sp\">\u003cb>${esc(p.name)}\u003c/b>\u003cdiv class=\"sub\">${p.uname?'@'+esc(p.uname)+' · ':''}Ур. ${p.level}\u003c/div>\u003c/div>\u003c/div>\u003c/div>\u003cbutton class=\"btn ok\" id=\"gs\">Подарить ${ids.length} шт.\u003c/button>`;\n  $('#gs').onclick=async()=>{const g=await api('gift',{to:p.id,ids});if(g.sent){S.inv=S.inv.filter(x=>!g.sent.includes(x.id));S.sel.clear();hapN('success');closeSheet();toast('Подарок отправлен 🎁');invItems()}}},'Кому подарить?')}\nlet tmpWant=new Set(),tmpGive=new Set();\nfunction invTrades(){const c=$('#ic');c.innerHTML=`\u003cbutton class=\"btn\" id=\"nt\">+ Новый обмен\u003c/button>\u003cdiv style=\"height:12px\">\u003c/div>\u003cdiv id=\"tl\">\u003cdiv class=\"sub\">Загрузка…\u003c/div>\u003c/div>`;\n  $('#nt').onclick=()=>tradeNew();\n  api('trades').then(r=>{if(!r.list)return;S.tradesIn=r.list.filter(x=>!x.mine).length;moveInd();$('#tl').innerHTML=r.list.length?r.list.map(t=>`\u003cdiv class=\"card\">\u003cdiv class=\"sub\">${t.mine?'Ты → '+esc(t.to):esc(t.from)+' → тебе'}\u003c/div>\u003cdiv class=\"row\" style=\"align-items:flex-start;margin:8px 0\">\u003cdiv class=\"sp\">\u003cdiv class=\"sub\">${t.mine?'Отдаёшь':'Отдаёт он'}\u003c/div>\u003cdiv class=\"mini\">${t.give.map(i=>itemEl(i)).join('')}\u003c/div>\u003c/div>\u003cdiv style=\"font-size:22px;align-self:center\">⇄\u003c/div>\u003cdiv class=\"sp\">\u003cdiv class=\"sub\">${t.mine?'Хочешь':'Просит у тебя'}\u003c/div>\u003cdiv class=\"mini\">${t.want.map(i=>itemEl(i)).join('')}\u003c/div>\u003c/div>\u003c/div>\n  \u003cdiv class=\"row\">${t.mine?`\u003cbutton class=\"btn gl sm sp\" data-a=\"cancel\" data-i=\"${t.id}\">Отменить\u003c/button>`:`\u003cbutton class=\"btn bad sm sp\" data-a=\"decline\" data-i=\"${t.id}\">Отклонить\u003c/button>\u003cbutton class=\"btn ok sm sp\" data-a=\"accept\" data-i=\"${t.id}\">Принять\u003c/button>`}\u003c/div>\u003c/div>`).join(''):'\u003cdiv class=\"card sub\" style=\"text-align:center\">Обменов нет\u003c/div>';\n    document.querySelectorAll('#tl [data-a]').forEach(b=>b.onclick=async()=>{const a=await api('trade_act',{id:+b.dataset.i,act:b.dataset.a});if(!a.err){hapN('success');const s=await api('state');if(s.inv)S.inv=s.inv;S.tradesIn=s.tradesIn||0;moveInd();invTrades()}})})}\nfunction tradeNew(){tmpWant.clear();tmpGive.clear();friendBox(r=>{\n  const p=r.p,box=()=>{$('#fr').innerHTML=`\u003cdiv class=\"card\" style=\"margin-top:12px\">\u003cb>${esc(p.name)}\u003c/b> \u003cspan class=\"sub\">Ур. ${p.level}\u003c/span>\u003c/div>\u003cdiv class=\"sub\" style=\"margin:8px 2px\">Что хочешь получить\u003c/div>\u003cdiv class=\"grid\" id=\"w\">${r.inv.slice(0,60).map(it=>itemEl(it,{cls:tmpWant.has(it.id)?'sel':''})).join('')||'\u003cdiv class=\"sub\">У него пусто\u003c/div>'}\u003c/div>\u003cdiv class=\"sub\" style=\"margin:12px 2px 8px\">Что отдашь\u003c/div>\u003cdiv class=\"grid\" id=\"g\">${S.inv.slice(0,60).map(it=>itemEl(it,{cls:tmpGive.has(it.id)?'sel':''})).join('')||'\u003cdiv class=\"sub\">У тебя пусто\u003c/div>'}\u003c/div>\u003cdiv style=\"height:12px\">\u003c/div>\u003cbutton class=\"btn ${tmpWant.size&&tmpGive.size?'':'dis'}\" id=\"sd\">Предложить обмен\u003c/button>`;\n    document.querySelectorAll('#w .it').forEach(e=>e.onclick=()=>{const id=+e.dataset.id;tmpWant.has(id)?tmpWant.delete(id):tmpWant.add(id);e.classList.toggle('sel');hap();$('#sd').className='btn '+(tmpWant.size&&tmpGive.size?'':'dis')});\n    document.querySelectorAll('#g .it').forEach(e=>e.onclick=()=>{const id=+e.dataset.id;tmpGive.has(id)?tmpGive.delete(id):tmpGive.add(id);e.classList.toggle('sel');hap();$('#sd').className='btn '+(tmpWant.size&&tmpGive.size?'':'dis')});\n    $('#sd').onclick=async()=>{const t=await api('trade_offer',{to:p.id,give:[...tmpGive],want:[...tmpWant]});if(t.ok){hapN('success');closeSheet();toast('Предложение отправлено');invTrades()}}};box()},'Обмен с игроком')}\n/* ---------- ЧАТ ---------- */\nlet chatLastId=0;\nfunction vChat(m){\n  m.innerHTML=`\u003cdiv class=\"page\">\u003cbutton class=\"btn gl sm\" onclick=\"go('games')\" style=\"margin-bottom:10px\">← Игры\u003c/button>\u003ch2>Общий чат\u003c/h2>\u003cdiv id=\"cm\">\u003cdiv class=\"sub\">Загрузка…\u003c/div>\u003c/div>\u003cdiv class=\"chatbar\">\u003cinput type=\"text\" id=\"ct\" maxlength=\"200\" placeholder=\"Сообщение…\">\u003cbutton class=\"btn\" id=\"cs\">➤\u003c/button>\u003c/div>\u003cdiv class=\"sub\" style=\"text-align:center;margin-top:6px\">Без ссылок и спама. Вызовы на дуэль можно создавать в разделе «Дуэли»\u003c/div>\u003c/div>`;\n  const send=async()=>{const t=$('#ct').value.trim();if(!t)return;$('#ct').value='';const r=await api('chat_send',{text:t});if(r.ok){hap();chatLoad(true)}};\n  $('#cs').onclick=send;$('#ct').onkeydown=e=>{if(e.key==='Enter')send()};\n  chatLoad(true)}\nasync function chatLoad(scroll){const r=await api('chat',{_q:1});if(S.tab!=='chat'||!$('#cm'))return;\n  if(r.msgs){const box=$('#cm'),mm0=$('#main'),stick=scroll||(mm0.scrollHeight-mm0.scrollTop-mm0.clientHeight\u003c160);\n    box.innerHTML=r.msgs.map(m=>{const me=m.uid===r.me;\n      if(m.k==='duel')return `\u003cdiv class=\"msg wd\">\u003csmall>${esc(m.n)}\u003c/small>⚔️ Дуэль на \u003cb>${fmt(m.dbet||0)} 🪙\u003c/b> ${m.dst==='open'?(me?'\u003cspan class=\"sub\">· ждёт соперника\u003c/span>':`\u003cbutton class=\"btn sm\" style=\"margin-top:6px\" data-dj=\"${m.ref}\">Принять вызов\u003c/button>`):'\u003cspan class=\"sub\">· уже сыграна\u003c/span>'}\u003c/div>`;\n      if(m.k==='battle')return `\u003cdiv class=\"msg wd\">\u003csmall>${esc(m.n)}\u003c/small>🥊 Битва кейсов ${(m.bcases||[]).map(id=>(S.meta.cases.find(c=>c.id===id)||{}).emoji).join('')} · \u003cb>${fmt(m.bcost||0)} 🪙\u003c/b> ${m.bst==='open'?(me?'\u003cspan class=\"sub\">· ждёт соперника\u003c/span>':`\u003cbutton class=\"btn sm\" style=\"margin-top:6px\" data-bj=\"${m.ref}\">Играть\u003c/button>`):'\u003cspan class=\"sub\">· уже сыграна\u003c/span>'}\u003c/div>`;\n      return `\u003cdiv class=\"msg ${me?'me':''}\">${me?'':`\u003csmall>${esc(m.n)}\u003c/small>`}${esc(m.t)}\u003c/div>`}).join('')||'\u003cdiv class=\"sub\">Пока тихо. Напиши первым!\u003c/div>';\n    box.querySelectorAll('[data-dj]').forEach(b=>b.onclick=()=>duelJoin(+b.dataset.dj));box.querySelectorAll('[data-bj]').forEach(b=>b.onclick=()=>battleJoin(+b.dataset.bj));\n    if(stick){const mm=$('#main');mm.scrollTop=mm.scrollHeight}}\n  T.chat=setTimeout(()=>chatLoad(false),5000)}\n/* ---------- АЙС-АРЕНА (общая) ---------- */\nconst IC={d:null,off:0,pos:{},fb:0};\nconst ICOL=['#3b82f6','#f97316','#22c55e','#a855f7','#ec4899','#eab308','#14b8a6','#ef4444','#6366f1','#84cc16'];\nconst icol=id=>ICOL[Math.abs([...String(id)].reduce((a,c)=>a*31+c.charCodeAt(0)|0,7))%ICOL.length];\nfunction vIce(m){\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003cdiv class=\"row\" style=\"margin-bottom:6px\">\u003ch2 class=\"sp\" style=\"margin:0\">🏒 Айс-арена\u003c/h2>\u003cspan class=\"pl2\" id=\"ist\">…\u003c/span>\u003c/div>\u003cdiv class=\"seg\" id=\"imd\" style=\"margin-bottom:8px\">\u003cbutton data-m=\"h\">🏒 Хоккей\u003c/button>\u003cbutton data-m=\"t\">🗺 Территории\u003c/button>\u003c/div>\u003cdiv class=\"hist\" id=\"ihs\">\u003c/div>\n  \u003cdiv class=\"row\" style=\"justify-content:center;gap:8px;margin-bottom:8px\">\u003cdiv class=\"bank\">Банк \u003cb id=\"ibk\">0\u003c/b> 🪙\u003c/div>\u003cdiv class=\"bank\">Игроков \u003cb id=\"icn\">0\u003c/b>\u003c/div>\u003c/div>\n  \u003ccanvas class=\"cv\" id=\"icv\" width=\"640\" height=\"640\" style=\"height:auto;aspect-ratio:1/1\">\u003c/canvas>\n  ${betBox('bet',LAST.ice,'Твоя ставка')}\n  \u003cbutton class=\"btn\" id=\"ibt\">Поставить\u003c/button>\u003cdiv class=\"sub\" style=\"text-align:center;margin:8px 0\" id=\"ime\">\u003c/div>\n  \u003cdiv class=\"row\">\u003cbutton class=\"btn gl sm sp\" id=\"ish\">Позвать друзей\u003c/button>\u003c/div>\n  \u003cdiv class=\"card\" style=\"margin-top:12px\">\u003ch3>Игроки\u003c/h3>\u003cdiv id=\"ipl\">\u003c/div>\u003c/div>\u003c/div>`;\n  IC.d=null;IC.pos={};IC.fb=0;if(!IC.mode){try{IC.mode=localStorage.getItem('icm')||'t'}catch(e){IC.mode='t'}}\n  const mdb=()=>document.querySelectorAll('#imd button').forEach(b=>b.classList.toggle('on',b.dataset.m===IC.mode));mdb();\n  document.querySelectorAll('#imd button').forEach(b=>b.onclick=()=>{IC.mode=b.dataset.m;try{localStorage.setItem('icm',IC.mode)}catch(e){}mdb();hap();iceDraw()});bindBet('bet',v=>LAST.ice=v);\n  $('#ibt').onclick=async()=>{if(iceReady().p==='fly'||iceReady().p==='done'){toast('Ставки закрыты');return}const r=await api('ice_bet',{bet:getBet('bet')});if(r.ok){hapN('success');IC.d&&(IC.d.me=(IC.d.me||0)+getBet('bet'));icePoll(true)}};\n  $('#ish').onclick=()=>{const l=`https://t.me/${S.meta.bot}?start=ice_0`,u='https://t.me/share/url?url='+encodeURIComponent(l)+'&text='+encodeURIComponent('🏒 Залетай в айс-арену MPlay! Ставим монеты, шайба выбирает победителя');tg&&tg.openTelegramLink?tg.openTelegramLink(u):window.open(u)};\n  T.ice=true;T.ep=(T.ep||0)+1;icePoll();iceDraw()}\nfunction iceReady(){const d=IC.d;if(!d)return{p:'load'};const n=Date.now()+IC.off;if(d.st==='wait')return{p:'wait'};if(n\u003cd.startTs)return{p:'count',left:d.startTs-n};if(n\u003cd.startTs+d.flight)return{p:'fly',s:(n-d.startTs)/d.flight};return{p:'done',n}}\nasync function icePoll(once){if(!T.ice)return;const ep=T.ep;if(!once)clearTimeout(T.iceT);const r=await api('ice',{_q:1});if(!T.ice||T.ep!==ep)return;\n  if(r.round===undefined){if(!once)T.iceT=setTimeout(icePoll,3000);return}\n  const nr=!IC.d||IC.d.round!==r.round;IC.d=r;IC.off=r.now-Date.now();if(nr){IC.fb=0;IC.path=null}iceRender();if(once)return;\n  const ph=iceReady(),now=Date.now()+IC.off;let nx=1500;\n  if(ph.p==='count')nx=Math.min(1500,Math.max(250,ph.left+150));else if(ph.p==='fly')nx=r.win==null?300:Math.max(400,r.startTs+r.flight-now+250);else if(ph.p==='done')nx=Math.min(1500,Math.max(400,r.startTs+r.flight+r.pause-now+200));\n  T.iceT=setTimeout(icePoll,nx)}\nfunction iceRender(){const d=IC.d;if(!d||!$('#ist'))return;const ph=iceReady(),tot=d.total||1;\n  $('#ibk').textContent=fmt(d.total);$('#icn').textContent=d.players.length;\n  $('#ihs').innerHTML=d.hist.map(h=>`\u003cspan>${esc(h.n)} \u003cb style=\"color:#7cf0b0\">+${fmt(h.p)}\u003c/b>\u003c/span>`).join('')||'\u003cspan>Пока нет игр\u003c/span>';\n  const me=d.players.find(p=>p.id===S.u.id);\n  $('#ime').innerHTML=me?`Твоя ставка ${full(me.b)} 🪙 · шанс \u003cb class=\"win\">${(me.b/tot*100).toFixed(1)}%\u003c/b> (можно добавить ещё)`:'Ставь монеты: чем больше ставка, тем больше шанс. Банк делят 95% победителю';\n  $('#ipl').innerHTML=d.players.length?[...d.players].sort((a,b)=>b.b-a.b).map(p=>`\u003cdiv class=\"prow\">\u003cspan class=\"pav\" style=\"background:${icol(p.id)}\">${esc((p.n[0]||'?').toUpperCase())}\u003c/span>\u003cspan class=\"sp\">\u003cb>${p.id===S.u.id?'Ты':esc(p.n)}\u003c/b>\u003c/span>\u003cspan class=\"sub\">${(p.b/tot*100).toFixed(1)}%\u003c/span>\u003cb>${fmt(p.b)} 🪙\u003c/b>\u003c/div>`).join(''):'\u003cdiv class=\"sub\">Пока никого\u003c/div>';\n  $('#ibt').classList.toggle('dis',ph.p==='fly'||ph.p==='done');\n  if(ph.p==='done'&&d.win&&IC.fb!==d.round){IC.fb=d.round;const w=d.win===S.u.id;if(me){hapN(w?'success':'error');toast(w?'🏆 Победа! +'+full(d.pot-me.b)+' 🪙':'Шайба остановилась не на тебе')}}}\nfunction iceTree(ps,x,y,w,h,out){const n=ps.length;if(!n)return;if(n===1){out[ps[0].id]={x,y,w,h};return}\n  const tot=ps.reduce((a,p)=>a+p.b,0)||1;let acc=0,k=0;while(k\u003cn-1&&acc+ps[k].b\u003c=tot/2){acc+=ps[k].b;k++}if(k===0){k=1;acc=ps[0].b}\n  const f=acc/tot;if(w>=h){iceTree(ps.slice(0,k),x,y,w*f,h,out);iceTree(ps.slice(k),x+w*f,y,w*(1-f),h,out)}else{iceTree(ps.slice(0,k),x,y,w,h*f,out);iceTree(ps.slice(k),x,y+h*f,w,h*(1-f),out)}}\nfunction icePath(d,tgt){let sd=d.round*9301+49297;const rn=()=>(sd=(sd*9301+49297)%233280)/233280;const pts=[[.5,.5]];let side=Math.floor(rn()*4);\n  for(let i=0;i\u003c9;i++){side=(side+1+Math.floor(rn()*3))%4;const c=.1+rn()*.8,e=.035;pts.push(side===0?[c,e]:side===1?[1-e,c]:side===2?[c,1-e]:[e,c])}\n  pts.push([tgt.x,tgt.y]);return pts}\nfunction iceDrawT(){cancelAnimationFrame(T.raf);const cv=$('#icv');if(!cv)return;const g=cv.getContext('2d'),W=640;\n  const f=()=>{if(!$('#icv')||!T.ice||IC.mode!=='t')return;const d=IC.d,ph=iceReady(),now=Date.now();\n    const gr=g.createLinearGradient(0,0,W,W);gr.addColorStop(0,'#0e2a63');gr.addColorStop(1,'#061233');g.fillStyle=gr;g.fillRect(0,0,W,W);\n    let px=.5+Math.sin(now/600)*.015,py=.5+Math.cos(now/500)*.02,winner=null,over=false;\n    if(d&&d.players.length){\n      const ps=[...d.players].sort((a,b)=>b.b-a.b||(a.id\u003cb.id?-1:1)),tg={};iceTree(ps,0,0,W,W,tg);const tot=d.total||1;\n      ps.forEach(p=>{let c=IC.pos[p.id];const t=tg[p.id];if(!c||c.w===undefined)c=IC.pos[p.id]={x:W/2,y:W/2,w:0,h:0};c.x+=(t.x-c.x)*.15;c.y+=(t.y-c.y)*.15;c.w+=(t.w-c.w)*.15;c.h+=(t.h-c.h)*.15;c.sh=p.b/tot});\n      if(d.win&&IC.pos[d.win]&&(ph.p==='fly'||ph.p==='done')){winner=d.win;const c=IC.pos[d.win];let sd=d.round*7919+13;const rn=()=>(sd=(sd*9301+49297)%233280)/233280;\n        const tp={x:(c.x+c.w*(.3+.4*rn()))/W,y:(c.y+c.h*(.3+.4*rn()))/W},pts=icePath(d,tp),L=[];let tot2=0;for(let i=1;i\u003cpts.length;i++){const l=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);L.push(l);tot2+=l}\n        const s=ph.p==='done'?1:Math.min(1,ph.s),e=1-Math.pow(1-s,2.2),tgt=e*tot2;let acc=0,i=0;while(i\u003cL.length-1&&acc+L[i]\u003ctgt){acc+=L[i];i++}const k=Math.min(1,(tgt-acc)/L[i]);px=pts[i][0]+(pts[i+1][0]-pts[i][0])*k;py=pts[i][1]+(pts[i+1][1]-pts[i][1])*k;over=s>=1}\n      ps.forEach(p=>{const c=IC.pos[p.id],col=icol(p.id),dim=over&&winner&&p.id!==winner;g.globalAlpha=dim?.35:1;\n        const rg=g.createLinearGradient(c.x,c.y,c.x+c.w,c.y+c.h);rg.addColorStop(0,col);rg.addColorStop(1,'rgba(0,0,0,.45)');g.fillStyle=col;g.fillRect(c.x,c.y,c.w,c.h);g.fillStyle='rgba(0,0,0,.18)';g.fillRect(c.x,c.y,c.w,c.h);\n        const lg=g.createLinearGradient(c.x,c.y,c.x,c.y+c.h);lg.addColorStop(0,'rgba(255,255,255,.28)');lg.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=lg;g.fillRect(c.x,c.y,c.w,c.h);\n        g.strokeStyle='rgba(255,255,255,.9)';g.lineWidth=3;g.strokeRect(c.x+1.5,c.y+1.5,c.w-3,c.h-3);\n        if(c.w\u003c30||c.h\u003c30){g.globalAlpha=1;return}\n        const cx=c.x+c.w/2,R=Math.max(14,Math.min(62,Math.min(c.w,c.h)*.3)),big=c.h>R*2+46&&c.w>90,cy=c.y+c.h/2-(big?10:0);\n        if(over&&p.id===winner){g.strokeStyle='rgba(255,215,0,'+(.55+.45*Math.sin(now/120))+')';g.lineWidth=10;g.strokeRect(c.x+5,c.y+5,c.w-10,c.h-10)}\n        g.fillStyle='rgba(8,14,34,.85)';g.shadowColor='#000';g.shadowBlur=14;g.beginPath();g.arc(cx,cy,R,0,7);g.fill();g.shadowBlur=0;g.strokeStyle='#fff';g.lineWidth=3;g.stroke();\n        g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.font='900 '+Math.round(R*.85)+'px Rubik,system-ui,sans-serif';g.fillText((p.n[0]||'?').toUpperCase(),cx,cy+1);\n        g.textBaseline='alphabetic';g.font='800 15px Rubik,system-ui,sans-serif';\n        if(big){g.fillStyle='#fff';g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=6;g.fillText((p.id===S.u.id?'Ты':p.n).slice(0,12),cx,cy+R+20);g.font='900 17px Rubik,system-ui,sans-serif';g.fillText((c.sh*100).toFixed(c.sh\u003c.1?1:0)+'% · '+fmt(p.b),cx,cy+R+40);g.shadowBlur=0}\n        else if(c.h>R*2+16&&c.w>60){g.fillStyle='#fff';g.fillText((c.sh*100).toFixed(0)+'%',cx,cy+R+15)}\n        g.globalAlpha=1})}\n    g.lineWidth=14;g.strokeStyle='rgba(120,150,210,.55)';g.strokeRect(0,0,W,W);\n    const cx=px*W,cy=py*W;g.fillStyle='rgba(0,0,0,.3)';g.beginPath();g.ellipse(cx+4,cy+8,20,9,0,0,7);g.fill();g.fillStyle='#f4f7ff';g.shadowColor='#000';g.shadowBlur=12;g.beginPath();g.arc(cx,cy,20,0,7);g.fill();g.shadowBlur=0;g.strokeStyle='#0b1b4d';g.lineWidth=4;g.beginPath();g.arc(cx,cy,13,0,7);g.stroke();g.fillStyle='#0b1b4d';g.beginPath();g.arc(cx,cy,5,0,7);g.fill();\n    const st=$('#ist');g.textAlign='center';\n    if(!d){st.textContent='…'}\n    else if(ph.p==='wait'){st.textContent='Ожидание игроков';const t='❄ Ожидание игроков';g.font='900 28px Rubik,system-ui,sans-serif';const w=g.measureText(t).width+44;g.fillStyle='rgba(255,255,255,.85)';g.beginPath();g.roundRect?g.roundRect(W/2-w/2,W*.8-30,w,60,30):g.rect(W/2-w/2,W*.8-30,w,60);g.fill();g.fillStyle='#1d4ed8';g.fillText(t,W/2,W*.8+10)}\n    else if(ph.p==='count'){st.textContent='Старт через '+Math.ceil(ph.left/1000)+' с';g.fillStyle='rgba(255,255,255,.9)';g.shadowColor='#000';g.shadowBlur=18;g.font='900 120px Rubik,system-ui,sans-serif';g.fillText(Math.ceil(ph.left/1000),W/2,W*.2);g.shadowBlur=0}\n    else if(ph.p==='fly')st.textContent='Шайба летит!';\n    else{const w=d.players.find(p=>p.id===d.win);st.textContent=w?'Победил '+w.n:'…'}\n    T.raf=requestAnimationFrame(f)};f()}\nfunction iceSlots(d){const n=d.players.length,tot=d.total||1,out={};const two=n>9;const rings=two?[[.37,Math.ceil(n/2)],[.2,Math.floor(n/2)]]:[[.34,n]];\n  d.players.forEach((p,i)=>{let r,idx,cnt;if(two){const outer=i%2===0;r=outer?rings[0][0]:rings[1][0];idx=Math.floor(i/2);cnt=outer?rings[0][1]:rings[1][1]}else{r=rings[0][0];idx=i;cnt=n}\n    const a=d.round*.7+Math.PI*2*idx/Math.max(1,cnt)+(two&&i%2?Math.PI/cnt:0);const sh=p.b/tot;out[p.id]={x:.5+Math.cos(a)*r,y:.5+Math.sin(a)*r,R:Math.max(22,Math.min(58,24+44*Math.sqrt(sh)))*(n>14?.72:1),sh}});return out}\nfunction iceDrawH(){cancelAnimationFrame(T.raf);const cv=$('#icv');if(!cv)return;const g=cv.getContext('2d'),W=640;\n  const f=()=>{if(!$('#icv')||!T.ice||IC.mode!=='h')return;const d=IC.d,ph=iceReady(),now=Date.now();\n    const gr=g.createLinearGradient(0,0,W,W);gr.addColorStop(0,'#1b4a9a');gr.addColorStop(1,'#07163a');g.fillStyle=gr;g.fillRect(0,0,W,W);\n    g.strokeStyle='rgba(150,200,255,.35)';g.lineWidth=2;[[[0,150],[170,110],[330,200],[460,120],[640,170]],[[0,420],[120,380],[260,470],[420,400],[640,470]],[[200,640],[250,520],[330,450]],[[430,0],[470,90],[560,150]]].forEach(l=>{g.beginPath();g.moveTo(l[0][0],l[0][1]);l.slice(1).forEach(p=>g.lineTo(p[0],p[1]));g.stroke()});\n    g.strokeStyle='rgba(60,140,255,.45)';g.lineWidth=5;g.beginPath();g.arc(W/2,W/2,W*.12,0,7);g.stroke();g.lineWidth=14;g.strokeStyle='rgba(120,150,210,.55)';g.strokeRect(0,0,W,W);\n    let px=.5+Math.sin(now/600)*.015,py=.5+Math.cos(now/500)*.02,winner=null,over=false;\n    if(d){const sl=iceSlots(d);d.players.forEach(p=>{const t=sl[p.id];let c=IC.pos[p.id];if(!c||c.w!==undefined)c=IC.pos[p.id]={x:.5,y:.5,R:10};c.x+=(t.x-c.x)*.14;c.y+=(t.y-c.y)*.14;c.R+=(t.R-c.R)*.14;c.sh=t.sh});\n      if(d.win&&sl[d.win]&&(ph.p==='fly'||ph.p==='done')){winner=d.win;const pts=icePath(d,sl[d.win]),L=[];let tot=0;for(let i=1;i\u003cpts.length;i++){const l=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);L.push(l);tot+=l}\n        const s=ph.p==='done'?1:Math.min(1,ph.s),e=1-Math.pow(1-s,2.2),tg=e*tot;let acc=0,i=0;while(i\u003cL.length-1&&acc+L[i]\u003ctg){acc+=L[i];i++}const k=Math.min(1,(tg-acc)/L[i]);px=pts[i][0]+(pts[i+1][0]-pts[i][0])*k;py=pts[i][1]+(pts[i+1][1]-pts[i][1])*k;over=s>=1}\n      d.players.forEach(p=>{const c=IC.pos[p.id],x=c.x*W,y=c.y*W,dim=over&&winner&&p.id!==winner;g.globalAlpha=dim?.35:1;\n        if(over&&p.id===winner){g.strokeStyle='rgba(255,215,0,'+(.5+.5*Math.sin(now/120))+')';g.lineWidth=8;g.beginPath();g.arc(x,y,c.R+8,0,7);g.stroke()}\n        g.fillStyle=icol(p.id);g.shadowColor=icol(p.id);g.shadowBlur=14;g.beginPath();g.arc(x,y,c.R,0,7);g.fill();g.shadowBlur=0;g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=3;g.stroke();\n        g.fillStyle='#fff';g.font='900 '+Math.round(c.R*.8)+'px Rubik,system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText((p.n[0]||'?').toUpperCase(),x,y+1);\n        g.textBaseline='alphabetic';g.font='800 15px Rubik,system-ui,sans-serif';g.fillStyle='#dbe8ff';g.fillText((p.id===S.u.id?'Ты':p.n).slice(0,10)+' '+(c.sh*100).toFixed(0)+'%',x,y+c.R+18);g.globalAlpha=1})}\n    const cx=px*W,cy=py*W;g.fillStyle='rgba(0,0,0,.25)';g.beginPath();g.ellipse(cx+4,cy+7,20,9,0,0,7);g.fill();g.fillStyle='#14141c';g.shadowColor='#000';g.shadowBlur=12;g.beginPath();g.arc(cx,cy,19,0,7);g.fill();g.shadowBlur=0;g.strokeStyle='#8ab4ff';g.lineWidth=3;g.beginPath();g.arc(cx,cy,13,0,7);g.stroke();\n    const st=$('#ist');\n    g.textAlign='center';\n    if(!d){st.textContent='…'}\n    else if(ph.p==='wait'){st.textContent='Ожидание игроков';const t='❄ Ожидание игроков';g.font='900 30px Rubik,system-ui,sans-serif';const w=g.measureText(t).width+44;g.fillStyle='rgba(255,255,255,.8)';g.beginPath();g.roundRect?g.roundRect(W/2-w/2,W*.62-30,w,60,30):g.rect(W/2-w/2,W*.62-30,w,60);g.fill();g.fillStyle='#1d4ed8';g.fillText(t,W/2,W*.62+10)}\n    else if(ph.p==='count'){st.textContent='Старт через '+Math.ceil(ph.left/1000)+' с';g.fillStyle='rgba(255,255,255,.9)';g.font='900 120px Rubik,system-ui,sans-serif';g.fillText(Math.ceil(ph.left/1000),W/2,W*.2)}\n    else if(ph.p==='fly')st.textContent='Шайба летит!';\n    else{const w=d.players.find(p=>p.id===d.win);st.textContent=w?'Победил '+w.n:'…'}\n    T.raf=requestAnimationFrame(f)};f()}\nfunction iceDraw(){IC.pos={};IC.mode==='h'?iceDrawH():iceDrawT()}\n/* ---------- ТРЕЙД (свободный) ---------- */\nlet trP=null,trSel=new Set();\nfunction vTrade(m){\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003ch2>🤝 Трейд\u003c/h2>\u003cdiv class=\"sub\" style=\"margin-bottom:10px\">Отправляй монеты и подарки любому игроку просто так, или меняйся предметами.\u003c/div>\n  \u003cdiv class=\"card\">\u003cinput type=\"text\" id=\"tq\" placeholder=\"@ник или ID игрока\" autocapitalize=\"none\">\u003cdiv style=\"height:10px\">\u003c/div>\u003cbutton class=\"btn\" id=\"tf\">Найти игрока\u003c/button>\u003c/div>\u003cdiv id=\"tr\">\u003c/div>\u003cbutton class=\"btn gl\" id=\"tsw\" style=\"margin-top:12px\">🔄 Обмен предметами\u003c/button>\u003cdiv style=\"height:14px\">\u003c/div>\u003c/div>`;\n  $('#tsw').onclick=()=>{S.sub='tr';go('inv')};\n  $('#tf').onclick=async()=>{const r=await api('find',{q:$('#tq').value});if(r.err)return;trP=r.p;trSel.clear();trShow()};\n  if(trP)trShow()}\nfunction trShow(){const p=trP;if(!p||!$('#tr'))return;\n  $('#tr').innerHTML=`\u003cdiv class=\"card\">\u003cdiv class=\"row\">\u003cdiv class=\"av\" style=\"width:46px;height:46px;font-size:20px\">${esc((p.name[0]||'?').toUpperCase())}\u003c/div>\u003cdiv class=\"sp\">\u003cb>${esc(p.name)}\u003c/b>\u003cdiv class=\"sub\">${p.uname?'@'+esc(p.uname)+' · ':''}Ур. ${p.level}\u003c/div>\u003c/div>\u003c/div>\u003c/div>\n  \u003cdiv class=\"card\">\u003ch3>💸 Отправить монеты\u003c/h3>\u003cinput type=\"number\" inputmode=\"numeric\" id=\"tcoin\" placeholder=\"Сколько монет\">\u003cdiv style=\"height:10px\">\u003c/div>\u003cbutton class=\"btn ok\" id=\"tcs\">Отправить монеты\u003c/button>\u003cdiv class=\"sub\" style=\"margin-top:6px\">Переводы доступны после 3 000 заработанных монет, до 300 000 в день\u003c/div>\u003c/div>\n  \u003cdiv class=\"card\">\u003ch3>🎁 Подарить предметы\u003c/h3>${S.inv.length?`\u003cdiv class=\"grid\" id=\"tgi\">${S.inv.map(it=>itemEl(it,{cls:trSel.has(it.id)?'sel':''})).join('')}\u003c/div>\u003cdiv style=\"height:10px\">\u003c/div>\u003cbutton class=\"btn ${trSel.size?'':'dis'}\" id=\"tgs\">Подарить выбранные (${trSel.size})\u003c/button>`:'\u003cdiv class=\"sub\">У тебя пока нет предметов\u003c/div>'}\u003c/div>`;\n  $('#tcs').onclick=async()=>{const a=Math.floor(+$('#tcoin').value||0);if(a\u003c10){toast('Минимум 10');return}const r=await api('send_coins',{to:p.id,amount:a});if(r.ok){hapN('success');toast('Отправлено '+fmt(a)+' 🪙 → '+r.to);$('#tcoin').value=''}};\n  document.querySelectorAll('#tgi .it').forEach(e=>e.onclick=()=>{const id=+e.dataset.id;trSel.has(id)?trSel.delete(id):trSel.add(id);e.classList.toggle('sel');hap();$('#tgs').className='btn '+(trSel.size?'':'dis');$('#tgs').textContent='Подарить выбранные ('+trSel.size+')'});\n  const gs=$('#tgs');if(gs)gs.onclick=async()=>{if(!trSel.size)return;const ids=[...trSel],g=await api('gift',{to:p.id,ids});if(g.sent){S.inv=S.inv.filter(x=>!g.sent.includes(x.id));trSel.clear();hapN('success');toast('Подарок отправлен 🎁');trShow()}}}\n/* ---------- ПРОФИЛЬ ---------- */\n/* ---------- профиль: подразделы ---------- */\nlet meView=null;\nconst meBack=()=>`\u003cbutton class=\"btn gl sm\" onclick=\"meView=null;render()\" style=\"margin-bottom:10px\">← Назад\u003c/button>`;\nconst tAgo=ts=>{const d=new Date(ts),n=new Date(),p=x=>String(x).padStart(2,'0');return (d.toDateString()===n.toDateString()?'':p(d.getDate())+'.'+p(d.getMonth()+1)+' ')+p(d.getHours())+':'+p(d.getMinutes())};\nasync function vHist(m){m.innerHTML='\u003cdiv class=\"page\">'+meBack()+'\u003ch2>📜 История игр\u003c/h2>\u003cdiv class=\"sub\">Загрузка…\u003c/div>\u003c/div>';\n  const r=await api('hist');if(meView!=='hist'||!r.h)return;const tot=r.h.reduce((s,x)=>s+x.net,0);\n  m.innerHTML=`\u003cdiv class=\"page\">${meBack()}\u003ch2>📜 История игр\u003c/h2>\u003cdiv class=\"card\">\u003cdiv class=\"row\">\u003cdiv class=\"sp sub\">Последние ${r.h.length} игр\u003c/div>\u003cb style=\"color:${tot>=0?'var(--ok)':'var(--bad)'}\">${tot>0?'+':''}${full(tot)} 🪙\u003c/b>\u003c/div>\u003c/div>\n  \u003cdiv class=\"card\">${r.h.length?r.h.map(x=>`\u003cdiv class=\"srow\">\u003cdiv class=\"sp\">\u003cb>${esc(x.game)}\u003c/b>\u003cdiv class=\"sub\">${tAgo(x.ts)}\u003c/div>\u003c/div>\u003cb style=\"color:${x.net>=0?'var(--ok)':'var(--bad)'}\">${x.net>0?'+':''}${full(x.net)} 🪙\u003c/b>\u003c/div>`).join(''):'\u003cdiv class=\"sub\">Пока пусто\u003c/div>'}\u003c/div>\u003cdiv class=\"sub\" style=\"text-align:center\">В истории — мгновенные игры и комнаты с друзьями\u003c/div>\u003c/div>`}\nasync function vAch(m){m.innerHTML='\u003cdiv class=\"page\">'+meBack()+'\u003ch2>🏅 Достижения\u003c/h2>\u003cdiv class=\"sub\">Загрузка…\u003c/div>\u003c/div>';\n  const r=await api('ach');if(meView!=='ach'||!r.ach)return;const cur=r.cur||{};\n  m.innerHTML=`\u003cdiv class=\"page\">${meBack()}\u003ch2>🏅 Достижения\u003c/h2>\n  \u003cdiv class=\"card\">\u003ch3>Титул\u003c/h3>\u003cdiv class=\"sub\" style=\"margin-bottom:8px\">Показывается рядом с ником. Открывается за достижения\u003c/div>\u003cdiv class=\"chips\">\u003cdiv class=\"chip ${!cur.title?'on':''}\" data-t=\"\">Без титула\u003c/div>${r.ach.filter(a=>a.done).map(a=>`\u003cdiv class=\"chip ${cur.title===a.name?'on':''}\" data-t=\"${esc(a.name)}\">${a.ic} ${esc(a.name)}\u003c/div>`).join('')}\u003c/div>\u003c/div>\n  \u003cdiv class=\"card\">\u003ch3>Рамка аватара\u003c/h3>\u003cdiv class=\"sub\">Открывается с лигами\u003c/div>\u003cdiv class=\"row\" style=\"flex-wrap:wrap\">\u003cdiv class=\"frm no-f ${!cur.frame?'sel':''}\" data-f=\"\" style=\"background:var(--g)\">${esc((S.u.name||'?')[0]||'?')}\u003c/div>${r.frames.map(f=>`\u003cdiv class=\"frm av fr-${f.id} ${f.ok?'':'no'} ${cur.frame===f.id?'sel':''}\" ${f.ok?`data-f=\"${f.id}\"`:''}>${esc((S.u.name||'?')[0]||'?')}\u003c/div>`).join('')}\u003c/div>\u003c/div>\n  \u003cdiv class=\"card\">\u003ch3>Значки · ${r.ach.filter(a=>a.done).length}/${r.ach.length}\u003c/h3>${r.ach.map(a=>`\u003cdiv class=\"ach ${a.done?'done':''}\">\u003cdiv class=\"ic\">${a.ic}\u003c/div>\u003cdiv class=\"sp\">\u003cb>${esc(a.name)}\u003c/b>\u003cdiv class=\"pbar\" style=\"margin:6px 0 2px\">\u003ci style=\"width:${Math.floor(a.prog/a.goal*100)}%\">\u003c/i>\u003c/div>\u003cdiv class=\"sub\">${fmt(a.prog)} / ${fmt(a.goal)}\u003c/div>\u003c/div>${a.done?'\u003cb style=\"color:var(--ok)\">✓\u003c/b>':''}\u003c/div>`).join('')}\u003c/div>\u003c/div>`;\n  const eq=async o=>{const x=await api('equip',{title:o.title!=null?o.title:cur.title||'',frame:o.frame!=null?o.frame:cur.frame||''});if(x.u){hap();S.u=x.u;vAch($('#main'))}};\n  m.querySelectorAll('[data-t]').forEach(e=>e.onclick=()=>eq({title:e.dataset.t}));m.querySelectorAll('[data-f]').forEach(e=>e.onclick=()=>eq({frame:e.dataset.f}))}\nasync function vLg(m){m.innerHTML='\u003cdiv class=\"page\">'+meBack()+'\u003ch2>🏆 Лига\u003c/h2>\u003cdiv class=\"sub\">Загрузка…\u003c/div>\u003c/div>';\n  const r=await api('league');if(meView!=='lg'||!r.lg)return;const l=r.lg,nx=l.next,pr=nx?Math.min(100,Math.floor((l.turn-l.all[l.k].from)/(nx.from-l.all[l.k].from)*100)):100;\n  m.innerHTML=`\u003cdiv class=\"page\">${meBack()}\u003ch2>🏆 Лига\u003c/h2>\n  \u003cdiv class=\"card\" style=\"text-align:center\">\u003cdiv style=\"font-size:54px;filter:drop-shadow(0 0 16px ${l.c})\">${l.e}\u003c/div>\u003ch3 style=\"margin:4px 0;color:${l.c}\">${l.n}\u003c/h3>\u003cdiv class=\"sub\">Рейкбэк ${l.pct}% от дневного проигрыша · оборот ${full(l.turn)} 🪙\u003c/div>\n  \u003cdiv class=\"pbar\" style=\"margin:12px 0 4px\">\u003ci style=\"width:${pr}%\">\u003c/i>\u003c/div>\u003cdiv class=\"sub\">${nx?`До «${nx.e} ${nx.n}»: ${full(Math.max(0,nx.from-l.turn))} 🪙 оборота`:'Максимальная лига 🎉'}\u003c/div>\u003c/div>\n  \u003cdiv class=\"card\">\u003ch3>Рейкбэк\u003c/h3>\u003cdiv class=\"big\" style=\"text-align:center\">${full(l.rb)} 🪙\u003c/div>\u003cdiv class=\"sub\" style=\"text-align:center;margin:4px 0 10px\">Накоплено · копится, можно забрать каждый день после 21:00\u003c/div>\n  \u003cbutton class=\"btn ${l.canClaim&&l.rb>0?'ok':'dis'}\" id=\"rbc\">${l.canClaim?'Забрать рейкбэк':'Доступно с 21:00'}\u003c/button>\u003c/div>\n  \u003cdiv class=\"card\">\u003ch3>Все лиги\u003c/h3>${l.all.map((x,i)=>`\u003cdiv class=\"lgc ${i===l.k?'me':''}\">\u003cdiv style=\"font-size:30px\">${x.e}\u003c/div>\u003cdiv class=\"sp\">\u003cb>${x.n}\u003c/b>\u003cdiv class=\"sub\">от ${fmt(x.from)} оборота\u003c/div>\u003c/div>\u003cb>${x.pct}%\u003c/b>\u003c/div>`).join('')}\u003cdiv class=\"sub\">Оборот — сумма всех твоих ставок. Рейкбэк считается от чистого проигрыша за день, чтобы нельзя было накручивать.\u003c/div>\u003c/div>\u003c/div>`;\n  $('#rbc').onclick=async()=>{const x=await api('rb_claim');if(x.got){hapN('success');toast('+'+full(x.got)+' 🪙');vLg($('#main'))}}}\nfunction vSet(m){const chip=(k,v,l)=>`\u003cdiv class=\"chip ${SET[k]===v?'on':''}\" data-k=\"${k}\" data-v=\"${v}\">${l}\u003c/div>`;\n  m.innerHTML=`\u003cdiv class=\"page\">${meBack()}\u003ch2>⚙️ Настройки\u003c/h2>\u003cdiv class=\"card\">\u003cdiv class=\"srow\">\u003cb class=\"sp\">Язык\u003c/b>\u003cdiv class=\"chips\">${chip('lang','ru','🇷🇺 RU')}${chip('lang','en','🇬🇧 EN')}\u003c/div>\u003c/div>\n  \u003cdiv class=\"srow\">\u003cb class=\"sp\">Тема\u003c/b>\u003cdiv class=\"chips\">${chip('theme','dark','🌙')}${chip('theme','light','☀️')}${chip('theme','auto','Авто')}\u003c/div>\u003c/div>\n  \u003cdiv class=\"srow\">\u003cb class=\"sp\">🔊 Звук\u003c/b>\u003cdiv class=\"chips\">${chip('snd',1,'Вкл')}${chip('snd',0,'Выкл')}\u003c/div>\u003c/div>\n  \u003cdiv class=\"srow\">\u003cb class=\"sp\">❄️ Снег\u003c/b>\u003cdiv class=\"chips\">${chip('snow',1,'Вкл')}${chip('snow',0,'Выкл')}\u003c/div>\u003c/div>\n  \u003cdiv class=\"srow\">\u003cb class=\"sp\">📳 Вибрация\u003c/b>\u003cdiv class=\"chips\">${chip('vib',1,'Вкл')}${chip('vib',0,'Выкл')}\u003c/div>\u003c/div>\u003c/div>\n  \u003cbutton class=\"btn gl\" id=\"sh\">❓ Как играть\u003c/button>\u003cdiv style=\"height:10px\">\u003c/div>\u003cbutton class=\"btn gl\" id=\"sw\">👋 Показать приветствие\u003c/button>\u003c/div>`;\n  m.querySelectorAll('[data-k]').forEach(e=>e.onclick=()=>{const k=e.dataset.k,v=isNaN(+e.dataset.v)?e.dataset.v:+e.dataset.v;const lg=SET.lang!==v&&k==='lang';SET[k]=v;saveSet();if(lg){location.reload();return}if(k==='theme')applyTheme();hap('medium');vSet(m)});\n  $('#sh').onclick=()=>{meView='how';render()};$('#sw').onclick=()=>showWelcome()}\nconst HOW=[['🪙 Клик','Тапай по кнопке — получай монеты. Энергия восстанавливается со временем; улучшай силу и запас в магазине улучшений.'],\n['🚀 Краш','Сделай ставку до старта. Ракета растёт, множитель идёт вверх — успей нажать «Забрать» до взрыва.'],\n['📦 Кейсы','Открывай кейсы и получай подарки. Подарки можно продать за монеты, подарить, обменять или поставить в апгрейд. Ежедневный кейс бесплатный.'],\n['💣 Мины / 🗼 Башня','Открывай безопасные клетки, множитель растёт. Попал на мину — ставка сгорает. Можно забрать в любой момент.'],\n['🎯 Иксы','Общее колесо x2–x50 для всех игроков онлайн. Ставь на выпавший множитель.'],\n['⚡ Апгрейд','Выбери предмет или монеты и множитель. Чем больше икс — тем меньше шанс.'],\n['🪙 Монетка / 🃏 Карточки / 🎰 Слоты / 🦆 Утка','Быстрые игры на удачу. Условия выплат показаны на экране каждой игры.'],\n['🎡 Колесо удачи','Бесплатно раз в день. Призы до 50 000 монет.'],\n['⚔️ Дуэли / 🥊 Битвы','Бросай вызов другим игрокам. Победитель забирает банк.'],\n['🏒 Айс-арена','Общая арена: чем больше ставка, тем больше территории. Шайба выбирает победителя.'],\n['🤝 С друзьями','Создай комнату, отправь код или ссылку — и играйте: крестики-нолики, камень-ножницы-бумага, башни, викторина, сейф, кости, золотая жила. Победитель забирает банк минус 5%. После игры жми «Реванш».'],\n['🏆 Лига и рейкбэк','Чем больше оборот, тем выше лига. Рейкбэк копится от дневных проигрышей — забирай после 21:00 в профиле.'],\n['👥 Друзья','Приглашай по реферальной ссылке: получаешь 10% от проигрышей друга и видишь, кто онлайн. Кнопка «Позвать» отправит ему приглашение в игру.'],\n['⚠️ Важно','Все монеты — игровые. Их нельзя купить или вывести.']];\nfunction vHow(m){m.innerHTML=`\u003cdiv class=\"page\">${meBack()}\u003ch2>❓ Как играть\u003c/h2>\u003cdiv class=\"card hw\">${HOW.map(h=>`\u003cdetails>\u003csummary>${h[0]}\u003c/summary>\u003cp>${h[1]}\u003c/p>\u003c/details>`).join('')}\u003c/div>\u003c/div>`}\nfunction showWelcome(){const w=document.createElement('div');w.className='wel';document.body.appendChild(w);\n  const ch=(k,v,l)=>`\u003cdiv class=\"chip ${SET[k]===v?'on':''}\" data-k=\"${k}\" data-v=\"${v}\">${l}\u003c/div>`;\n  const u=S.u||{},dOk=!(u.dailyIn>0);\n  w.innerHTML=`\u003cdiv class=\"logo\">🎮\u003c/div>\u003ch2 style=\"text-align:center;margin:6px 0\">Добро пожаловать в MPlay\u003c/h2>\u003cdiv class=\"sub\" style=\"text-align:center;margin-bottom:16px\">Выбери язык и тему\u003c/div>\n  \u003cdiv class=\"card\">\u003cdiv class=\"srow\">\u003cb class=\"sp\">Язык\u003c/b>\u003cdiv class=\"chips\">${ch('lang','ru','🇷🇺 Русский')}${ch('lang','en','🇬🇧 English')}\u003c/div>\u003c/div>\u003cdiv class=\"srow\">\u003cb class=\"sp\">Тема\u003c/b>\u003cdiv class=\"chips\">${ch('theme','dark','🌙 Тёмная')}${ch('theme','light','☀️ Светлая')}\u003c/div>\u003c/div>\u003c/div>\n  \u003ch3 style=\"margin:16px 4px 8px\">Подарки для старта\u003c/h3>\n  \u003cdiv class=\"card\">\u003cdiv class=\"row\">\u003cdiv style=\"font-size:38px\">🎁\u003c/div>\u003cdiv class=\"sp\">\u003cb>Бесплатный кейс\u003c/b>\u003cdiv class=\"sub\">${dOk?'Доступно сейчас':'Откроется позже'}\u003c/div>\u003c/div>\u003cbutton class=\"btn sm\" id=\"wc\" style=\"width:auto\">Открыть кейс\u003c/button>\u003c/div>\u003c/div>\n  \u003cdiv class=\"card\">\u003cdiv class=\"row\">\u003cdiv style=\"font-size:38px\">🎡\u003c/div>\u003cdiv class=\"sp\">\u003cb>Бесплатная рулетка\u003c/b>\u003cdiv class=\"sub\">${u.wheel?'Доступно сейчас':'Раз в день'}\u003c/div>\u003c/div>\u003cbutton class=\"btn sm\" id=\"ww\" style=\"width:auto\">Крутить колесо\u003c/button>\u003c/div>\u003c/div>\n  \u003cbutton class=\"btn\" id=\"wg\" style=\"margin-top:6px\">Начать играть\u003c/button>\u003cdiv style=\"height:8px\">\u003c/div>\u003cbutton class=\"btn gl\" id=\"wh\">❓ Как играть\u003c/button>`;\n  if(SET.lang==='en')trNode(w);\n  const done=()=>{SET.seen=1;saveSet();w.remove()};\n  w.querySelectorAll('[data-k]').forEach(e=>e.onclick=()=>{const k=e.dataset.k,v=e.dataset.v;if(SET[k]===v)return;SET[k]=v;saveSet();if(k==='lang'){location.reload();return}applyTheme();w.remove();showWelcome()});\n  $('#wg').onclick=done;$('#wc').onclick=()=>{done();go('cases')};$('#ww').onclick=()=>{done();S.tab='games';gameView='wheel';moveInd();render()};$('#wh').onclick=()=>{done();S.tab='me';meView='how';moveInd();render()}}\nasync function friendsCard(){const b=$('#frl');if(!b)return;const r=await api('friends',{_q:1});if(!r.friends||!$('#frl'))return;\n  b.innerHTML=r.friends.length?r.friends.map(f=>`\u003cdiv class=\"srow\">\u003cdiv class=\"av fr-${f.frame||'x'}\" style=\"width:38px;height:38px;font-size:17px\">${esc((f.name[0]||'?').toUpperCase())}\u003c/div>\u003cdiv class=\"sp\">\u003cb>${esc(f.name)}\u003c/b>${f.title?`\u003cspan class=\"ttl\">${esc(f.title)}\u003c/span>`:''}\u003cdiv class=\"sub\">\u003cspan class=\"dot ${f.online?'on':''}\">\u003c/span>${f.online?'онлайн':'не в сети'}${f.inviter?' · пригласил тебя':''}\u003c/div>\u003c/div>\u003cbutton class=\"btn sm\" data-inv=\"${f.id}\" data-nm=\"${esc(f.name)}\" style=\"width:auto\">Позвать\u003c/button>\u003c/div>`).join(''):'\u003cdiv class=\"sub\">Пока никого. Отправь реферальную ссылку другу — он появится здесь\u003c/div>';\n  b.querySelectorAll('[data-inv]').forEach(e=>e.onclick=()=>inviteSheet(e.dataset.inv,e.dataset.nm))}\nfunction inviteSheet(uid,nm){let g='ttt',st=0;sheet(`\u003ch3>Позвать ${esc(nm)} в игру\u003c/h3>\u003cdiv class=\"chips\" id=\"ig\" style=\"margin:10px 0\">${Object.keys(FG).map(k=>`\u003cdiv class=\"chip ${k===g?'on':''}\" data-g=\"${k}\">${FG[k][0]} ${FG[k][1]}\u003c/div>`).join('')}\u003c/div>\u003cdiv class=\"chips\" id=\"is\" style=\"margin-bottom:12px\">${[0,100,500,1000].map(x=>`\u003cdiv class=\"chip ${x===st?'on':''}\" data-s=\"${x}\">${x?fmt(x)+' 🪙':'Без ставки'}\u003c/div>`).join('')}\u003c/div>\u003cbutton class=\"btn ok\" id=\"ii\">Отправить приглашение\u003c/button>`);\n  $('#ig').onclick=e=>{const c=e.target.closest('[data-g]');if(!c)return;g=c.dataset.g;$('#ig').querySelectorAll('.chip').forEach(x=>x.classList.toggle('on',x===c))};\n  $('#is').onclick=e=>{const c=e.target.closest('[data-s]');if(!c)return;st=+c.dataset.s;$('#is').querySelectorAll('.chip').forEach(x=>x.classList.toggle('on',x===c))};\n  $('#ii').onclick=async()=>{const r=await api('friend_invite',{uid,game:g,stake:st});if(r.room){hapN('success');closeSheet();toast('Приглашение отправлено');roomOpen(r.room)}}}\nasync function vMe(m){const u=S.u;if(meView)return({hist:vHist,ach:vAch,lg:vLg,set:vSet,how:vHow})[meView](m);m.innerHTML='\u003cdiv class=\"page\">\u003cdiv class=\"sub\">Загрузка…\u003c/div>\u003c/div>';\n  const p=await api('profile',{id:u.id});if(!p.p||S.tab!=='me')return;const q=p.p,link=`https://t.me/${S.meta.bot}?start=ref_${u.id}`;\n  m.innerHTML=`\u003cdiv class=\"page\">\u003ch2>Профиль\u003c/h2>\u003cdiv class=\"card\">\u003cdiv class=\"row\">\u003cdiv class=\"av ${q.frame?'fr-'+q.frame:''}\">${esc((q.name[0]||'?').toUpperCase())}\u003c/div>\u003cdiv class=\"sp\">\u003ch3 style=\"margin:0\">${esc(q.name)}${q.title?`\u003cspan class=\"ttl\">${esc(q.title)}\u003c/span>`:''}\u003c/h3>\u003cdiv class=\"sub\">${q.uname?'@'+esc(q.uname)+' · ':''}Уровень ${q.level}\u003c/div>\u003c/div>\u003c/div>\n  \u003cdiv class=\"stat\" style=\"margin-top:12px\">\u003cdiv>\u003cspan class=\"sub\">Состояние\u003c/span>\u003cb>${fmt(q.worth)} 🪙\u003c/b>\u003c/div>\u003cdiv>\u003cspan class=\"sub\">Заработано\u003c/span>\u003cb style=\"color:#3ddc84\">${fmt(q.earned)} 🪙\u003c/b>\u003c/div>\u003cdiv>\u003cspan class=\"sub\">Проиграно\u003c/span>\u003cb style=\"color:#ff6b7a\">${fmt(q.lost)} 🪙\u003c/b>\u003c/div>\u003cdiv>\u003cspan class=\"sub\">Кейсов открыто\u003c/span>\u003cb>${q.opened}\u003c/b>\u003c/div>\u003cdiv>\u003cspan class=\"sub\">Лучший дроп\u003c/span>\u003cb>${fmt(q.best)} 🪙\u003c/b>\u003c/div>\u003cdiv>\u003cspan class=\"sub\">Побед\u003c/span>\u003cb>${q.wins}\u003c/b>\u003c/div>\u003cdiv>\u003cspan class=\"sub\">Серия входов\u003c/span>\u003cb>${q.streak} дн.\u003c/b>\u003c/div>\u003cdiv>\u003cspan class=\"sub\">Тапов\u003c/span>\u003cb>${fmt(q.tapped)}\u003c/b>\u003c/div>\u003c/div>\n  ${p.top.length?`\u003cdiv class=\"sub\" style=\"margin:12px 0 6px\">Лучшие предметы\u003c/div>\u003cdiv class=\"mini\">${p.top.map(i=>itemEl(i)).join('')}\u003c/div>`:''}\u003c/div>\n  \u003cdiv class=\"card\">\u003ch3>👥 Реферальная ссылка\u003c/h3>\u003cdiv class=\"sub\" style=\"margin-bottom:8px\">Ты получаешь \u003cb>10% от проигрышей\u003c/b> друзей. Когда друг наберёт 3000 монет, вы оба получите +2500\u003c/div>\u003cinput type=\"text\" readonly value=\"${link}\" id=\"rl\">\u003cdiv class=\"row\" style=\"margin-top:10px\">\u003cbutton class=\"btn gl\" id=\"cp\">Копировать\u003c/button>\u003cbutton class=\"btn\" id=\"inv\">Позвать друга\u003c/button>\u003c/div>\u003c/div>\n  \u003cdiv class=\"card\">\u003ch3>👥 Друзья по ссылке\u003c/h3>\u003cdiv id=\"frl\">\u003cdiv class=\"sub\">Загрузка…\u003c/div>\u003c/div>\u003c/div>\n  \u003cdiv class=\"pgrid\">\u003cbutton class=\"btn gl\" onclick=\"go('inv')\">🎒 Инвентарь\u003c/button>\u003cbutton class=\"btn gl\" onclick=\"meView='hist';render()\">📜 История\u003c/button>\u003cbutton class=\"btn gl\" onclick=\"meView='ach';render()\">🏅 Достижения\u003c/button>\u003cbutton class=\"btn gl\" onclick=\"meView='lg';render()\">🏆 Лига\u003c/button>\u003cbutton class=\"btn gl\" onclick=\"meView='how';render()\">❓ Как играть\u003c/button>\u003cbutton class=\"btn gl\" onclick=\"meView='set';render()\">⚙️ Настройки\u003c/button>\u003c/div>\u003c/div>`;friendsCard();\n  $('#cp').onclick=()=>copyTxt(link,'Ссылка скопирована');\n  $('#inv').onclick=()=>{const tx='🎮 Залетай в MPlay: краш, мины, кейсы с подарками и дуэли! Играем на игровые монеты.';const url='https://t.me/share/url?url='+encodeURIComponent(link)+'&text='+encodeURIComponent(tx);tg&&tg.openTelegramLink?tg.openTelegramLink(url):window.open(url)}}\n\nfunction bonusPopup(){const b=S.u.bonus;if(!b||!b.can)return;\n  sheet(`\u003cdiv style=\"text-align:center\">\u003cdiv style=\"font-size:54px\">🎁\u003c/div>\u003ch3>Ежедневный бонус\u003c/h3>\u003cdiv class=\"sub\" style=\"margin-bottom:12px\">День ${b.day} из 7 · серия ${b.streak} дн.\u003c/div>\u003cdiv class=\"big\">+${b.reward} 🪙\u003c/div>\u003cbutton class=\"btn ok\" id=\"bq\">Забрать\u003c/button>\u003cdiv style=\"height:8px\">\u003c/div>\u003cbutton class=\"btn gl\" onclick=\"closeSheet()\">Позже\u003c/button>\u003c/div>`);\n  $('#bq').onclick=async()=>{const r=await api('bonus');if(r.got){hapN('success');toast('+'+r.got+' 🪙')}closeSheet();if(S.tab==='tasks')vTasks($('#main'))}}\n/* ---------- МОНЕТКА ---------- */\nlet coinSide=0,coinBusy=0;\nfunction vCoin(m){\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003ch2>🪙 Монетка\u003c/h2>${betBox('bet',LAST.coin||100)}\n  \u003cdiv class=\"card\" style=\"text-align:center\">\u003cdiv class=\"cf\" id=\"cf\">\u003cspan id=\"cft\">?\u003c/span>\u003c/div>\u003cdiv class=\"big\" id=\"cr2\" style=\"margin-top:12px\"> \u003c/div>\u003cdiv class=\"sub\" id=\"ci\">Угадай сторону · выигрыш ×1.94\u003c/div>\u003c/div>\n  \u003cdiv class=\"row\" style=\"margin-bottom:12px\">\u003cbutton class=\"btn gl cs ${coinSide===0?'on':''}\" data-s=\"0\">🦅 Орёл\u003c/button>\u003cbutton class=\"btn gl cs ${coinSide===1?'on':''}\" data-s=\"1\">Решка\u003c/button>\u003c/div>\n  \u003cbutton class=\"btn\" id=\"cgo\">Бросить\u003c/button>\u003c/div>`;\n  bindBet('bet',v=>LAST.coin=v);\n  document.querySelectorAll('.cs').forEach(b=>b.onclick=()=>{coinSide=+b.dataset.s;document.querySelectorAll('.cs').forEach(x=>x.classList.toggle('on',+x.dataset.s===coinSide));hap()});\n  $('#cgo').onclick=async()=>{if(coinBusy)return;coinBusy=1;const f=$('#cf');f.className='cf spin';$('#cr2').textContent=' ';$('#ci').textContent='Монетка в воздухе…';\n    const r=await api('coin',{bet:getBet('bet'),side:coinSide});\n    if(r.err){coinBusy=0;f.className='cf';$('#ci').textContent='Угадай сторону · выигрыш ×1.94';return}\n    await sleep(1100);f.className='cf '+(r.win?'w':'l');$('#cft').textContent=r.res===0?'О':'Р';\n    $('#cr2').textContent=r.win?'+'+full(r.pay)+' 🪙':'−'+full(getBet('bet'));$('#cr2').style.color=r.win?'var(--ok)':'var(--bad)';\n    $('#ci').textContent=(r.res===0?'Выпал орёл':'Выпала решка');hapN(r.win?'success':'error');coinBusy=0}}\n/* ---------- КАРТОЧКИ (выше / ниже) ---------- */\nconst RK=['','','2','3','4','5','6','7','8','9','10','J','Q','K','A'],SU=['♠','♥','♦','♣'];\nconst cardEl=(c,k=0,cls='')=>{const su=SU[(c+k)%4],red=su==='♥'||su==='♦';return `\u003cdiv class=\"pc ${red?'rd':''} ${cls}\">\u003ci>${RK[c]}${su}\u003c/i>\u003cb>${su}\u003c/b>\u003ci class=\"b\">${RK[c]}${su}\u003c/i>\u003c/div>`};\nlet hiloBusy=0;\nfunction vHilo(m){const h=S.hilo;\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003ch2>🃏 Карточки\u003c/h2>${h?'':betBox('bet',LAST.hilo||100)}\n  \u003cdiv class=\"card\" style=\"text-align:center\">\u003cdiv class=\"big\" id=\"hm\">${h?'×'+h.mult.toFixed(2):'×1.00'}\u003c/div>\u003cdiv class=\"sub\" id=\"hi2\">${h?'Ставка '+full(h.bet)+' · следующая карта выше или ниже?':'Увидишь карту — угадай, следующая выше или ниже. Одинаковая карта — проигрыш.'}\u003c/div>\n  \u003cdiv class=\"hc\" id=\"hcd\">${h?cardEl(h.card,S.hk||0):'\u003cdiv class=\"pc back\">\u003cb>?\u003c/b>\u003c/div>'}\u003c/div>\u003c/div>\n  ${h?`\u003cdiv class=\"row\" style=\"margin-bottom:10px\">\u003cbutton class=\"btn\" id=\"hhi\" ${h.mHi?'':'disabled'}>⬆️ Выше ×${h.mHi||'—'}\u003c/button>\u003cbutton class=\"btn\" id=\"hlo\" ${h.mLo?'':'disabled'}>⬇️ Ниже ×${h.mLo||'—'}\u003c/button>\u003c/div>\n  \u003cdiv class=\"row\">\u003cbutton class=\"btn gl\" id=\"hsk\">🔄 Другая карта\u003c/button>\u003cbutton class=\"btn ${h.steps?'ok':'dis'}\" id=\"hcs\">Забрать ${full(Math.floor(h.bet*h.mult))}\u003c/button>\u003c/div>`:`\u003cbutton class=\"btn\" id=\"hgo\">Начать\u003c/button>`}\u003c/div>`;\n  if(!h){bindBet('bet',v=>LAST.hilo=v);$('#hgo').onclick=async()=>{const r=await api('hilo',{bet:getBet('bet')});if(!r.err){S.hilo=r.hilo;S.hk=0;hap('medium');vHilo($('#main'))}};return}\n  const guess=async d=>{if(hiloBusy)return;hiloBusy=1;const r=await api('hilo_guess',{dir:d});\n    if(r.err){hiloBusy=0;if(r.err==='Нет активной игры'){S.hilo=null;vHilo($('#main'))}return}\n    S.hk=(S.hk||0)+1;const cd=$('#hcd');cd.innerHTML=cardEl(r.next,S.hk,'flip');\n    if(r.boom){hapN('error');S.hilo=null;cd.firstChild.classList.add('lose');$('#hm').textContent='−'+full(r.lost);$('#hi2').textContent='Не угадал';await sleep(1400);hiloBusy=0;vHilo($('#main'))}\n    else{hap('medium');S.hilo=r.hilo;await sleep(650);hiloBusy=0;vHilo($('#main'))}};\n  $('#hhi').onclick=()=>guess('hi');$('#hlo').onclick=()=>guess('lo');\n  $('#hsk').onclick=async()=>{if(hiloBusy)return;const r=await api('hilo_skip');if(!r.err){S.hilo=r.hilo;S.hk=(S.hk||0)+1;vHilo($('#main'))}};\n  $('#hcs').onclick=async()=>{if(hiloBusy||!h.steps)return;const r=await api('hilo_cash');if(!r.err){hapN('success');S.hilo=null;$('#hm').textContent='+'+full(r.win)+' 🪙';$('#hi2').textContent='Забрал ×'+r.mult.toFixed(2);await sleep(1300);vHilo($('#main'))}}}\n/* ---------- С ДРУЗЬЯМИ ---------- */\nconst FG={ttt:['⭕','Крестики-нолики','2 игрока'],rps:['✊','Камень-ножницы-бумага','До 2 побед'],tw:['🗼','Башни 1×1','Кто первый на мину — проиграл'],quiz:['🧠','Викторина','2–6 игроков · 7 вопросов'],safe:['🔐','Сейф','Угадай код 1–100 · 2–6 игроков'],dice:['🎲','Кости','Кто выбросит больше · до 2 побед'],gold:['⛏','Золотая жила','2–4 игрока · найди золото']};\nlet RM={id:null,v:null,off:0,html:''},rmStake=0;\nconst rmNow=()=>Date.now()+RM.off;\nfunction vFriends(m){\n  if(RM.id)return vRoom(m);\n  m.innerHTML=`\u003cdiv class=\"page\">${bnr()}\u003ch2>С друзьями\u003c/h2>\u003cdiv id=\"myr\">\u003c/div>\n  \u003cdiv class=\"card\">\u003cdiv class=\"sub\" style=\"margin-bottom:6px\">Ставка с каждого игрока (0 — играем просто так)\u003c/div>\u003cinput type=\"number\" inputmode=\"numeric\" id=\"rst\" value=\"${rmStake}\">\n  \u003cdiv class=\"chips\" style=\"margin-top:8px\">${[0,100,500,1000,5000].map(x=>`\u003cdiv class=\"chip\" data-s=\"${x}\">${x?fmt(x):'Без ставки'}\u003c/div>`).join('')}\u003c/div>\u003c/div>\n  \u003cdiv class=\"tiles\">${Object.keys(FG).map((g,i)=>`\u003cdiv class=\"tile ${i===Object.keys(FG).length-1?'w':''}\" data-f=\"${g}\">\u003cdiv class=\"e\">${FG[g][0]}\u003c/div>${i===Object.keys(FG).length-1?'\u003cdiv>':''}\u003cb>${FG[g][1]}\u003c/b>\u003cdiv class=\"sub\">${FG[g][2]}\u003c/div>${i===Object.keys(FG).length-1?'\u003c/div>':''}\u003c/div>`).join('')}\u003c/div>\n  \u003cdiv class=\"card\">\u003ch3>Есть код комнаты?\u003c/h3>\u003cdiv class=\"row\">\u003cinput id=\"rcode\" placeholder=\"Код\" maxlength=\"8\" style=\"text-transform:uppercase\">\u003cbutton class=\"btn sm\" id=\"rjoin\">Зайти\u003c/button>\u003c/div>\u003c/div>\n  \u003cdiv class=\"sub\" style=\"text-align:center\">Победитель забирает банк минус 5%. Ничья — ставки возвращаются.\u003c/div>\u003c/div>`;\n  $('#rst').oninput=e=>rmStake=Math.max(0,Math.floor(+e.target.value||0));\n  m.querySelectorAll('[data-s]').forEach(e=>e.onclick=()=>{rmStake=+e.dataset.s;$('#rst').value=rmStake;hap()});\n  m.querySelectorAll('[data-f]').forEach(e=>e.onclick=async()=>{hap();const r=await api('rm_new',{game:e.dataset.f,stake:rmStake});if(r.room)roomOpen(r.room)});\n  $('#rjoin').onclick=()=>{const c=$('#rcode').value.trim().toUpperCase();if(c)roomJoin(c)};\n  api('rm_my',{_q:1}).then(r=>{const b=$('#myr');if(!b||!r.rooms||!r.rooms.length)return;b.innerHTML=`\u003cdiv class=\"card\">\u003ch3>Мои комнаты\u003c/h3>${r.rooms.map(x=>`\u003cdiv class=\"row prow\" data-o=\"${x.id}\" style=\"padding:8px 0\">\u003cdiv style=\"font-size:24px\">${FG[x.game][0]}\u003c/div>\u003cdiv class=\"sp\">\u003cb>${x.gname}\u003c/b>\u003cdiv class=\"sub\">${x.st==='wait'?'Ждём игроков ('+x.n+')':'Идёт игра'}${x.stake?' · '+fmt(x.stake)+' 🪙':''} · ${x.id}\u003c/div>\u003c/div>\u003cbutton class=\"btn sm\">Открыть\u003c/button>\u003c/div>`).join('')}\u003c/div>`;\n    b.querySelectorAll('[data-o]').forEach(e=>e.onclick=()=>roomOpen(e.dataset.o))})}\nasync function roomJoin(id){const r=await api('rm_join',{id});if(r.room){S.tab='friends';gameView=null;moveInd();roomOpen(r.room)}}\nfunction roomOpen(v){if(typeof v==='string'){RM.id=v;RM.v=null}else{RM.id=v.id;RM.v=v;RM.off=v.now-Date.now()}RM.html='';RM.doneAt=0;S.tab='friends';moveInd();render()}\nfunction rmExit(){RM.id=null;RM.v=null;RM.html='';render()}\nfunction vRoom(m){\n  m.innerHTML=`\u003cdiv class=\"page\">\u003cbutton class=\"btn gl sm\" id=\"rbk\" style=\"margin-bottom:10px\">← Назад\u003c/button>\u003cdiv id=\"rb\">\u003c/div>\u003c/div>`;\n  $('#rbk').onclick=rmExit;$('#rb').onclick=rmClick;RM.html='';rmDraw();T.rmOn=true;T.rmI=setInterval(rmClock,250);rmPoll()}\nasync function rmPoll(){if(!T.rmOn||!RM.id)return;clearTimeout(T.rmT);const id=RM.id;const r=await api('rm_get',{id,_q:1});if(!T.rmOn||RM.id!==id)return;\n  if(r.room){RM.v=r.room;RM.off=r.room.now-Date.now();rmDraw()}else if(r.err){RM.id=null;toast(r.err);render();return}\n  if(RM.v&&RM.v.st==='done'){RM.doneAt=RM.doneAt||Date.now();if(Date.now()-RM.doneAt>240000)return;T.rmT=setTimeout(rmPoll,3000);return}T.rmT=setTimeout(rmPoll,RM.v&&RM.v.st==='play'?(RM.v.game==='quiz'?1000:1200):2000)}\nfunction rmClock(){const e=$('#rtm');if(!e)return;const l=Math.max(0,+e.dataset.end-rmNow());e.textContent=Math.ceil(l/1000)+' с';const b=$('#rbar');if(b)b.style.width=Math.min(100,l/+e.dataset.tot*100)+'%'}\nconst rmLink=id=>(S.applink?S.applink+(S.applink.includes('?')?'&':'?')+'startapp=r_'+id:`https://t.me/${S.meta.bot}?start=room_${id}`);\nfunction rmShare(){const v=RM.v,l=rmLink(v.id),t=`${FG[v.game][0]} Го играть в «${v.gname}»${v.stake?' на '+v.stake+' монет':''}! Заходи 👇`;const u='https://t.me/share/url?url='+encodeURIComponent(l)+'&text='+encodeURIComponent(t);if(tg&&tg.openTelegramLink)tg.openTelegramLink(u);else window.open(u,'_blank')}\nfunction rmClick(e){const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;\n  if(a==='share')return rmShare();\n  if(a==='inl'){try{tg.switchInlineQuery('room_'+RM.id,['users','groups','channels'])}catch(_){toast('Включи inline-режим у бота (/setinline)')}return}\n  if(a==='copy')return copyTxt(rmLink(RM.id),'Ссылка скопирована');\n  if(a==='copycode')return copyTxt(RM.id,'Код скопирован');\n  if(a==='lobby')return rmExit();\n  if(a==='rematch'){hap('medium');return api('rm_rematch',{id:RM.id}).then(r=>{if(r.room)roomOpen(r.room)})}\n  if(a==='start')return rmCall('rm_start');\n  if(a==='leave'){if(RM.v.st==='play'&&!confirm('Сдаться?'))return;return rmLeave()}\n  if(a==='go'){const n=+($('#sn')||{}).value;return rmCall('rm_act',{n})}\n  rmCall('rm_act',{i:b.dataset.i!=null?+b.dataset.i:undefined,c:b.dataset.c,n:b.dataset.n!=null?+b.dataset.n:undefined},b.dataset.c==null?0:0)}\nasync function rmCall(p,x={}){hap();const r=await api(p,Object.assign({id:RM.id},x));if(r.room){RM.v=r.room;RM.off=r.room.now-Date.now();rmDraw();if(RM.v.st==='done')RM.doneAt=RM.doneAt||Date.now()}}\nasync function rmLeave(){const r=await api('rm_leave',{id:RM.id});if(r.gone){RM.id=null;render()}else if(r.room){RM.v=r.room;rmDraw()}}\nconst pn=(v,id)=>{const p=v.p.find(x=>x.id===id);return p?esc(p.name):'?'};\nfunction rmHead(v){return `\u003cdiv class=\"card\">\u003cdiv class=\"row\">\u003cdiv style=\"font-size:34px\">${FG[v.game][0]}\u003c/div>\u003cdiv class=\"sp\">\u003cb>${v.gname}\u003c/b>\u003cdiv class=\"sub\">Код ${v.id} · ${v.stake?'ставка '+full(v.stake)+' 🪙 · банк '+full(Math.floor(v.stake*v.p.length*.95))+' 🪙':'без ставки'}\u003c/div>\u003c/div>\u003c/div>\n  \u003cdiv class=\"chips\" style=\"margin-top:10px\">${v.p.map((p,i)=>`\u003cdiv class=\"chip ${i===v.me?'on':''}\">${esc(p.name)}\u003c/div>`).join('')}\u003c/div>\u003c/div>`}\nfunction rmTimer(end,tot){return `\u003cdiv class=\"rbar\">\u003ci id=\"rbar\">\u003c/i>\u003c/div>\u003cdiv class=\"sub\" style=\"text-align:center\">Осталось \u003cb id=\"rtm\" data-end=\"${end}\" data-tot=\"${tot}\">\u003c/b>\u003c/div>`}\nfunction rmRes(v){const r=v.res;if(!r)return '';const win=r.w.includes(v.p[v.me]&&v.p[v.me].id),amt=v.stake?Math.floor(v.stake*v.p.length*.95/Math.max(1,r.w.length)):0;\n  const title=!r.w.length?'🤝 Ничья':win?'🎉 Победа!':'😔 Проигрыш';\n  return `\u003cdiv class=\"card rres ${!r.w.length?'':win?'w':'l'}\">\u003cdiv class=\"big\">${title}\u003c/div>\u003cdiv class=\"sub\" style=\"text-align:center\">${esc(r.why||'')}${r.w.length?'\u003cbr>Победитель: '+r.w.map(i=>pn(v,i)).join(', '):''}\u003c/div>\n  ${v.stake?`\u003cdiv class=\"big\" style=\"font-size:22px;margin-top:6px;color:${!r.w.length?'var(--t)':win?'var(--ok)':'var(--bad)'}\">${!r.w.length?'Ставка возвращена':win?'+'+full(amt)+' 🪙':'−'+full(v.stake)+' 🪙'}\u003c/div>`:''}\n  ${v.me>=0&&v.p.length>=2?`\u003cbutton class=\"btn ok\" data-a=\"rematch\" style=\"margin-top:12px\">🔁 Реванш${v.next?' — войти':''}\u003c/button>\u003cdiv style=\"height:8px\">\u003c/div>`:''}\u003cbutton class=\"btn gl\" data-a=\"lobby\" style=\"margin-top:4px\">В меню\u003c/button>\u003c/div>`}\nfunction rmDraw(){const v=RM.v,box=$('#rb');if(!v||!box)return;let h=rmHead(v);\n  if(v.st==='wait'){h+=`\u003cdiv class=\"card\" style=\"text-align:center\">\u003cdiv class=\"sub\">${v.p.length\u003cv.min?'Ждём друзей… ('+v.p.length+'/'+v.max+')':'Все в сборе ('+v.p.length+'/'+v.max+')'}\u003c/div>\n    \u003cdiv class=\"big\" data-a=\"copycode\" style=\"letter-spacing:6px;margin:8px 0\">${v.id}\u003c/div>\u003cdiv class=\"sub\" style=\"margin-top:-4px;margin-bottom:8px\">нажми на код, чтобы скопировать\u003c/div>\n    \u003cbutton class=\"btn\" data-a=\"share\">📨 Пригласить друга\u003c/button>\u003cdiv class=\"row\" style=\"margin-top:8px\">\u003cbutton class=\"btn gl sm sp\" data-a=\"copy\">🔗 Ссылка\u003c/button>\u003cbutton class=\"btn gl sm sp\" data-a=\"inl\">💬 Через бота\u003c/button>\u003c/div>\u003c/div>\n    ${FG[v.game]&&v.max>2?(v.p[v.me]&&v.p[v.me].id===v.host?`\u003cbutton class=\"btn ${v.p.length>=v.min?'ok':'dis'}\" data-a=\"start\">▶️ Начать игру\u003c/button>`:'\u003cdiv class=\"sub\" style=\"text-align:center\">Игру начнёт хозяин комнаты\u003c/div>'):''}\n    \u003cbutton class=\"btn gl\" data-a=\"leave\" style=\"margin-top:10px\">Выйти${v.stake?' (вернём ставку)':''}\u003c/button>`}\n  else{h+=v.last?rmBody(v):'';if(v.st==='play'&&v.p.length===2)h+=`\u003cbutton class=\"btn gl sm\" data-a=\"leave\" style=\"margin-top:6px\">🏳️ Сдаться\u003c/button>`}\n  if(v.res)h+=rmRes(v);\n  if(h===RM.html)return;RM.html=h;const sn=$('#sn'),sv=sn&&sn.value,sf=sn&&document.activeElement===sn;box.innerHTML=h;const n2=$('#sn');if(n2&&sv!=null){n2.value=sv;if(sf)n2.focus()}rmClock();fixCoins(box)}\nfunction rmBody(v){const g=v.game,me=v.me;\n  if(g==='ttt'){const my=v.turn===me&&!v.res,ln=(v.res&&v.res.line)||[];\n    return `\u003cdiv class=\"card\">\u003cdiv class=\"sub\" style=\"text-align:center;margin-bottom:8px\">${v.res?'':my?'🟢 Твой ход ('+(me===0?'✕':'○')+')':'Ходит '+pn(v,v.p[v.turn].id)}\u003c/div>\u003cdiv class=\"ttt\">${[...v.b].map((c,i)=>`\u003cbutton class=\"tt ${c==='X'?'x':c==='O'?'o':''} ${ln.includes(i)?'ln':''}\" ${my&&c==='.'?`data-a=\"m\" data-i=\"${i}\"`:''}>${c==='X'?'✕':c==='O'?'○':''}\u003c/button>`).join('')}\u003c/div>${v.res?'':rmTimer(v.last+60000,60000)}\u003c/div>`}\n  if(g==='rps'){const E={r:'✊',p:'✋',s:'✌️'},opp=1-me;\n    return `\u003cdiv class=\"card\">\u003cdiv class=\"row\" style=\"justify-content:center;gap:24px\">\u003cdiv style=\"text-align:center\">\u003cdiv class=\"sub\">${pn(v,v.p[0].id)}\u003c/div>\u003cdiv class=\"big\">${v.sc[0]}\u003c/div>\u003c/div>\u003cdiv class=\"big\">:\u003c/div>\u003cdiv style=\"text-align:center\">\u003cdiv class=\"sub\">${pn(v,v.p[1].id)}\u003c/div>\u003cdiv class=\"big\">${v.sc[1]}\u003c/div>\u003c/div>\u003c/div>\n    \u003cdiv class=\"rpsh\">${v.h.map(x=>`\u003cspan>${E[x[0]]} ${E[x[1]]}\u003c/span>`).join('')}\u003c/div>\n    ${v.res?'':v.mine?`\u003cdiv class=\"sub\" style=\"text-align:center;margin:12px 0\">Ты выбрал ${E[v.mine]} · ждём соперника…\u003c/div>`:`\u003cdiv class=\"row\" style=\"margin-top:12px\">${['r','s','p'].map(c=>`\u003cbutton class=\"btn gl rp\" data-a=\"m\" data-c=\"${c}\">${E[c]}\u003c/button>`).join('')}\u003c/div>`}\n    ${v.res?'':rmTimer(v.last+45000,45000)}\u003c/div>`}\n  if(g==='tw'){const col=i=>{const hs=v.h.slice(-3),ch=v.chosen[i],mine=i===me&&!v.res;\n      return `\u003cdiv class=\"twc\">\u003cdiv class=\"nk\">${pn(v,v.p[i].id)} · ряд ${v.rows[i]+1}${!v.res&&ch&&i!==me?' · ✓':''}\u003c/div>\n      ${hs.map(x=>`\u003cdiv class=\"twr2 old\">${[0,1,2].map(c=>`\u003cdiv class=\"tc ${x.m[i]===c?'b':''} ${x.p[i]===c?(x.hit[i]?'bx':'s'):''}\">${x.m[i]===c?'💣':x.p[i]===c?'💎':''}\u003c/div>`).join('')}\u003c/div>`).join('')}\n      \u003cdiv class=\"twr2 cur\">${[0,1,2].map(c=>mine&&!ch?`\u003cbutton class=\"tc\" data-a=\"m\" data-i=\"${c}\">?\u003c/button>`:`\u003cdiv class=\"tc ${ch&&i===me&&v.mine===c?'s':''}\">${ch&&i===me&&v.mine===c?'✓':'?'}\u003c/div>`).join('')}\u003c/div>\u003c/div>`};\n    return `\u003cdiv class=\"card\">\u003cdiv class=\"twg\">${col(me>=0?me:0)}${col(me>=0?1-me:1)}\u003c/div>\u003cdiv class=\"sub\" style=\"text-align:center;margin-top:6px;font-size:12px\">Выбери клетку в своём ряду. Мина — проигрыш, обе мины — ряд заново\u003c/div>${v.res?'':rmTimer(v.last+45000,45000)}\u003c/div>`}\n  if(g==='quiz'){const sc=v.sc||{},rank=v.p.slice().sort((a,b)=>(sc[b.id]||0)-(sc[a.id]||0));\n    const board=`\u003cdiv class=\"card\">\u003ch3>Очки\u003c/h3>${rank.map((p,i)=>`\u003cdiv class=\"row\" style=\"padding:4px 0\">\u003cdiv style=\"width:22px\">${i+1}.\u003c/div>\u003cdiv class=\"sp\">${esc(p.name)}${i===0&&(sc[p.id]||0)>0?' 👑':''}\u003c/div>\u003cb>${sc[p.id]||0}\u003c/b>\u003c/div>`).join('')}\u003c/div>`;\n    if(v.res)return board;\n    if(v.qi\u003c0)return `\u003cdiv class=\"card\" style=\"text-align:center\">\u003cdiv class=\"big\">Приготовься!\u003c/div>\u003cdiv class=\"sub\">Викторина начинается…\u003c/div>\u003c/div>`;\n    const q=v.q;if(!q)return board;\n    return `\u003cdiv class=\"card\">\u003cdiv class=\"sub\" style=\"text-align:center\">Вопрос ${q.i+1} из ${v.qn}\u003c/div>\u003cdiv class=\"qt\">${esc(q.t)}\u003c/div>\n    ${q.show?'':rmTimer(q.end,15000)}\n    \u003cdiv class=\"qo\">${q.o.map((o,k)=>{let c='';if(q.show){if(k===q.c)c='ok';else if(k===q.mine)c='no'}else if(k===q.mine)c='on';return `\u003cbutton class=\"btn gl qb ${c}\" ${q.mine\u003c0&&!q.show?`data-a=\"m\" data-c=\"${k}\"`:''}>${esc(o)}\u003c/button>`}).join('')}\u003c/div>\n    \u003cdiv class=\"sub\" style=\"text-align:center;margin-top:8px\">${q.show?(q.mine\u003c0?'Ты не ответил':q.mine===q.c?'✅ Верно!':'❌ Неверно'):q.mine>=0?'Ответ принят · ответили '+q.got+' из '+v.p.length:'Отвечай быстрее — больше очков'}\u003c/div>\u003c/div>${board}`}\n  if(g==='dice'){const F=n=>'⚀⚁⚂⚃⚄⚅'[n-1],pair=a=>a?`\u003cspan class=\"dc\">${F(a[0])}\u003c/span>\u003cspan class=\"dc\">${F(a[1])}\u003c/span>`:'',oth=1-me;\n    return `\u003cdiv class=\"card\">\u003cdiv class=\"row\" style=\"justify-content:center;gap:24px\">\u003cdiv style=\"text-align:center\">\u003cdiv class=\"sub\">${pn(v,v.p[0].id)}\u003c/div>\u003cdiv class=\"big\">${v.sc[0]}\u003c/div>\u003c/div>\u003cdiv class=\"big\">:\u003c/div>\u003cdiv style=\"text-align:center\">\u003cdiv class=\"sub\">${pn(v,v.p[1].id)}\u003c/div>\u003cdiv class=\"big\">${v.sc[1]}\u003c/div>\u003c/div>\u003c/div>\n    ${v.h.slice(-3).map(x=>`\u003cdiv class=\"row\" style=\"justify-content:center;font-size:15px;margin-top:6px\">\u003cspan>${pair(x[0])}\u003c/span>\u003cb>${x[0][0]+x[0][1]}\u003c/b>\u003cspan class=\"sub\">:\u003c/span>\u003cb>${x[1][0]+x[1][1]}\u003c/b>\u003cspan>${pair(x[1])}\u003c/span>\u003c/div>`).join('')}\n    ${v.res?'':v.mine?`\u003cdiv style=\"text-align:center;margin-top:10px\">${pair(v.mine)}\u003cdiv class=\"sub\">Ты выбросил ${v.mine[0]+v.mine[1]} · ждём соперника…\u003c/div>\u003c/div>`:`\u003cbutton class=\"btn\" data-a=\"m\" style=\"margin-top:14px\">🎲 Бросить кубики\u003c/button>`}\n    ${v.res?'':rmTimer(v.last+45000,45000)}\u003c/div>`}\n  if(g==='gold'){const my=v.turn===me&&!v.res,cur=v.p[v.turn],H=['🔵','🟡','🟠','🔥'],cell={};(v.op||[]).forEach(o=>{if(o.i>=0)cell[o.i]=o.h});\n    return `\u003cdiv class=\"card\">\u003cdiv class=\"sub\" style=\"text-align:center\">${v.res?'':my?'🟢 Твой ход — открой клетку':'Ходит '+esc(cur.name)}\u003c/div>\n    \u003cdiv class=\"gg\">${Array.from({length:25},(_,i)=>{const h=cell[i];const open=h!==undefined;const lab=h==='gold'?'🏆':open?H[h]:(v.res&&v.gold===i?'🏆':'');return `\u003cbutton class=\"gc ${open?'o':''} ${h==='gold'||(v.res&&v.gold===i)?'gd':''}\" ${my&&!open?`data-a=\"m\" data-i=\"${i}\"`:''}>${lab}\u003c/button>`}).join('')}\u003c/div>\n    \u003cdiv class=\"sub\" style=\"text-align:center\">🔥 вплотную · 🟠 близко · 🟡 далеко · 🔵 холодно\u003c/div>${v.res?'':rmTimer(v.last+30000,30000)}\u003c/div>`}\n  if(g==='safe'){const my=v.turn===me&&!v.res,cur=v.p[v.turn];\n    return `\u003cdiv class=\"card\" style=\"text-align:center\">\u003cdiv class=\"sub\">Код сейфа от 1 до 100 · он где-то между\u003c/div>\u003cdiv class=\"big safe\">${v.lo+1} … ${v.hi-1}\u003c/div>\n    ${v.res?`\u003cdiv class=\"sub\">Код был \u003cb>${v.secret}\u003c/b>\u003c/div>`:my?`\u003cdiv class=\"sub\" style=\"margin:8px 0\">🟢 Твой ход\u003c/div>\u003cdiv class=\"row\">\u003cinput id=\"sn\" type=\"number\" inputmode=\"numeric\" placeholder=\"1–100\">\u003cbutton class=\"btn sm\" data-a=\"go\">Ввести\u003c/button>\u003c/div>`:`\u003cdiv class=\"sub\" style=\"margin-top:6px\">Ходит ${esc(cur.name)}\u003c/div>`}\n    ${v.res?'':rmTimer(v.last+30000,30000)}\u003c/div>\n    \u003cdiv class=\"card\">\u003ch3>Попытки\u003c/h3>${v.g.length?v.g.slice().reverse().slice(0,12).map(x=>`\u003cdiv class=\"row\" style=\"padding:3px 0\">\u003cdiv class=\"sp\">${pn(v,x.u)}\u003c/div>\u003cb>${x.n||'—'}\u003c/b>\u003cdiv style=\"width:90px;text-align:right\" class=\"sub\">${x.h==='='?'🔓 верно':x.h==='>'?'⬆️ больше':x.h==='\u003c'?'⬇️ меньше':'пропуск'}\u003c/div>\u003c/div>`).join(''):'\u003cdiv class=\"sub\">Пока никто не пробовал\u003c/div>'}\u003c/div>`}\n  return ''}\n/* ---------- баннеры сверху ---------- */\nfunction bnr(){const u=S.u,a=[];\n  if(u.wheel)a.push(['wheel','🎡','Бесплатная рулетка','Крути и получи монеты']);\n  if(u.bonus&&u.bonus.can)a.push(['bonus','🎁','Бонус дня +'+full(u.bonus.reward),'Нажми, чтобы забрать']);\n  if(S.tkReady>0)a.push(['tasks','📋','Задания: '+S.tkReady+' готово','Забери награды']);\n  return a.length?`\u003cdiv class=\"bnrs\">${a.map(b=>`\u003cdiv class=\"bnr\" data-bn=\"${b[0]}\">\u003ci>${b[1]}\u003c/i>\u003cdiv>\u003cb>${b[2]}\u003c/b>\u003csmall>${b[3]}\u003c/small>\u003c/div>\u003c/div>`).join('')}\u003c/div>`:''}\ndocument.addEventListener('click',async e=>{const b=e.target.closest('[data-bn]');if(!b)return;hap();const k=b.dataset.bn;\n  if(k==='wheel'){S.tab='games';gameView='wheel';moveInd();render()}\n  else if(k==='tasks')go('tasks');\n  else if(k==='bonus'){const r=await api('bonus');if(r.got){hapN('success');toast('+'+full(r.got)+' 🪙');render()}}});\n/* ---------- КОЛЕСО УДАЧИ ---------- */\nlet wBusy=0;\nfunction vWheel(m){const W=S.meta.wheel,n=W.length,cols=['#1d4ed8','#0ea5e9','#2563ff','#22d3ee','#3b82f6','#6366f1','#f59e0b','#f97316','#ef4444'];\n  const segs=W.map((w,i)=>({a0:i*360/n,a1:(i+1)*360/n,c:cols[i%cols.length],t:fmt(w)}));\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003ch2>🎡 Колесо удачи\u003c/h2>\u003cdiv class=\"sub\" style=\"margin-bottom:6px\">Бесплатно раз в день. Призы от 100 до 50 000 монет.\u003c/div>\n  \u003cdiv class=\"wheelw\" style=\"width:300px;height:300px;--r:141px;margin:10px auto 0\">${wheelSvg(segs)}\u003cdiv class=\"wcen\">\u003cspan style=\"font-size:30px\">🎡\u003c/span>\u003c/div>${arrowHtml()}\u003c/div>\n  \u003cdiv class=\"big\" id=\"wr\" style=\"margin:10px 0\"> \u003c/div>\u003cbutton class=\"btn ${S.u.wheel?'':'dis'}\" id=\"wgo\">${S.u.wheel?'Крутить бесплатно':'Приходи завтра'}\u003c/button>\n  \u003cdiv class=\"card\" style=\"margin-top:14px\">\u003cdiv class=\"sub\">Призы: ${W.map(w=>fmt(w)).join(' · ')} 🪙\u003c/div>\u003c/div>\u003c/div>`;\n  $('#wgo').onclick=async()=>{if(wBusy||!S.u.wheel)return;wBusy=1;const r=await api('wheel');if(r.err){wBusy=0;return}\n    const n2=W.length,tg=(r.idx+.15+Math.random()*.7)*360/n2;await spinArrow($('#arr'),tg,4600);\n    hapN('success');$('#wr').innerHTML='+'+full(r.prize)+' 🪙';$('#wgo').className='btn dis';$('#wgo').textContent='Приходи завтра';wBusy=0}}\n/* ---------- СЛОТЫ ---------- */\nlet slBusy=0;\nfunction vSlots(m){const sy=S.meta.slotSym;\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003ch2>🎰 Слоты\u003c/h2>${betBox('bet',LAST.slots||100)}\n  \u003cdiv class=\"card\">\u003cdiv class=\"slots\" id=\"sl\">${[0,1,2].map(i=>`\u003cdiv class=\"reel\">\u003cspan id=\"r${i}\">${sy[i*2]}\u003c/span>\u003c/div>`).join('')}\u003c/div>\u003cdiv class=\"big\" id=\"sr\" style=\"margin-top:10px\"> \u003c/div>\u003cdiv class=\"sub\" id=\"si\" style=\"text-align:center\">Три одинаковых — выигрыш. Два одинаковых — тоже что-то вернётся\u003c/div>\u003c/div>\n  \u003cbutton class=\"btn\" id=\"sgo\">Крутить\u003c/button>\n  \u003cdiv class=\"card\" style=\"margin-top:12px\">\u003ch3>Выплаты (три в ряд)\u003c/h3>\u003cdiv class=\"pt\">${sy.map((s,i)=>`\u003cspan>${s}${s}${s} \u003cb>×${S.meta.slot3[i]}\u003c/b>\u003c/span>`).join('')}\u003c/div>\u003c/div>\u003c/div>`;\n  bindBet('bet',v=>LAST.slots=v);\n  $('#sgo').onclick=async()=>{if(slBusy)return;slBusy=1;$('#sr').textContent=' ';const r=await api('slots',{bet:getBet('bet')});if(r.err){slBusy=0;return}\n    const timers=[0,1,2].map(i=>setInterval(()=>{$('#r'+i)&&($('#r'+i).textContent=sy[Math.floor(Math.random()*sy.length)])},70));\n    for(let i=0;i\u003c3;i++){await sleep(700+i*450);clearInterval(timers[i]);if($('#r'+i)){$('#r'+i).textContent=sy[r.reels[i]];hap()}}\n    if($('#sr')){$('#sr').innerHTML=r.pay>0?'+'+full(r.pay)+' 🪙':'Не повезло';$('#sr').style.color=r.pay>getBet('bet')?'var(--ok)':r.pay>0?'var(--t)':'var(--bad)'}hapN(r.pay>getBet('bet')?'success':'error');slBusy=0}}\n/* ---------- УТКА ---------- */\nlet duckD=1,duckBusy=0;\nfunction vDuck(m){const dk=S.duck,D=S.meta.duckD,df=dk?dk.diff:duckD,d=D[df],f=.97/d.p,N=d.steps,steps=dk?dk.steps:0;\n  m.innerHTML=`\u003cdiv class=\"page\">${back()}\u003ch2>🦆 Утка\u003c/h2>\n  ${dk?'':betBox('bet',LAST.duck||100)+`\u003cdiv class=\"card\">\u003cdiv class=\"sub\" style=\"margin-bottom:8px\">Сложность\u003c/div>\u003cdiv class=\"seg\" style=\"margin:0\">${D.map((x,i)=>`\u003cbutton data-d=\"${i}\" class=\"${i==duckD?'on':''}\">${x.n} · ${Math.round(x.p*100)}%\u003c/button>`).join('')}\u003c/div>\u003cdiv class=\"sub\" style=\"margin-top:6px\">Шанс не поскользнуться на каждом прыжке. Прыжков до берега: ${N}.\u003c/div>\u003c/div>`}\n  \u003cdiv class=\"card\">\u003cdiv class=\"big\" id=\"dm\">${dk?'×'+dk.mult.toFixed(2):'×1.00'}\u003c/div>\u003cdiv class=\"sub\" style=\"text-align:center\" id=\"di\">${dk?'Ставка '+full(dk.bet)+' · следующий прыжок ×'+dk.next.toFixed(2):'Выбери ставку и сложность'}\u003c/div>\n  \u003cdiv class=\"river\" id=\"rv\">\u003cdiv class=\"bank0\">🌿\u003c/div>${Array.from({length:N},(_,k)=>`\u003cdiv class=\"pad ${k\u003csteps?'ok':''}\" data-k=\"${k}\">\u003csmall>×${Math.min(1000,Math.pow(f,k+1)).toFixed(2)}\u003c/small>\u003c/div>`).join('')}\u003cdiv class=\"isle\">🏝️\u003c/div>\u003cdiv class=\"duck\" id=\"dd\">🦆\u003c/div>\u003c/div>\u003c/div>\n  ${dk?`\u003cdiv class=\"row\">\u003cbutton class=\"btn\" id=\"djp\">🦆 Прыгнуть\u003c/button>\u003cbutton class=\"btn ${steps?'ok':'dis'}\" id=\"dcs\">Забрать ${full(Math.floor(dk.bet*dk.mult))}\u003c/button>\u003c/div>`:`\u003cbutton class=\"btn\" id=\"dgo\">Начать\u003c/button>`}\u003c/div>`;\n  const place=k=>{const rv=$('#rv'),dd=$('#dd');if(!rv||!dd)return;const tgt=k\u003c0?rv.querySelector('.bank0'):k>=N?rv.querySelector('.isle'):rv.querySelectorAll('.pad')[k];dd.style.left=(tgt.offsetLeft+tgt.offsetWidth/2-16)+'px';rv.scrollTo({left:Math.max(0,tgt.offsetLeft-120),behavior:'smooth'})};\n  setTimeout(()=>place(steps-1),30);\n  if(!dk){bindBet('bet',v=>LAST.duck=v);document.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{duckD=+b.dataset.d;vDuck($('#main'))});\n    $('#dgo').onclick=async()=>{const r=await api('duck_start',{bet:getBet('bet'),diff:duckD});if(!r.err){S.duck=r.duck;hap('medium');vDuck($('#main'))}};return}\n  const end=()=>{S.duck=null;duckBusy=0};\n  $('#djp').onclick=async()=>{if(duckBusy)return;duckBusy=1;const r=await api('duck_jump');if(r.err){duckBusy=0;if(r.err==='Нет активной игры'){S.duck=null;vDuck($('#main'))}return}\n    const dd=$('#dd');dd.classList.add('hop');setTimeout(()=>dd.classList.remove('hop'),450);\n    if(r.fall){place(S.duck.steps);await sleep(450);dd.textContent='💦';hapN('error');const pads=document.querySelectorAll('.pad');pads[S.duck.steps]&&pads[S.duck.steps].classList.add('bad');$('#dm').textContent='−'+full(r.lost);$('#di').textContent='Поскользнулась и упала!';end();await sleep(1600);vDuck($('#main'));return}\n    if(r.done){place(N);await sleep(500);hapN('success');$('#dm').textContent='+'+full(r.win)+' 🪙';$('#di').textContent='Добралась до берега! ×'+r.mult.toFixed(2);end();await sleep(1700);vDuck($('#main'));return}\n    S.duck=r.duck;place(r.duck.steps-1);hap('medium');await sleep(450);document.querySelectorAll('.pad')[r.duck.steps-1].classList.add('ok');\n    $('#dm').textContent='×'+r.duck.mult.toFixed(2);$('#di').textContent='Ставка '+full(r.duck.bet)+' · следующий прыжок ×'+r.duck.next.toFixed(2);$('#dcs').textContent='Забрать '+full(Math.floor(r.duck.bet*r.duck.mult));$('#dcs').className='btn ok';duckBusy=0};\n  $('#dcs').onclick=async()=>{if(duckBusy||!S.duck.steps)return;duckBusy=1;const r=await api('duck_cash');if(!r.err){hapN('success');$('#dm').textContent='+'+full(r.win)+' 🪙';$('#di').textContent='Забрал ×'+r.mult.toFixed(2);end();await sleep(1500);vDuck($('#main'))}else duckBusy=0}}\n/* ---------- ЗАДАНИЯ ---------- */\nasync function vTasks(m){const b=S.u.bonus,u=S.u,lock=u.dailyIn>0;\n  m.innerHTML=`\u003cdiv class=\"page\">\u003ch2>Задания\u003c/h2>\u003cdiv id=\"tk\">\u003cdiv class=\"sub\">Загрузка…\u003c/div>\u003c/div>\n  \u003cdiv class=\"card\">\u003cdiv class=\"row\">\u003ch3 class=\"sp\" style=\"margin:0\">📅 Ежедневный вход\u003c/h3>\u003cspan class=\"sub\">Серия: \u003cb>${b.streak} дн.\u003c/b>\u003c/span>\u003c/div>\u003cdiv class=\"sub\" style=\"margin:4px 0 12px\">Заходи каждый день — награда растёт до 7 000 монет. Пропустил день — серия начнётся заново.\u003c/div>\n  \u003cdiv class=\"days\">${b.rewards.map((r,i)=>`\u003cdiv class=\"dy ${(b.can?i+1\u003cb.day:i+1\u003c=b.day)?'dn':''} ${b.can&&i+1===b.day?'cur':''}\">\u003csmall>День ${i+1}\u003c/small>\u003cb>${r}\u003c/b>\u003c/div>`).join('')}\u003c/div>\n  \u003cbutton class=\"btn ${b.can?'ok':'dis'}\" id=\"bn\" style=\"margin-top:12px\">${b.can?'Забрать +'+b.reward+' 🪙':'Сегодня получено ✓'}\u003c/button>\u003c/div>\n  \u003cdiv class=\"card row\">\u003cdiv style=\"font-size:34px\">🎁\u003c/div>\u003cdiv class=\"sp\">\u003cb>Ежедневный кейс\u003c/b>\u003cdiv class=\"sub\">${lock?'Откроется через '+tm(u.dailyIn):'Бесплатно, можно открыть сейчас'}\u003c/div>\u003c/div>\u003cbutton class=\"btn sm\" id=\"dc\">Кейсы\u003c/button>\u003c/div>\n  \u003cdiv class=\"card row\">\u003cdiv style=\"font-size:34px\">📣\u003c/div>\u003cdiv class=\"sp\">\u003cb>Подписка на канал\u003c/b>\u003cdiv class=\"sub\">Скоро: подпишись и получи монеты\u003c/div>\u003c/div>\u003c/div>\u003c/div>`;\n  $('#bn').onclick=async()=>{const r=await api('bonus');if(r.got){hapN('success');toast('+'+r.got+' 🪙');vTasks($('#main'))}};\n  $('#dc').onclick=()=>go('cases');\n  const draw=tk=>{if(!$('#tk'))return;S.tkReady=tk.ready;\n    const sec=(k,title,left)=>{const x=tk[k];return `\u003cdiv class=\"card\">\u003cdiv class=\"row\">\u003ch3 class=\"sp\" style=\"margin:0\">${title}\u003c/h3>\u003cspan class=\"sub\">ещё ${tm(left)}\u003c/span>\u003c/div>\n      ${x.list.map(t=>`\u003cdiv class=\"tkr\">\u003cdiv class=\"sp\">\u003cb>${t.name}\u003c/b>\u003cdiv class=\"pbar\">\u003ci style=\"width:${t.prog/t.goal*100}%\">\u003c/i>\u003c/div>\u003cdiv class=\"sub\">${fmt(t.prog)} / ${fmt(t.goal)}\u003c/div>\u003c/div>${t.claimed?'\u003cspan class=\"sub\">✓\u003c/span>':`\u003cbutton class=\"btn sm ${t.prog>=t.goal?'ok':'dis'}\" data-t=\"${t.id}\">+${fmt(t.rew)} 🪙\u003c/button>`}\u003c/div>`).join('')}\n      \u003cdiv class=\"tkr chest\">\u003cdiv class=\"sp\">\u003cb>🎁 Сундук: выполни всё\u003c/b>\u003c/div>${x.chest.claimed?'\u003cspan class=\"sub\">✓\u003c/span>':`\u003cbutton class=\"btn sm ${x.chest.ready?'ok':'dis'}\" data-t=\"${x.chest.id}\">+${fmt(x.chest.rew)} 🪙\u003c/button>`}\u003c/div>\u003c/div>`};\n    $('#tk').innerHTML=sec('d','📋 Задания на день',tk.dayLeft)+sec('w','🏆 Задания на неделю',tk.weekLeft);fixCoins($('#tk'));\n    $('#tk').querySelectorAll('[data-t]').forEach(bt=>bt.onclick=async()=>{const r=await api('task_claim',{id:bt.dataset.t});if(r.got){hapN('success');toast('+'+fmt(r.got)+' 🪙');draw(r.tk)}})};\n  const r=await api('tasks');if(r.tk&&S.tab==='tasks')draw(r.tk)}\n/* ---------- старт ---------- */\n(async()=>{buildNav();$('#lv').onclick=()=>{flushTaps();stopTimers();meView=null;S.tab='me';gameView=null;moveInd();render()};moveInd();\n  const [mt,st]=await Promise.all([api('meta'),api('state')]);\n  if(!mt.gifts||!st.u){$('#main').innerHTML='\u003cdiv class=\"card\" style=\"margin-top:30px;text-align:center\">\u003ch3>Открой игру через бота\u003c/h3>\u003cdiv class=\"sub\">Эта страница работает только внутри Telegram\u003c/div>\u003c/div>';return}\n  S.meta=mt;S.inv=st.inv;S.mines=st.mines;S.tower=st.tower;S.hilo=st.hilo;S.duck=st.duck;S.tkReady=st.tkReady||0;S.applink=st.applink||'';S.tradesIn=st.tradesIn||0;moveInd();render();fixCoins(document.body);if(SET.lang==='en')trNode(document.body);\n  setInterval(()=>{if(S.u&&S.u.dailyIn>0)S.u.dailyIn=Math.max(0,S.u.dailyIn-1000)},1000);\n  window.addEventListener('resize',moveInd);document.addEventListener('visibilitychange',()=>{if(document.hidden)flushTaps()});\n  const sp=(tg&&tg.initDataUnsafe&&tg.initDataUnsafe.start_param)||'',rc=(Q.get('r')||((sp.match(/^r_([A-Z0-9]{4,8})$/i)||[])[1])||'').toUpperCase();\n  const d=+Q.get('d'),b=+Q.get('b'),ic=+Q.get('i');if(!SET.seen&&!rc&&!d&&!b&&!ic)showWelcome();if(rc){roomJoin(rc)}else if(ic){S.tab='games';gameView='ice';moveInd();render()}else if(d){S.tab='games';gameView='duel';moveInd();render();setTimeout(()=>duelJoin(d),400)}else if(b){S.tab='games';gameView='battle';moveInd();render();setTimeout(()=>battleJoin(b),400)}\n})();\n\u003c/script>\u003c/body>\u003c/html>\n";
