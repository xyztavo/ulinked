// copied from scripts/recomp/web/pad_protocol.mjs of the game repository by scripts/isaac/sync.mjs (sha256:f7f534a4ff23eebc).
// Edit it there and run `npm run isaac:sync`; this copy is overwritten.
// pad_protocol.mjs -- shared wire format and helpers for the QR phone joystick
// (the host page, the phone pad page, the Cloudflare Durable Object relay and
// the local development relay all import this module; keep it dependency-free).
//
// Room lifecycle (all over one WebSocket per endpoint):
//   host -> wss://<relay>/room/<CODE>?role=host&token=<secret>
//   pad  -> wss://<relay>/room/<CODE>?role=pad&pad=<padId>
// The relay pairs one pad with one host per room and forwards messages between
// them. The host is authoritative: it decides which player slot the pad gets,
// asks the relay to drop the pad ("bye"), and sends rumble back to the phone.
//
// Pad -> host:  {"t":"s","q":<seq 0..255>,"p":[buttons,lt,rt,lx,ly,rx,ry]}
//               {"t":"ping","a":<ms>}  {"t":"pong","a":<ms>}
// Host -> pad:  {"t":"r","l":<0..255>,"r":<0..255>}  {"t":"bye","why":"..."}
//               {"t":"slot","n":<0..3>}   which player the phone was given
//               {"t":"ping","a":<ms>}  {"t":"pong","a":<ms>}
// Relay -> both: {"t":"room","role":"host"|"pad","room":"<CODE>"}
//                {"t":"closed","reason":"..."}
// Relay -> host: {"t":"pad","ev":"joined"|"left","id":"<padId>"}

// XINPUT_GAMEPAD.wButtons bits (same values as gamepad.mjs XI).
export const PAD_BITS = Object.freeze({
  UP: 0x0001, DOWN: 0x0002, LEFT: 0x0004, RIGHT: 0x0008,
  START: 0x0010, BACK: 0x0020, LTHUMB: 0x0040, RTHUMB: 0x0080,
  LB: 0x0100, RB: 0x0200, A: 0x1000, B: 0x2000, X: 0x4000, Y: 0x8000,
});

export const PAD_CODE_LEN = 6;
// 32 unambiguous characters: no 0/O, 1/I/L.
export const PAD_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const PAD_CODE_RE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;

// Relay used by the deployed page when no ?padws= / window.isaacPadRelayUrl is
// set. The relay is the padrelay package of the umimic service
// (github.com/xyztavo/umimic), deployed on DisCloud, so the URL is the site's
// subdomain; change this constant (or pass ?padws=) when that subdomain differs.
export const DEFAULT_PAD_RELAY_URL = 'wss://umimic.discloud.app';
export const LOCAL_PAD_RELAY_PORT = 8787;
export const PAD_WS_PATH = '/pad/ws/room';
export const PAD_MAX_MESSAGE_BYTES = 1024;
export const PAD_STALE_MS = 2500;

export const NEUTRAL_PAD_STATE = Object.freeze({ buttons: 0, lt: 0, rt: 0, lx: 0, ly: 0, rx: 0, ry: 0 });

const clampInt = (v, lo, hi) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(lo, Math.min(hi, Math.round(n)));
};

// One pad snapshot in XInput shape: buttons 16-bit, triggers 0..255, thumbs
// -32768..32767 with up positive (the shape gamepad.mjs / boot_web.mjs expect).
export function normalizePadState(s) {
  const src = s && typeof s === 'object' ? s : {};
  return {
    buttons: clampInt(src.buttons, 0, 0xffff) & 0xffff,
    lt: clampInt(src.lt, 0, 255),
    rt: clampInt(src.rt, 0, 255),
    lx: clampInt(src.lx, -32768, 32767),
    ly: clampInt(src.ly, -32768, 32767),
    rx: clampInt(src.rx, -32768, 32767),
    ry: clampInt(src.ry, -32768, 32767),
  };
}

export function padStateKey(s) {
  const n = normalizePadState(s);
  return `${n.buttons}|${n.lt}|${n.rt}|${n.lx}|${n.ly}|${n.rx}|${n.ry}`;
}

export function padStatesEqual(a, b) {
  return padStateKey(a) === padStateKey(b);
}

// A stick axis in [-1, 1] -> a signed 16-bit thumb (negative scale 32768, as
// gamepad.mjs's thumb()). Up is positive: a screen-space y (down positive) must
// be negated by the caller.
export function stickAxis(v) {
  const x = Math.max(-1, Math.min(1, Number(v) || 0));
  return x < 0 ? Math.round(x * 32768) : Math.round(x * 32767);
}

// XInput sequences are compared as wrapping 8-bit counters (copied from coop.mjs).
export function isNewerPadSeq(seq, last) {
  if (typeof seq !== 'number' || typeof last !== 'number') return true;
  const d = (seq - last) & 0xff;
  return d > 0 && d < 128;
}

// ---- room codes and tokens ------------------------------------------------------

export function normalizePadCode(raw) {
  const s = String(raw == null ? '' : raw).trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return PAD_CODE_RE.test(s) && s.length === PAD_CODE_LEN ? s : null;
}

function randomBytes(n, cryptoObj) {
  const out = new Uint8Array(n);
  const c = cryptoObj || (typeof globalThis !== 'undefined' ? globalThis.crypto : null);
  if (c && typeof c.getRandomValues === 'function') c.getRandomValues(out);
  else for (let i = 0; i < n; i++) out[i] = Math.floor(Math.random() * 256);
  return out;
}

export function generatePadCode(existing, cryptoObj) {
  for (let tries = 0; tries < 64; tries++) {
    const bytes = randomBytes(PAD_CODE_LEN, cryptoObj);
    let code = '';
    for (let i = 0; i < PAD_CODE_LEN; i++) code += PAD_CODE_ALPHABET[bytes[i] & 31];
    if (!existing || (typeof existing.has === 'function' ? !existing.has(code) : !existing.includes(code))) return code;
  }
  throw new Error('could not allocate a unique room code');
}

export function generatePadToken(bytes = 24, cryptoObj) {
  const b = randomBytes(bytes, cryptoObj);
  let hex = '';
  for (let i = 0; i < b.length; i++) hex += b[i].toString(16).padStart(2, '0');
  return hex;
}

export function generatePadId(cryptoObj) {
  const b = randomBytes(8, cryptoObj);
  let s = '';
  for (let i = 0; i < b.length; i++) s += b[i].toString(16).padStart(2, '0');
  return s;
}

// Constant-time-ish string compare for host tokens.
export function sameToken(a, b) {
  const x = String(a == null ? '' : a), y = String(b == null ? '' : b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

// ---- message codec ----------------------------------------------------------------

export function encodeStateMessage(seq, state) {
  const s = normalizePadState(state);
  return JSON.stringify({ t: 's', q: (seq | 0) & 0xff, p: [s.buttons, s.lt, s.rt, s.lx, s.ly, s.rx, s.ry] });
}

export function encodeRumbleMessage(left, right) {
  // XInput motor words are 0..65535; phones care about 0..255.
  const norm = (v) => clampInt(Number(v) > 255 ? Number(v) >> 8 : v, 0, 255);
  return JSON.stringify({ t: 'r', l: norm(left), r: norm(right) });
}

export function encodeControlMessage(type, fields) {
  return JSON.stringify({ t: type, ...(fields || {}) });
}

// Decode one text frame from any endpoint. Returns null when the frame is not a
// valid protocol message (the relay drops those; endpoints ignore them).
export function decodePadMessage(raw) {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > PAD_MAX_MESSAGE_BYTES) return null;
  let m;
  try { m = JSON.parse(raw); } catch { return null; }
  if (!m || typeof m !== 'object' || typeof m.t !== 'string') return null;
  switch (m.t) {
    case 's': {
      if (!Array.isArray(m.p) || m.p.length !== 7) return null;
      const ranges = [[0, 0xffff], [0, 255], [0, 255], [-32768, 32767], [-32768, 32767], [-32768, 32767], [-32768, 32767]];
      const values = m.p.map((v, i) => {
        const [lo, hi] = ranges[i];
        if (!Number.isInteger(v) || v < lo || v > hi) return null;
        return v;
      });
      if (values.includes(null)) return null;
      const seq = m.q === undefined || m.q === null ? 0 : m.q;
      if (!Number.isInteger(seq) || seq < 0 || seq > 255) return null;
      const [buttons, lt, rt, lx, ly, rx, ry] = values;
      return { type: 'state', seq, state: normalizePadState({ buttons, lt, rt, lx, ly, rx, ry }) };
    }
    case 'r': {
      const left = m.l === undefined || m.l === null ? 0 : m.l;
      const right = m.r === undefined || m.r === null ? 0 : m.r;
      if (!Number.isInteger(left) || !Number.isInteger(right) || left < 0 || left > 255 || right < 0 || right > 255) return null;
      return { type: 'rumble', left, right };
    }
    case 'pad':
      if (m.ev !== 'joined' && m.ev !== 'left') return null;
      return { type: 'pad', event: m.ev, id: String(m.id == null ? '' : m.id).slice(0, 64) };
    case 'room':
      return { type: 'room', role: m.role === 'pad' ? 'pad' : 'host', room: normalizePadCode(m.room) || '' };
    case 'closed':
      return { type: 'closed', reason: String(m.reason == null ? '' : m.reason).slice(0, 64) };
    case 'bye':
      return { type: 'bye', reason: String(m.why == null ? '' : m.why).slice(0, 64) };
    case 'slot': {
      const n = Number(m.n);
      if (!Number.isInteger(n) || n < 0 || n > 3) return null;
      return { type: 'slot', slot: n };
    }
    case 'ping':
    case 'pong':
      return { type: m.t, at: Number.isFinite(Number(m.a)) ? Number(m.a) : 0 };
    default:
      return null;
  }
}

// What each role may send. The relay drops anything else (and the Go relay
// refuses it the same way, in padrelay/protocol.go).
export function padMessageAllowed(msg) {
  return !!msg && (msg.type === 'state' || msg.type === 'ping' || msg.type === 'pong');
}

export function hostMessageAllowed(msg) {
  return !!msg && (msg.type === 'rumble' || msg.type === 'bye' || msg.type === 'slot'
    || msg.type === 'ping' || msg.type === 'pong');
}

// ---- relay URL resolution and QR invite URL ---------------------------------------

export function isValidRelayUrl(url) {
  if (typeof url !== 'string' || !url) return false;
  try {
    const u = new URL(url);
    return u.protocol === 'wss:' || u.protocol === 'ws:';
  } catch { return false; }
}

export function isLocalHost(hostname) {
  const h = String(hostname || '').replace(/^\[|\]$/g, '').toLowerCase();
  return h === 'localhost' || h === '127.0.0.1' || h === '::1';
}

export function trimRelayUrl(url) {
  return String(url || '').replace(/\/+$/, '');
}

// Order: explicit ?padws= param, then a page-provided window.isaacPadRelayUrl,
// then a local relay when the page is served from localhost, then the baked default.
export function resolvePadRelayUrl({ param, explicit, locationLike } = {}) {
  if (isValidRelayUrl(param)) return trimRelayUrl(param);
  if (isValidRelayUrl(explicit)) return trimRelayUrl(explicit);
  const loc = locationLike || (typeof location !== 'undefined' ? location : null);
  if (loc && isLocalHost(loc.hostname)) {
    const host = String(loc.hostname).includes(':') && !String(loc.hostname).startsWith('[') ? `[${loc.hostname}]` : loc.hostname;
    return `ws://${host}:${LOCAL_PAD_RELAY_PORT}`;
  }
  return DEFAULT_PAD_RELAY_URL;
}

export function resolvePadRelayFromPage(loc, search) {
  let param = null;
  try { param = new URLSearchParams(search == null ? loc.search : search).get('padws'); } catch { /* no param */ }
  const explicit = typeof window !== 'undefined' ? window.isaacPadRelayUrl : null;
  return resolvePadRelayUrl({ param, explicit, locationLike: loc });
}

// The QR payload: the standalone pad page plus the room code and, only when it
// differs from what the pad page would assume on its own, the relay URL.
export function buildPadInviteUrl({ pageUrl, room, relayUrl, defaultRelayUrl = DEFAULT_PAD_RELAY_URL }) {
  const code = normalizePadCode(room);
  if (!code) throw new Error('invalid pad room code');
  const u = new URL(pageUrl);
  let hash = `room=${code}`;
  const relay = trimRelayUrl(relayUrl);
  if (relay && relay !== trimRelayUrl(defaultRelayUrl)) hash += `&r=${encodeURIComponent(relay)}`;
  u.hash = hash;
  return u.toString();
}

export function parsePadInviteHash(hash) {
  const raw = String(hash || '').replace(/^#/, '');
  if (!raw) return { room: null, relay: null };
  const out = { room: null, relay: null };
  if (raw.includes('=')) {
    const p = new URLSearchParams(raw);
    out.room = normalizePadCode(p.get('room'));
    const r = p.get('r');
    if (isValidRelayUrl(r)) out.relay = trimRelayUrl(r);
  } else {
    out.room = normalizePadCode(raw);
  }
  return out;
}

export function roomSocketUrl(relayUrl, room, { role, token, pad } = {}) {
  const code = normalizePadCode(room);
  if (!code) throw new Error('invalid pad room code');
  const base = trimRelayUrl(relayUrl);
  const q = new URLSearchParams();
  q.set('role', role === 'pad' ? 'pad' : 'host');
  if (role === 'pad') { if (pad) q.set('pad', pad); }
  else if (token) q.set('token', token);
  return `${base}${PAD_WS_PATH}/${code}?${q.toString()}`;
}

// Which XInput slot a newly attached phone should take: slot 0 (player one)
// when no physical controller is plugged in, otherwise the first free co-op
// slot (1..3). Returns -1 when no slot is free.
export function pickPhoneSlot({ hasLocalPad, isOccupied } = {}) {
  const busy = typeof isOccupied === 'function' ? isOccupied : () => false;
  if (!hasLocalPad && !busy(0)) return 0;
  for (let s = 1; s < 4; s++) if (!busy(s)) return s;
  return -1;
}

export default {
  PAD_BITS, PAD_CODE_LEN, PAD_CODE_ALPHABET, DEFAULT_PAD_RELAY_URL, NEUTRAL_PAD_STATE,
  normalizePadState, padStateKey, padStatesEqual, stickAxis, isNewerPadSeq,
  normalizePadCode, generatePadCode, generatePadToken, generatePadId, sameToken,
  encodeStateMessage, encodeRumbleMessage, encodeControlMessage, decodePadMessage,
  padMessageAllowed, hostMessageAllowed,
  isValidRelayUrl, isLocalHost, trimRelayUrl, resolvePadRelayUrl, resolvePadRelayFromPage,
  buildPadInviteUrl, parsePadInviteHash, roomSocketUrl, pickPhoneSlot,
};
