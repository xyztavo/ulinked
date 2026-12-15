// copied from scripts/recomp/web/phone_pad.mjs of the game repository by scripts/isaac/sync.mjs (sha256:186af3c17dbdba81).
// Edit it there and run `npm run isaac:sync`; this copy is overwritten.
// phone_pad.mjs -- the phone half of the QR joystick: the page the QR code opens.
//
// It opens a WebSocket to the relay as the "pad" of a room, turns two thumbs and
// a handful of buttons into XInput snapshots, and plays the game's rumble on the
// phone's own vibrator. The page around it is pad.html; this module is the logic
// (and stays free of DOM access outside createPadUi, so the mapping and the
// connection can be tested without a browser).
import {
  DEFAULT_PAD_RELAY_URL, PAD_BITS, NEUTRAL_PAD_STATE, PAD_MAX_MESSAGE_BYTES,
  decodePadMessage, encodeControlMessage, encodeStateMessage, generatePadId,
  normalizePadCode, parsePadInviteHash, resolvePadRelayUrl, roomSocketUrl, stickAxis,
} from './pad_protocol.mjs';

// A thumb resting near the middle is not a direction: below this the axis reads
// zero, and above it the value ramps so a small nudge is still a small step.
export const STICK_DEADZONE = 0.18;
export const STICK_RADIUS = 46;              // px of travel for a full deflection
export const STICK_HOME_MS = 900;            // a lifted thumb keeps its base this long
export const SEND_HZ = 60;
export const KEEPALIVE_MS = 4000;

// The buttons the page offers, and the XInput bits they set. The layout follows
// the co-op phone controls (coop.mjs) so a player who used those already knows
// this pad: triggers are item and card, the shoulders are bomb and drop.
export const PAD_BUTTONS = Object.freeze([
  { id: 'a', label: 'A', bit: PAD_BITS.A, hint: 'confirm / shoot', kind: 'face' },
  { id: 'b', label: 'B', bit: PAD_BITS.B, hint: 'back / bomb use', kind: 'face' },
  { id: 'bomb', label: 'BOMB', bit: PAD_BITS.LB, hint: 'place a bomb', kind: 'shoulder' },
  { id: 'drop', label: 'DROP', bit: PAD_BITS.RB, hint: 'drop the held item', kind: 'shoulder' },
  { id: 'item', label: 'ITEM', bit: 0, trigger: 'lt', hint: 'use the active item', kind: 'trigger' },
  { id: 'card', label: 'CARD', bit: 0, trigger: 'rt', hint: 'use the card or pill', kind: 'trigger' },
  { id: 'pause', label: 'START', bit: PAD_BITS.START, hint: 'pause', kind: 'system' },
  { id: 'map', label: 'MAP', bit: PAD_BITS.BACK, hint: 'map / back', kind: 'system' },
]);

export const BUTTON_BITS = Object.freeze(PAD_BUTTONS.reduce((acc, b) => {
  acc[b.id] = b.bit;
  return acc;
}, {}));

// One thumb position -> an XInput thumb value. `x` and `y` are screen-space
// offsets in [-1, 1] with down positive, so y is flipped for the pad.
export function stickToAxis(x, y) {
  const nx = Number(x) || 0, ny = Number(y) || 0;
  const magnitude = Math.hypot(nx, ny);
  if (magnitude <= STICK_DEADZONE) return { lx: 0, ly: 0, magnitude: 0 };
  const scaled = Math.min(1, (magnitude - STICK_DEADZONE) / (1 - STICK_DEADZONE));
  const ux = (nx / magnitude) * scaled, uy = (ny / magnitude) * scaled;
  return { lx: stickAxis(ux), ly: stickAxis(-uy), magnitude: scaled };
}

// The phone's whole input state, as the game will read it.
export function createPadState() {
  const state = { buttons: 0, lt: 0, rt: 0, lx: 0, ly: 0, rx: 0, ry: 0 };
  const pressed = new Set();
  return {
    state,
    press(id) {
      const button = PAD_BUTTONS.find((b) => b.id === id);
      if (!button || pressed.has(id)) return false;
      pressed.add(id);
      if (button.trigger === 'lt') state.lt = 255;
      else if (button.trigger === 'rt') state.rt = 255;
      else state.buttons |= button.bit;
      return true;
    },
    release(id) {
      const button = PAD_BUTTONS.find((b) => b.id === id);
      if (!button || !pressed.has(id)) return false;
      pressed.delete(id);
      if (button.trigger === 'lt') state.lt = 0;
      else if (button.trigger === 'rt') state.rt = 0;
      else state.buttons &= ~button.bit;
      return true;
    },
    releaseAll() {
      for (const id of Array.from(pressed)) this.release(id);
      state.lx = 0; state.ly = 0; state.rx = 0; state.ry = 0;
    },
    setStick(side, x, y) {
      const axis = stickToAxis(x, y);
      if (side === 'right') { state.rx = axis.lx; state.ry = axis.ly; }
      else { state.lx = axis.lx; state.ly = axis.ly; }
      return axis;
    },
    isPressed: (id) => pressed.has(id),
    pressedIds: () => Array.from(pressed),
    snapshot: () => ({ ...state }),
  };
}

// Detached timers are not callable in a browser (Illegal invocation), so the
// defaults wrap the globals instead of passing them around as methods.
export const defaultTimers = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (id) => clearTimeout(id),
  setInterval: (fn, ms) => setInterval(fn, ms),
  clearInterval: (id) => clearInterval(id),
};

// ---- the connection ---------------------------------------------------------------

// What the phone page needs from a link: the room code, and the relay when it is
// not the built-in one (a local development relay is named in the QR's fragment).
export function parsePadLink(locationLike, search) {
  const loc = locationLike || (typeof location !== 'undefined' ? location : null);
  if (!loc) return { room: null, relay: null, relayUrl: DEFAULT_PAD_RELAY_URL };
  const fromHash = parsePadInviteHash(loc.hash);
  let fromQuery = { room: null, relay: null };
  try {
    const q = new URLSearchParams(search == null ? loc.search : search);
    fromQuery = {
      room: normalizePadCode(q.get('room')),
      relay: q.get('r'),
    };
  } catch { /* no query */ }
  const room = fromHash.room || fromQuery.room || null;
  const relay = fromHash.relay || fromQuery.relay || null;
  return { room, relay, relayUrl: resolvePadRelayUrl({ param: relay, locationLike: loc }) };
}

export function createPhoneController(opts = {}) {
  const {
    relayUrl = DEFAULT_PAD_RELAY_URL,
    room = null,
    padId = generatePadId(),
    WebSocketImpl = typeof WebSocket !== 'undefined' ? WebSocket : null,
    now = () => Date.now(),
    onStatus = () => {},
    onRumble = () => {},
    onSlot = () => {},
    log = () => {},
    reconnect = true,
    reconnectBaseMs = 500,
    reconnectMaxMs = 6000,
    heartbeatMs = KEEPALIVE_MS,
    sendHz = SEND_HZ,
    timers = defaultTimers,
  } = opts;

  const pad = createPadState();
  let roomCode = normalizePadCode(room);
  let socket = null;
  let status = 'idle';                   // idle | connecting | open | closed | error
  let detail = '';
  let wanted = false;
  let attempts = 0;
  let lastSent = { ...NEUTRAL_PAD_STATE };
  let seq = 0;
  let slot = -1;
  let everConnected = false;
  let sendTimer = 0;
  let beatTimer = 0;
  let reconnectTimer = 0;

  const listeners = new Set();
  const emit = (ev) => { for (const fn of listeners) { try { fn(ev); } catch { /* a listener must not break the pad */ } } };

  function setStatus(next, why = '') {
    if (status === next && detail === why) return;
    status = next;
    detail = why;
    onStatus({ status, detail: why, room: roomCode, slot });
    emit({ type: 'status', status, detail: why, room: roomCode, slot });
  }

  function connect(newRoom) {
    const code = normalizePadCode(newRoom || roomCode);
    if (!code) { setStatus('error', 'that code is not a room code'); return false; }
    if (code !== roomCode) everConnected = false;
    roomCode = code;
    if (!WebSocketImpl) { setStatus('error', 'this browser has no WebSocket'); return false; }
    wanted = true;
    attempts = 0;
    openSocket();
    return true;
  }

  function openSocket() {
    if (!roomCode) return;
    if (socket && (socket.readyState === 0 || socket.readyState === 1)) return;
    timers.clearTimeout(reconnectTimer);
    setStatus('connecting');
    let ws;
    try {
      ws = new WebSocketImpl(`${roomSocketUrl(relayUrl, roomCode, { role: 'pad', pad: padId })}`);
    } catch (e) {
      setStatus('error', e && e.message ? e.message : 'could not reach the relay');
      scheduleReconnect();
      return;
    }
    socket = ws;
    ws.onopen = () => {
      if (socket !== ws) return;
      attempts = 0;
      everConnected = true;
      setStatus('open');
      startLoops();
    };
    ws.onmessage = (ev) => {
      if (socket !== ws) return;
      handleMessage(ev && ev.data);
    };
    ws.onclose = (ev) => {
      if (socket !== ws) return;
      socket = null;
      stopLoops();
      pad.releaseAll();
      lastSent = { ...NEUTRAL_PAD_STATE };
      // A handshake that never opened is not a closed room: the game page may not
      // have opened it yet (the phone scanned the code from the site's card first).
      // Say so, and keep trying.
      const refused = ev && typeof ev.code === 'number' && ev.code === 1006 && !everConnected;
      setStatus('closed', refused ? 'waiting for the game to open this room…' : '');
      if (wanted && reconnect) scheduleReconnect();
    };
    ws.onerror = () => { /* onclose carries the retry */ };
  }

  function scheduleReconnect() {
    if (!wanted || !reconnect) return;
    attempts += 1;
    const delay = Math.min(reconnectMaxMs, reconnectBaseMs * 2 ** Math.min(6, attempts - 1));
    timers.clearTimeout(reconnectTimer);
    reconnectTimer = timers.setTimeout(() => { if (wanted) openSocket(); }, delay);
  }

  function handleMessage(raw) {
    const msg = decodePadMessage(raw);
    if (!msg) return;
    switch (msg.type) {
      case 'room':
        setStatus('open');
        return;
      case 'rumble':
        onRumble({ left: msg.left, right: msg.right });
        emit({ type: 'rumble', left: msg.left, right: msg.right });
        return;
      case 'slot':
        slot = msg.slot;
        onSlot(slot);
        emit({ type: 'slot', slot });
        return;
      case 'bye':
        wanted = false;
        stopLoops();
        setStatus('closed', msg.reason || 'the game let this phone go');
        return;
      case 'closed':
        wanted = false;
        stopLoops();
        setStatus('closed', msg.reason || 'the room closed');
        return;
      case 'ping':
        send(encodeControlMessage('pong', { a: msg.at }));
        return;
      case 'pong':
        return;
      default:
    }
  }

  function send(frame) {
    if (!socket || socket.readyState !== 1) return false;
    try { socket.send(frame); return true; } catch { return false; }
  }

  function startLoops() {
    stopLoops();
    // The snapshot loop is the pad's own clock: a still phone sends nothing (and
    // a keepalive every few seconds), a moving thumb sends every frame.
    sendTimer = timers.setInterval(() => {
      const next = pad.snapshot();
      const changed = next.buttons !== lastSent.buttons || next.lt !== lastSent.lt || next.rt !== lastSent.rt
        || next.lx !== lastSent.lx || next.ly !== lastSent.ly || next.rx !== lastSent.rx || next.ry !== lastSent.ry;
      if (!changed) return;
      lastSent = next;
      seq = (seq + 1) & 0xff;
      send(encodeStateMessage(seq, next));
    }, Math.max(8, Math.round(1000 / sendHz)));
    beatTimer = timers.setInterval(() => {
      send(encodeControlMessage('ping', { a: now() }));
      const still = pad.snapshot();
      const key = `${still.buttons}|${still.lt}|${still.rt}|${still.lx}|${still.ly}|${still.rx}|${still.ry}`;
      const sentKey = `${lastSent.buttons}|${lastSent.lt}|${lastSent.rt}|${lastSent.lx}|${lastSent.ly}|${lastSent.rx}|${lastSent.ry}`;
      if (key !== sentKey) {
        lastSent = still;
        seq = (seq + 1) & 0xff;
        send(encodeStateMessage(seq, still));
      }
    }, heartbeatMs);
  }

  function stopLoops() {
    if (sendTimer) { timers.clearInterval(sendTimer); sendTimer = 0; }
    if (beatTimer) { timers.clearInterval(beatTimer); beatTimer = 0; }
  }

  function close(reason = 'closed-by-phone') {
    wanted = false;
    timers.clearTimeout(reconnectTimer);
    stopLoops();
    if (socket) {
      const ws = socket;
      socket = null;
      ws.onopen = null;
      ws.onmessage = null;
      ws.onclose = null;
      ws.onerror = null;
      try { ws.close(1000, reason); } catch { /* already gone */ }
    }
    pad.releaseAll();
    setStatus('closed', reason);
  }

  // The page calls this whenever a thumb or a button moves: it only marks the
  // state, the send loop above does the talking.
  function press(id) { const changed = pad.press(id); if (changed) emit({ type: 'press', id }); return changed; }
  function release(id) { const changed = pad.release(id); if (changed) emit({ type: 'release', id }); return changed; }
  function setStick(side, x, y) { return pad.setStick(side, x, y); }

  // Send now instead of waiting for the next tick (a button press feels wrong
  // with 16 ms of latency).
  function flush() {
    const next = pad.snapshot();
    const changed = next.buttons !== lastSent.buttons || next.lt !== lastSent.lt || next.rt !== lastSent.rt
      || next.lx !== lastSent.lx || next.ly !== lastSent.ly || next.rx !== lastSent.rx || next.ry !== lastSent.ry;
    if (!changed) return false;
    lastSent = next;
    seq = (seq + 1) & 0xff;
    return send(encodeStateMessage(seq, next));
  }

  return {
    connect,
    close,
    press,
    release,
    setStick,
    flush,
    room: () => roomCode,
    slot: () => slot,
    status: () => status,
    detail: () => detail,
    padId,
    state: () => pad.snapshot(),
    onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    isOpen: () => status === 'open',
  };
}

// ---- the page ---------------------------------------------------------------------

// Vibration from the game's rumble: a dual-motor XInput word becomes one phone
// buzz. Phones have one motor, so the stronger side wins.
export function rumblePattern(left, right) {
  const strong = Math.max(Number(left) || 0, Number(right) || 0);
  if (strong <= 0) return null;
  const ms = Math.round(60 + (strong / 255) * 240);
  return [ms];
}

// The page's own element lookup: `$(selector, root)`.
const $ = (sel, root) => root.querySelector(sel);

// Wire the page: the two sticks, the buttons, the status line and the retry
// overlay. Everything it needs from the document is passed in.
export function createPadUi(opts) {
  const {
    doc = typeof document !== 'undefined' ? document : null,
    root = doc,
    controller,
    onStatus = () => {},
    onRumble = () => {},
    vibrate = (pattern) => { try { if (navigator.vibrate) navigator.vibrate(pattern); } catch { /* no vibrator */ } },
    wakeLock = true,
    requestFullscreen = true,
    log = () => {},
  } = opts;
  if (!doc || !root) throw new Error('createPadUi needs a document');
  // `home` starts null on purpose: a thumb that lands before the page has been
  // up for STICK_HOME_MS must not inherit a base it never had.
  const sticks = {
    left: { el: $('[data-stick="left"]', root), knob: $('[data-stick="left"] [data-knob]', root), pointer: null, home: null, at: 0, origin: null },
    right: { el: $('[data-stick="right"]', root), knob: $('[data-stick="right"] [data-knob]', root), pointer: null, home: null, at: 0, origin: null },
  };
  const statusEl = $('[data-status]', root);
  const overlay = $('[data-overlay]', root);
  const codeEl = $('[data-room]', root);
  const slotEl = $('[data-slot]', root);
  const form = $('[data-code-form]', root);
  const input = $('[data-code-input]', root);
  const fullscreenBtn = $('[data-fullscreen]', root);
  let wakeLockSentinel = null;

  function setOverlay(show, message, retry) {
    if (!overlay) return;
    overlay.hidden = !show;
    const text = $('[data-overlay-text]', overlay);
    if (text) text.textContent = message || '';
    const btn = $('[data-overlay-retry]', overlay);
    if (btn) {
      btn.hidden = !retry;
      btn.onclick = retry || null;
    }
  }

  function setStatusText(text) {
    if (statusEl) statusEl.textContent = text;
  }

  function stickOffset(stick, event) {
    const box = stick.el.getBoundingClientRect();
    const base = stick.origin || { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    const dx = event.clientX - base.x;
    const dy = event.clientY - base.y;
    const magnitude = Math.hypot(dx, dy);
    const clamped = magnitude > STICK_RADIUS ? STICK_RADIUS / magnitude : 1;
    const ox = dx * clamped, oy = dy * clamped;
    if (stick.knob) stick.knob.style.transform = `translate(calc(-50% + ${ox}px), calc(-50% + ${oy}px))`;
    controller.setStick(stick === sticks.right ? 'right' : 'left', ox / STICK_RADIUS, oy / STICK_RADIUS);
    controller.flush();
  }

  function bindStick(stick) {
    if (!stick.el) return;
    stick.el.addEventListener('pointerdown', (event) => {
      if (stick.pointer !== null) return;
      event.preventDefault();
      stick.pointer = event.pointerId;
      stick.el.setPointerCapture?.(event.pointerId);
      stick.el.classList.add('is-held');
      // A stick touched again near where it was left keeps its base, so a
      // repeated tap aims the same way instead of jumping to the middle. A touch
      // somewhere else (or after a pause) starts a fresh base under the thumb.
      const moved = stick.home ? Math.hypot(event.clientX - stick.home.x, event.clientY - stick.home.y) : Infinity;
      const keep = !!stick.home && moved < STICK_RADIUS * 1.6 && performance.now() - stick.at < STICK_HOME_MS;
      if (!keep) stick.home = { x: event.clientX, y: event.clientY };
      stick.origin = stick.home;
      stick.at = performance.now();
      stickOffset(stick, event);
      onGesture();
    });
    const end = (event) => {
      if (stick.pointer !== event.pointerId) return;
      stick.pointer = null;
      stick.el.classList.remove('is-held');
      if (stick.knob) stick.knob.style.transform = 'translate(-50%, -50%)';
      controller.setStick(stick === sticks.right ? 'right' : 'left', 0, 0);
      controller.flush();
    };
    stick.el.addEventListener('pointermove', (event) => {
      if (stick.pointer !== event.pointerId) return;
      event.preventDefault();
      stickOffset(stick, event);
    });
    stick.el.addEventListener('pointerup', end);
    stick.el.addEventListener('pointercancel', end);
    stick.el.addEventListener('lostpointercapture', end);
  }

  function bindButtons() {
    for (const button of PAD_BUTTONS) {
      const el = $(`[data-button="${button.id}"]`, root);
      if (!el) continue;
      el.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        el.setPointerCapture?.(event.pointerId);
        el.classList.add('is-held');
        controller.press(button.id);
        controller.flush();
        vibrate(8);
        onGesture();
      });
      const end = () => {
        el.classList.remove('is-held');
        controller.release(button.id);
        controller.flush();
      };
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
      el.addEventListener('lostpointercapture', end);
      el.addEventListener('contextmenu', (event) => event.preventDefault());
    }
  }

  let gestureDone = false;
  function onGesture() {
    if (gestureDone) return;
    gestureDone = true;
    keepAwake();
    if (requestFullscreen) {
      const el = doc.documentElement;
      if (el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    }
    try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch { /* not supported */ }
  }

  async function keepAwake() {
    if (!wakeLock || !navigator.wakeLock || wakeLockSentinel) return;
    try { wakeLockSentinel = await navigator.wakeLock.request('screen'); } catch { /* not available */ }
  }

  // The status line, the room and the player slot all come from the controller:
  // a slot message can arrive on its own, without a status change.
  function applyStatus(info = {}) {
    const status = info.status || controller.status();
    const why = info.detail !== undefined ? info.detail : controller.detail();
    const room = info.room || controller.room();
    const slot = info.slot !== undefined ? info.slot : controller.slot();
    if (codeEl && room) codeEl.textContent = room;
    if (slotEl) slotEl.textContent = slot >= 0 ? `P${slot + 1}` : '—';
    if (status === 'open') { setStatusText('connected'); setOverlay(false); }
    else if (status === 'connecting') { setStatusText('connecting…'); setOverlay(true, 'Connecting to the game…', null); }
    else if (status === 'closed') {
      const waiting = /waiting for the game/.test(why || '');
      setStatusText(waiting ? 'waiting for the game…' : (why ? `closed — ${why}` : 'closed'));
      setOverlay(true, why || 'The room closed. Ask the game for a new code.', () => controller.connect(controller.room()));
    } else if (status === 'error') {
      setStatusText(`error — ${why}`);
      setOverlay(true, why, () => controller.connect(controller.room()));
    }
    onStatus(info);
  }

  bindStick(sticks.left);
  bindStick(sticks.right);
  bindButtons();
  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden) { controller.setStick('left', 0, 0); controller.setStick('right', 0, 0); controller.flush(); }
    else keepAwake();
  });
  doc.addEventListener('gesturestart', (event) => event.preventDefault());
  if (form) {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const code = input ? input.value : '';
      controller.connect(code);
    });
  }
  if (fullscreenBtn) fullscreenBtn.addEventListener('click', onGesture);
  const unsubscribe = controller.onChange((ev) => {
    if (ev.type === 'rumble') {
      const pattern = rumblePattern(ev.left, ev.right);
      if (pattern) vibrate(pattern);
      onRumble(ev);
    }
    if (ev.type === 'status') applyStatus(ev);
    if (ev.type === 'slot') applyStatus({ slot: ev.slot });
  });
  applyStatus();
  return { destroy: () => { unsubscribe(); controller.close('page closed'); } };
}

export default {
  PAD_BUTTONS, BUTTON_BITS, STICK_DEADZONE, STICK_RADIUS, defaultTimers,
  stickToAxis, createPadState, parsePadLink, createPhoneController, createPadUi, rumblePattern,
};
