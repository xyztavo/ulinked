// isaac-phone.mjs -- this app's glue around the hosted game page.
//
// The game page is the published single-file build, streamed from a CDN. It
// already polls virtual XInput pads through window.isaacVirtualPads (that is how
// its online co-op feeds remote controllers), so nothing in the game has to be
// rebuilt for a phone to play: this module mounts the doorway landing, shows the
// QR panel, and answers the game's pad poll with the phone's state -- wrapping the
// page's own co-op registry, so both can be used at once.
//
// Query options (all optional):
//   ?landing=0        skip the landing and press the page's own Play button
//   ?pad=1            open the phone panel as soon as the page is up
//   ?padws=wss://...  a relay other than the default (umimic's padrelay)
//   ?padpage=URL      a pad page other than this site's /isaac/pad.html
import { createLanding, landingEnabled } from './landing.mjs';
import { createPhonePad } from './pad_client.mjs';
import { createPhonePanel, createPadButton, createStartModal } from './phone_panel.mjs';
import { renderQrSvg } from './qr.mjs';

const params = new URLSearchParams(location.search);
const log = (line) => console.log(`[isaac] ${line}`);

// The game ships its own touch layer (the in-game joystick, the key drawer and
// the co-op sticks) in warm parchment/red. The site is purple on near-black, so
// this app-owned sheet repaints that layer to match the rest of the site. It is
// injected here rather than edited into index.html because the page is synced
// from the game repository and would overwrite it.
const TOUCH_THEME_CSS = `
  :root {
    --bg: #09070f; --panel: #120e1b; --edge: rgba(255,255,255,.12);
    --ink: #f4f1fa; --dim: #9b93ac; --accent: #8c33ff; --bar: #7300ff;
    --err: #ff7a7a; --ok: #b794ff; --load: #b794ff; --load-dim: #7e768f;
  }
  .touch-stick-base, .coop-tbase {
    border-color: rgba(183,148,255,.38) !important; background: rgba(9,7,15,.4) !important;
  }
  .touch-stick-knob, .coop-tknob {
    background: rgba(244,241,250,.22) !important; box-shadow: 0 0 0 1px rgba(0,0,0,.35), 0 4px 12px rgba(0,0,0,.35) !important;
  }
  .touch-stick.is-held .touch-stick-knob { background: #7300ff !important; border-color: #b794ff !important; }
  .touch-stick.is-held .touch-stick-base { border-color: rgba(183,148,255,.75) !important; background: rgba(115,0,255,.18) !important; }
  #touch-controls.is-locked .touch-stick-base { border-color: rgba(183,148,255,.5) !important; }
  #touch-controls.is-locked .touch-stick-base::after { background: #b794ff !important; }
  .touch-kbd-toggle, .touch-kbd-mouse-pill {
    border: 2px solid rgba(255,255,255,.12) !important; background: rgba(18,14,27,.92) !important; color: #f4f1fa !important;
    box-shadow: 0 2px 8px rgba(0,0,0,.45) !important;
  }
  .touch-kbd-toggle:hover, .touch-kbd-mouse-pill:hover { background: rgba(30,22,46,.96) !important; }
  .touch-kbd-toggle.is-active, .touch-kbd-toggle.is-active:hover,
  .touch-kbd-toggle.is-mouse, .touch-kbd-toggle.is-mouse:hover {
    background: #7300ff !important; color: #ffffff !important; border-color: rgba(183,148,255,.6) !important;
  }
  .touch-kbd-pill-label { color: #b794ff !important; }
  .touch-kbd-pill-btn, .touch-kbd-action, .touch-kbd-tab {
    border: 1.5px solid rgba(255,255,255,.12) !important; background: #171122 !important; color: #f4f1fa !important;
  }
  .touch-kbd-pill-btn:hover, .touch-kbd-action:hover, .touch-kbd-tab:hover { background: #21182f !important; }
  .touch-kbd-pill-btn.is-active, .touch-kbd-pill-btn.is-active:hover,
  .touch-kbd-action.is-active, .touch-kbd-action.is-active:hover,
  .touch-kbd-tab.is-active, .touch-kbd-tab.is-active:hover {
    background: #7300ff !important; color: #ffffff !important; border-color: #b794ff !important;
  }
  .touch-kbd-pill-exit, .touch-kbd-pill-exit:hover, .touch-kbd-close, .touch-kbd-close:hover {
    background: #1e1830 !important; color: #f4f1fa !important; border-color: rgba(255,255,255,.14) !important;
  }
  .touch-kbd-drawer {
    background: rgba(13,10,20,.97) !important; color: #f4f1fa !important;
    border: 1px solid rgba(255,255,255,.12) !important;
    box-shadow: 0 12px 34px rgba(0,0,0,.72), inset 0 1px 0 rgba(255,255,255,.04) !important;
  }
  .touch-kbd-header { border-bottom-color: rgba(255,255,255,.1) !important; }
  .touch-kbd-pin-banner { background: rgba(115,0,255,.16) !important; color: #c3a6ff !important; }
  .touch-kbd-key {
    border: 1px solid rgba(255,255,255,.12) !important; background: #171122 !important; color: #f4f1fa !important;
    box-shadow: 0 2px 0 rgba(0,0,0,.55) !important;
  }
  .touch-kbd-key:hover { background: #1e1730 !important; }
  .touch-kbd-key.is-mod, .touch-kbd-key.is-mod:hover { background: #1d1630 !important; }
  .touch-kbd-key.is-down, .touch-kbd-key.is-down:hover { background: #7300ff !important; color: #ffffff !important; border-color: #b794ff !important; }
  .touch-kbd-key.is-pinned-chip, .touch-kbd-key.is-pinned-chip:hover {
    background: rgba(115,0,255,.22) !important; border-color: rgba(183,148,255,.55) !important; color: #e4d9ff !important;
  }
  .touch-kbd-drawer.is-pin-edit .touch-kbd-key.is-pinned,
  .touch-kbd-drawer.is-pin-edit .touch-kbd-key.is-pinned:hover {
    background: #7300ff !important; border-color: #b794ff !important; color: #ffffff !important;
  }
  .coop-tbtns button {
    background: rgba(14,11,21,.88) !important; color: #f4f1fa !important; border-color: rgba(255,255,255,.14) !important;
  }
  .coop-tbtns button.is-held { background: #7300ff !important; color: #ffffff !important; border-color: #b794ff !important; }
`;
if (typeof document !== 'undefined' && !document.getElementById('isaac-app-theme')) {
  const theme = document.createElement('style');
  theme.id = 'isaac-app-theme';
  theme.textContent = TOUCH_THEME_CSS;
  document.head.appendChild(theme);
}

// Everything this module imports lives beside it, whatever address the page was
// opened at (/isaac, /isaac/, /isaac/index.html, or a file path in a test).
const HERE = new URL('./', import.meta.url);

// The relay the QR hands to the phone: an explicit ?padws=, a page-provided
// window.isaacPadRelayUrl, the local development relay on localhost, or the
// deployed one (pad_protocol.mjs decides).
const RELAY = params.get('padws') || (typeof window.isaacPadRelayUrl === 'string' ? window.isaacPadRelayUrl : null);
const PAD_PAGE = params.get('padpage') || new URL('pad.html', HERE).toString();
// A card on the site in front of this page can open the room for us: it hands over
// the code (and its host token) so the phone that scanned it is already paired.
const ROOM = params.get('room');
const ROOM_TOKEN = params.get('token');

// ---- the game's own Play button is the way in ------------------------------------
// The page waits for a click (sync.mjs forces ?autoplay=0) so the press that opens
// the door is also the gesture that lets the game's audio start. The button only
// appears once the module has loaded, so a press that arrives earlier is remembered
// and delivered the moment it shows up.
let playTimer = 0;
function pressPlay() {
  const play = document.getElementById('play');
  if (play && !play.hidden) { play.click(); return true; }
  if (!playTimer) {
    playTimer = setInterval(() => {
      const btn = document.getElementById('play');
      if (btn && !btn.hidden) {
        btn.click();
        clearInterval(playTimer);
        playTimer = 0;
      }
    }, 150);
  }
  return false;
}

// A user gesture on the document is what lets an audio context start; creating one
// here means the game's own context (made later, while it boots) begins running.
function primeAudio() {
  try {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    const ctx = new C();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* the game's own path handles it */ }
}

// ---- the phone as a controller ----------------------------------------------------
let phonePad = null;
let panel = null;
let startModal = null;
let padButton = null;
const originalRegistry = () => window.__isaacCoopVirtualPads || null;

function createPhoneBridge() {
  phonePad = createPhonePad({
    relayUrl: RELAY || undefined,
    pageUrl: PAD_PAGE,
    code: ROOM || undefined,
    token: ROOM_TOKEN || undefined,
    hasLocalPad: () => {
      try { return Array.from(navigator.getGamepads ? navigator.getGamepads() : []).some((p) => p && p.connected !== false); } catch { return false; }
    },
    isSlotOccupied: (slot) => {
      const reg = originalRegistry();
      return !!(reg && typeof reg.peerAt === 'function' && reg.peerAt(slot));
    },
    onPad: (event) => {
      if (typeof window.isaacPadWake === 'function') window.isaacPadWake();
      log(event.event === 'joined'
        ? `a phone joined as player ${phonePad.slot + 1}`
        : 'the phone left; the game sees a resting pad');
      if (landing) landing.setPadConnected(event.event === 'joined');
      if (panel && panel.isOpen()) panel.refresh();
    },
    log,
  });
  window.isaacPhonePad = phonePad;

  // The game asks window.isaacVirtualPads for a slot every frame. Our registry
  // answers for the phone's slot and hands everything else to the page's own
  // (the co-op guests' slots 1..3 keep working untouched).
  const registry = {
    count: () => (phonePad.isPaired() ? 1 : 0) + (originalRegistry()?.count?.() || 0),
    stateFor: (slot) => phonePad.stateFor(slot) || originalRegistry()?.stateFor?.(slot) || null,
    peerAt: (slot) => {
      if (phonePad.isPaired() && phonePad.slot === slot) return { peerId: phonePad.padId || 'phone' };
      return originalRegistry()?.peerAt?.(slot) || null;
    },
    hasAny: () => phonePad.isPaired() || !!originalRegistry()?.hasAny?.(),
    peers: () => originalRegistry()?.peers?.() || [],
    firstSlot: 0,
  };
  Object.defineProperty(window, 'isaacVirtualPads', {
    configurable: true,
    get: () => registry,
    // The page assigns its own registry while it boots: keep it for the co-op
    // slots, but never let it replace the getter.
    set: (value) => { window.__isaacCoopVirtualPads = value; },
  });
  // The game's rumble for a virtual pad lands here (play.mjs routes it), and the
  // phone plays it on its vibrator.
  window.isaacVirtualPadRumble = (peerId, left, right) => { phonePad.rumble(left, right); };
}

// The corner button appears once the player is in the game (the landing has its
// own way in), so nothing floats over the doorway.
function ensurePadButton() {
  if (padButton) return padButton;
  padButton = createPadButton({ controller: phonePad, onOpen: () => openPanel() });
  document.body.appendChild(padButton.element);
  return padButton;
}

function openPanel() {
  if (!panel) {
    panel = createPhonePanel({ controller: phonePad, onClose: () => document.getElementById('canvas')?.focus() });
    ensurePadButton();
  }
  panel.open();
}

window.addEventListener('gamepadconnected', () => phonePad && phonePad.refreshSlot());
window.addEventListener('gamepaddisconnected', () => phonePad && phonePad.refreshSlot());

// ---- the landing -------------------------------------------------------------------
let landing = null;
const reducedMotion = !!(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
const showLanding = landingEnabled({ search: location.search, webdriver: navigator.webdriver === true, reducedMotion });

createPhoneBridge();

// A room is open from the first frame and its QR is on the landing, so a phone can
// be scanning before the game has even started: it is player one the moment the run
// begins.
function refreshScan() {
  if (!landing) return;
  try {
    landing.setScan(renderQrSvg(phonePad.inviteUrl(), { moduleSize: 3, margin: 2, title: 'Phone controller link', light: '#ffffff', dark: '#0b0812' }), phonePad.room);
  } catch (e) {
    log(`could not draw the QR code: ${e.message}`);
  }
}
phonePad.onChange((ev) => { if (ev.type === 'room' || ev.type === 'status' || ev.type === 'pad' || ev.type === 'slot') refreshScan(); });
phonePad.open();
log(`room ${phonePad.room} is open — scan the QR or open ${PAD_PAGE}#room=${phonePad.room} on a phone`);

// The order a player sees: the QR card first (scan, or walk in without a phone),
// then the doorway animation, then the game.
// With a handed-over room the card has already been shown (on the site), so the
// page goes straight to the doorway.
const showModal = params.get('modal') !== '0' && !ROOM && (showLanding || params.get('modal') === '1');

if (showLanding) {
  const host = document.getElementById('stage') || document.body;
  landing = createLanding({
    host,
    reducedMotion,
    onEnter: () => {
      // The press that opens the door is the page's own Play click, so the game's
      // audio context is created inside a user gesture.
      primeAudio();
      pressPlay();
      ensurePadButton();
      if (params.get('pad') === '1') openPanel();
    },
    onPad: () => openPanel(),
    log,
  });
  refreshScan();
  if (phonePad.isPaired()) landing.setPadConnected(true);
  log('landing up — press Enter or the button');
  if (showModal) {
    // The card sits in front of the doorway: the door is visible behind it.
    startModal = createStartModal({
      controller: phonePad,
      onEnter: () => landing.enter(),
      onSkip: () => { landing.finish(); primeAudio(); pressPlay(); ensurePadButton(); },
      log,
    });
    startModal.open();
  }
} else {
  // No landing: the page's Play button (or its autoplay) is the way in, and the
  // panel is one click away in the corner.
  pressPlay();
  ensurePadButton();
  log('landing skipped (?landing=0)');
}

if (params.get('pad') === '1') {
  if (showLanding) { /* the landing's Enter opens it */ }
  else openPanel();
}

// A driver (or a curious player) can reach the same things from the console.
window.isaacPhone = {
  pad: () => phonePad,
  start: () => startModal,
  panel: () => { openPanel(); return panel; },
  // The page's Play button only exists once the module has loaded: a press that
  // arrives earlier is queued here until it does.
  playQueued: () => !!playTimer,
  pressPlay,
  landing: () => landing,
};
