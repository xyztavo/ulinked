// copied from scripts/recomp/web/pad_client.mjs of the game repository by scripts/isaac/sync.mjs (sha256:1485b9633f2f3569).
// Edit it there and run `npm run isaac:sync`; this copy is overwritten.
// pad_client.mjs -- the game page's end of the QR phone joystick.
//
// The page opens a room on the relay (relay/ in the umimic service, or
// scripts/recomp/coop/pad_server.mjs locally), shows a QR code for the phone
// page, and turns the snapshots the phone sends into a virtual XInput pad the
// game already knows how to poll (boot_web.mjs asks window.isaacPhonePad, the
// same way it asks the co-op registry).
//
// The phone takes XInput slot 0 (player one) when no physical controller is
// plugged in, and the first free co-op slot (1..3) when one is: that is the
// slot Repentance's own "SELECT A CONTROLLER" prompt expects a second pad in.
import {
  DEFAULT_PAD_RELAY_URL, PAD_WS_PATH, PAD_STALE_MS, NEUTRAL_PAD_STATE,
  buildPadInviteUrl, decodePadMessage, encodeControlMessage, encodeRumbleMessage,
  generatePadCode, generatePadToken, isNewerPadSeq, normalizePadCode, normalizePadState,
  padStateKey, pickPhoneSlot, resolvePadRelayFromPage, roomSocketUrl, trimRelayUrl,
} from './pad_protocol.mjs';

// Where the phone page lives, relative to the page that shows the QR. The
// shipped page and pad.html sit side by side; a fork that puts the pad page
// somewhere else passes `padPageUrl`.
export const PAD_PAGE_NAME = 'pad.html';

// A relay URL may be given with or without the relay's own path.
export function relayBase(url) {
  const base = trimRelayUrl(url);
  if (!base) return base;
  return base.endsWith(PAD_WS_PATH) ? base.slice(0, -PAD_WS_PATH.length) : base;
}

export function padPageUrlFor(locationLike, pageUrl) {
  if (pageUrl) return pageUrl;
  const loc = locationLike || (typeof location !== 'undefined' ? location : null);
  if (!loc) throw new Error('no location to build the pad page URL from');
  const u = new URL(PAD_PAGE_NAME, loc.href);
  return u.toString();
}

// The state the host keeps for the phone: one pad, one slot, one socket.
export function createPhonePad(opts = {}) {
  const {
    locationLike = typeof location !== 'undefined' ? location : null,
    search = locationLike ? locationLike.search : '',
    pageUrl = null,
    relayUrl = null,
    code = null,
    token = null,
    now = () => Date.now(),
    WebSocketImpl = typeof WebSocket !== 'undefined' ? WebSocket : null,
    hasLocalPad = () => false,
    isSlotOccupied = () => false,
    onState = () => {},
    onStatus = () => {},
    onPad = () => {},
    log = () => {},
    reconnect = true,
    reconnectBaseMs = 700,
    reconnectMaxMs = 8000,
    heartbeatMs = 10000,
    staleMs = PAD_STALE_MS,
  } = opts;

  const resolvedRelay = relayBase(relayUrl || resolvePadRelayFromPage(locationLike, search));
  let roomCode = normalizePadCode(code) || generatePadCode();
  let roomToken = token || generatePadToken();
  const padPageUrl = pageUrl || (locationLike ? padPageUrlFor(locationLike, null) : PAD_PAGE_NAME);

  let socket = null;
  let status = 'idle';                 // idle | connecting | open | paired | closed | error
  let lastError = '';
  let slot = -1;
  let state = { ...NEUTRAL_PAD_STATE };
  let packet = 1;
  let lastSeq = -1;
  let lastHeard = 0;
  let padId = null;
  let toldSlot = -2;                   // the slot the phone was last told about
  let wanted = false;
  let attempts = 0;
  let reconnectTimer = 0;
  let heartbeatTimer = 0;

  const listeners = new Set();
  const emit = (ev) => { for (const fn of listeners) { try { fn(ev); } catch { /* a listener must not break the pad */ } } };

  function setStatus(next, detail = '') {
    if (status === next && !detail) return;
    status = next;
    lastError = next === 'error' ? detail : lastError;
    onStatus({ status, detail, room: roomCode, slot, paired: paired() });
    emit({ type: 'status', status, detail, room: roomCode, slot });
  }

  function paired() {
    return !!socket && socket.readyState === 1 && status === 'paired';
  }

  function socketUrl() {
    return `${resolvedRelay}${PAD_WS_PATH}/${roomCode}`;
  }

  function inviteUrl() {
    return buildPadInviteUrl({
      pageUrl: padPageUrl,
      room: roomCode,
      relayUrl: resolvedRelay,
      defaultRelayUrl: DEFAULT_PAD_RELAY_URL,
    });
  }

  // The slot is decided when the phone pairs, and again whenever a physical
  // controller appears or disappears (the page calls refreshSlot()).
  function refreshSlot() {
    const next = pickPhoneSlot({ hasLocalPad: hasLocalPad(), isOccupied: (s) => s !== slot && isSlotOccupied(s) });
    if (next !== slot) {
      slot = next;
      emit({ type: 'slot', slot });
      onStatus({ status, detail: '', room: roomCode, slot, paired: paired() });
      tellSlot();
    }
    return slot;
  }

  // The phone shows which player it got, so a pair of phones in one room is
  // never a mystery.
  function tellSlot() {
    if (!socket || socket.readyState !== 1 || slot < 0) return false;
    if (slot === toldSlot) return false;
    toldSlot = slot;
    try { socket.send(encodeControlMessage('slot', { n: slot })); return true; } catch { return false; }
  }

  function open() {
    if (!WebSocketImpl) { setStatus('error', 'this browser has no WebSocket'); return false; }
    wanted = true;
    if (socket && (socket.readyState === 0 || socket.readyState === 1)) return true;
    clearTimeout(reconnectTimer);
    setStatus('connecting');
    let ws;
    try {
      ws = new WebSocketImpl(`${socketUrl()}?role=host&token=${encodeURIComponent(roomToken)}`);
    } catch (e) {
      setStatus('error', e && e.message ? e.message : 'could not open the relay socket');
      scheduleReconnect();
      return false;
    }
    socket = ws;
    // Every handler checks that it still owns the socket: a socket that was
    // closed on purpose (a new room code, a kick) must not report its own close
    // over the connection that replaced it.
    ws.onopen = () => {
      if (socket !== ws) return;
      attempts = 0;
      toldSlot = -2;                   // a new socket hears the slot again
      setStatus('open');
      startHeartbeat();
    };
    ws.onmessage = (ev) => {
      if (socket !== ws) return;
      handleMessage(ev && ev.data);
    };
    ws.onclose = () => {
      if (socket !== ws) return;
      stopHeartbeat();
      socket = null;
      if (status !== 'closed') setStatus('closed');
      padId = null;
      toldSlot = -2;
      state = { ...NEUTRAL_PAD_STATE };
      lastSeq = -1;
      if (wanted && reconnect) scheduleReconnect();
    };
    ws.onerror = () => { /* onclose follows and carries the retry */ };
    return true;
  }

  function scheduleReconnect() {
    if (!wanted || !reconnect) return;
    attempts += 1;
    const delay = Math.min(reconnectMaxMs, reconnectBaseMs * 2 ** Math.min(6, attempts - 1));
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(() => { if (wanted) open(); }, delay);
  }

  function startHeartbeat() {
    stopHeartbeat();
    heartbeatTimer = setInterval(() => {
      if (!socket || socket.readyState !== 1) return;
      try { socket.send(encodeControlMessage('ping', { a: now() })); } catch { /* the close handler takes over */ }
    }, heartbeatMs);
  }

  function stopHeartbeat() {
    if (heartbeatTimer) { clearInterval(heartbeatTimer); heartbeatTimer = 0; }
  }

  function handleMessage(raw) {
    const msg = decodePadMessage(raw);
    if (!msg) return;
    switch (msg.type) {
      case 'room':
        setStatus('open');
        return;
      case 'pad':
        if (msg.event === 'joined') {
          padId = msg.id || null;
          refreshSlot();
          tellSlot();
          setStatus('paired');
          onPad({ event: 'joined', id: padId, slot });
          emit({ type: 'pad', event: 'joined', id: padId, slot });
        } else {
          onPad({ event: 'left', id: msg.id || padId, slot });
          emit({ type: 'pad', event: 'left', id: msg.id || padId, slot });
          padId = null;
          // The next phone to pair has to hear the slot again, even when it gets
          // the same one (a page reload, or a phone that walked out of range).
          toldSlot = -2;
          state = { ...NEUTRAL_PAD_STATE };
          lastSeq = -1;
          setStatus('open');
        }
        return;
      case 'state': {
        // A stale snapshot must not walk the player backwards, and a phone that
        // went quiet must not leave a stick held down.
        if (!isNewerPadSeq(msg.seq, lastSeq)) return;
        lastSeq = msg.seq;
        lastHeard = now();
        const next = normalizePadState(msg.state);
        const key = padStateKey(next);
        if (key === padStateKey(state)) return;
        state = next;
        packet = (packet + 1) >>> 0;
        onState({ slot, state: { packet, ...state }, source: 'phone' });
        emit({ type: 'state', slot, state });
        return;
      }
      case 'ping':
        try { socket.send(encodeControlMessage('pong', { a: msg.at })); } catch { /* closing */ }
        return;
      case 'closed':
        setStatus('closed', msg.reason);
        wanted = false;
        return;
      default:
    }
  }

  // The game's poller asks for a slot every frame; a phone that has gone quiet
  // answers neutral so a lost connection cannot hold a direction down.
  function stateFor(wantSlot) {
    if (!paired()) return null;
    if (slot < 0 || (wantSlot | 0) !== slot) return null;
    if (staleMs > 0 && lastHeard && now() - lastHeard > staleMs) {
      return { packet, ...NEUTRAL_PAD_STATE };
    }
    return { packet, ...state };
  }

  function rumble(left, right) {
    if (!paired()) return false;
    try { socket.send(encodeRumbleMessage(left, right)); return true; } catch { return false; }
  }

  function kick(why = 'replaced') {
    if (!socket || socket.readyState !== 1) return false;
    try { socket.send(encodeControlMessage('bye', { why })); return true; } catch { return false; }
  }

  function rotateCode() {
    // A new code is a new room: the old one is left behind, and the page comes
    // back up on the new code (a phone holding the old QR is dropped with it).
    const wasLive = wanted;
    close('rotated');
    roomCode = generatePadCode();
    roomToken = generatePadToken();
    padId = null;
    state = { ...NEUTRAL_PAD_STATE };
    lastSeq = -1;
    emit({ type: 'room', room: roomCode });
    if (wasLive) open();
    return roomCode;
  }

  function close(reason = 'closed-by-host') {
    wanted = false;
    clearTimeout(reconnectTimer);
    stopHeartbeat();
    if (socket) {
      const ws = socket;
      socket = null;
      ws.onopen = null;
      ws.onmessage = null;
      ws.onclose = null;
      ws.onerror = null;
      try { ws.close(1000, reason); } catch { /* already gone */ }
    }
    setStatus('closed', reason);
  }

  function snapshot() {
    return {
      status, room: roomCode, slot, paired: paired(), padId,
      inviteUrl: inviteUrl(), relayUrl: resolvedRelay, padPageUrl,
      hasLocalPad: !!hasLocalPad(), state: { packet, ...state },
    };
  }

  return {
    open,
    close,
    kick,
    rotateCode,
    inviteUrl,
    socketUrl,
    snapshot,
    stateFor,
    rumble,
    refreshSlot,
    get slot() { return slot; },
    get room() { return roomCode; },
    get status() { return status; },
    isPaired: paired,
    onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
  };
}

export default { createPhonePad, relayBase, padPageUrlFor, PAD_PAGE_NAME };
