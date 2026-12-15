// copied from scripts/recomp/web/landing.mjs of the game repository by scripts/isaac/sync.mjs (sha256:0b13f39debcffeec).
// Edit it there and run `npm run isaac:sync`; this copy is overwritten.
// landing.mjs -- the page the game opens on: a doorway in three dimensions, and
// a button that walks through it into the run.
//
// The scene is CSS 3D only (no images, no libraries): a lit doorway at the end of
// a cellar, a title, and an Enter slab that tilts under the pointer. Pressing it
// opens the door leaves, pushes the room past the camera and fades the whole
// thing out while the game canvas is already booting behind it.
//
// The press is also the user gesture the audio context needs, so onEnter() is
// called the moment the door starts to open -- not when the animation ends.
export const LANDING_CSS_ID = 'isaac-landing-css';

// Lucide's "joystick" icon (ISC licence), inlined so no icon font or CDN is
// needed: the phone-controller buttons are icon-only and use it.
export const JOYSTICK_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" '
  + 'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'
  + '<path d="M21 17a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-2Z"/>'
  + '<path d="M6 15v-2"/><path d="M12 15V9"/><circle cx="12" cy="6" r="3"/></svg>';

export const TIMELINE = Object.freeze({
  press: 110,      // the slab goes in
  open: 620,       // the leaves swing
  push: 780,       // the room passes the camera
  fade: 260,       // and is gone
});

export const TRANSITION_MS = TIMELINE.press + TIMELINE.open + TIMELINE.push + TIMELINE.fade;

// Should the page open on the landing? A driver (a test, a screenshot run) does
// not want to click through it; ?landing=1 asks for it anyway and ?landing=0
// never shows it.
export function landingEnabled({ search = '', webdriver = false, reducedMotion = false } = {}) {
  let param = null;
  try { param = new URLSearchParams(search).get('landing'); } catch { /* no search */ }
  if (param === '0') return false;
  if (param === '1') return true;
  if (webdriver) return false;
  return true;
}

export const LANDING_CSS = `
  .isaac-landing {
    position: absolute; inset: 0; z-index: 6; overflow: hidden; background: #0a0806;
    display: flex; align-items: center; justify-content: center;
    font: 14px/1.4 system-ui, "Segoe UI", Roboto, sans-serif; color: #e9dfcf;
    perspective: 900px; perspective-origin: 50% 46%;
    transition: opacity ${TIMELINE.fade}ms linear;
    touch-action: manipulation;
  }
  .isaac-landing[hidden] { display: none !important; }
  .isaac-landing.is-gone { opacity: 0; pointer-events: none; }
  .isaac-landing__room {
    position: relative; width: min(120vmin, 900px); aspect-ratio: 16 / 9;
    transform-style: preserve-3d;
    transform: translateZ(var(--push, 0px)) rotateX(var(--tiltX, 0deg)) rotateY(var(--tiltY, 0deg));
    transition: transform ${TIMELINE.push}ms cubic-bezier(.62,.02,.72,.42);
  }
  /* The camera walks into the doorway: past the frame, up and over. */
  .isaac-landing.is-entering .isaac-landing__room {
    transform: translateZ(1150px) translateY(-2%) rotateX(-4deg);
  }
  .isaac-landing__wall {
    position: absolute; inset: 0; border: 2px solid #2a1f18; background:
      radial-gradient(60% 55% at 50% 58%, rgba(224,168,66,.18), transparent 70%),
      repeating-linear-gradient(90deg, #17120e 0 46px, #1c1611 46px 92px),
      linear-gradient(#1a140f, #0d0a08);
    box-shadow: inset 0 0 120px rgba(0,0,0,.85);
    transform: translateZ(-260px);
  }
  /* Two side walls give the room a real depth before anything moves. */
  .isaac-landing__side {
    position: absolute; top: -6%; height: 112%; width: 520px;
    background: linear-gradient(90deg, rgba(0,0,0,.72), rgba(26,20,15,.55)),
      repeating-linear-gradient(0deg, rgba(224,168,66,.05) 0 2px, transparent 2px 34px);
    box-shadow: inset 0 0 90px rgba(0,0,0,.7);
  }
  .isaac-landing__side--left { left: 0; transform-origin: left center; transform: rotateY(72deg) translateZ(-20px); }
  .isaac-landing__side--right { right: 0; transform-origin: right center; transform: rotateY(-72deg) translateZ(-20px); }
  .isaac-landing__floor {
    position: absolute; left: -6%; right: -6%; bottom: -34%; height: 46%;
    background:
      repeating-linear-gradient(90deg, rgba(224,168,66,.06) 0 1px, transparent 1px 84px),
      repeating-linear-gradient(0deg, rgba(224,168,66,.06) 0 1px, transparent 1px 44px),
      linear-gradient(#0f0c0a, #060505);
    transform: rotateX(72deg); transform-origin: 50% 0;
    box-shadow: 0 -30px 60px rgba(0,0,0,.7) inset;
  }
  .isaac-landing__door {
    position: absolute; left: 50%; bottom: 26%; width: 22%; height: 46%;
    transform: translateX(-50%) translateZ(0); transform-style: preserve-3d;
  }
  /* Four bars of the frame, in depth, so the doorway reads as an opening and not
     as a rectangle painted on the wall. */
  .isaac-landing__frame { position: absolute; background: #2f251d; box-shadow: 0 0 0 2px #141110; }
  .isaac-landing__frame--top { left: -10px; right: -10px; top: -10px; height: 10px; }
  .isaac-landing__frame--bottom { left: -10px; right: -10px; bottom: -6px; height: 6px; background: #3a2c22; }
  .isaac-landing__frame--left, .isaac-landing__frame--right { top: -10px; bottom: -6px; width: 10px; }
  .isaac-landing__frame--left { left: -10px; }
  .isaac-landing__frame--right { right: -10px; }
  .isaac-landing__recess {
    position: absolute; inset: 0;
    background: radial-gradient(60% 70% at 50% 80%, rgba(255,214,140,.28), #0a0705 70%);
    box-shadow: inset 0 0 40px rgba(0,0,0,.9);
  }
  /* A strip of torch light leaking out under the door. */
  .isaac-landing__door::after {
    content: ""; position: absolute; left: 6%; right: 6%; bottom: -3px; height: 6px; border-radius: 50%;
    background: radial-gradient(50% 100% at 50% 50%, rgba(255,214,140,.55), transparent 75%);
    filter: blur(3px);
  }
  .isaac-landing__glow {
    position: absolute; inset: -30%; opacity: 0;
    background: radial-gradient(45% 50% at 50% 60%, rgba(255,222,150,.85), rgba(224,168,66,.25) 55%, transparent 75%);
    transition: opacity 420ms ease-out, transform 900ms ease-out;
    transform: scale(.7); filter: blur(2px);
  }
  .isaac-landing.is-opening .isaac-landing__glow { opacity: 1; transform: scale(1.15); }
  .isaac-landing.is-entering .isaac-landing__glow { opacity: 0; transform: scale(2.4); }
  .isaac-landing__leaf {
    position: absolute; top: 0; bottom: 0; width: 50%; background:
      linear-gradient(90deg, #3a2c22, #57432f 42%, #2c2119),
      repeating-linear-gradient(0deg, rgba(0,0,0,.28) 0 2px, transparent 2px 18px);
    border: 1px solid #5a4632; box-shadow: inset 0 0 30px rgba(0,0,0,.55), inset 0 0 0 1px rgba(224,168,66,.08);
    transition: transform ${TIMELINE.open}ms cubic-bezier(.5,.05,.3,1);
  }
  .isaac-landing__leaf--left { left: 0; transform-origin: left center; border-radius: 3px 0 0 0; }
  .isaac-landing__leaf--right { right: 0; transform-origin: right center; border-radius: 0 3px 0 0; }
  .isaac-landing__leaf::after {
    content: ""; position: absolute; top: 48%; width: 8px; height: 8px; border-radius: 50%;
    background: #c9a961; box-shadow: 0 0 6px rgba(224,168,66,.6);
  }
  .isaac-landing__leaf--left::after { right: 10px; }
  .isaac-landing__leaf--right::after { left: 10px; }
  .isaac-landing.is-opening .isaac-landing__leaf--left { transform: rotateY(-96deg); }
  .isaac-landing.is-opening .isaac-landing__leaf--right { transform: rotateY(96deg); }
  .isaac-landing__title {
    position: absolute; left: 0; right: 0; top: 12%; text-align: center; transform: translateZ(40px);
    letter-spacing: .34em; text-transform: uppercase; font-size: clamp(15px, 3.4vmin, 26px);
    color: #d7c9a7; text-shadow: 0 2px 0 #120d0a, 0 0 22px rgba(224,168,66,.25);
  }
  .isaac-landing__sub {
    position: absolute; left: 0; right: 0; top: calc(12% + 2.4em); text-align: center; transform: translateZ(30px);
    color: #7d7263; font-size: clamp(10px, 1.7vmin, 13px); letter-spacing: .12em;
  }
  .isaac-landing__cta {
    position: absolute; left: 50%; bottom: 9%; transform: translateX(-50%) translateZ(130px);
    display: flex; align-items: center; justify-content: center;
  }
  .isaac-landing__halo {
    position: absolute; left: 50%; top: 50%; width: 150%; height: 260%; transform: translate(-50%, -50%);
    background: radial-gradient(50% 50% at 50% 50%, rgba(255,205,110,.55), rgba(224,168,66,.22) 45%, transparent 72%);
    filter: blur(10px); animation: isaac-halo 2.8s ease-in-out infinite; pointer-events: none;
  }
  @keyframes isaac-halo {
    0%, 100% { opacity: .6; transform: translate(-50%, -50%) scale(.92); }
    50% { opacity: 1; transform: translate(-50%, -50%) scale(1.08); }
  }
  .isaac-landing__enter {
    --lift: 11px;
    position: relative; isolation: isolate; overflow: hidden;
    min-width: 178px; min-height: 60px; padding: 16px 40px;
    font: inherit; font-size: 16px; font-weight: 800; letter-spacing: .26em; text-transform: uppercase;
    color: #23170c; border: 0; border-radius: 14px; cursor: pointer;
    background: linear-gradient(#ffdf9a 0%, #e9b452 38%, #d09a33 62%, #a8761f 100%);
    box-shadow:
      inset 0 2px 0 rgba(255,255,255,.75),
      inset 0 -3px 6px rgba(90,58,10,.55),
      0 var(--lift) 0 #6d4a17,
      0 calc(var(--lift) + 2px) 0 #56380f,
      0 calc(var(--lift) + 14px) 30px rgba(0,0,0,.62);
    text-shadow: 0 1px 0 rgba(255,255,255,.35);
    transition: transform 120ms cubic-bezier(.2,.9,.3,1), box-shadow 120ms cubic-bezier(.2,.9,.3,1), filter 160ms ease-out;
    animation: isaac-breathe 3.4s ease-in-out infinite;
  }
  /* The gloss that sweeps across the slab. */
  .isaac-landing__enter::before {
    content: ""; position: absolute; inset: -60% -40%; z-index: -1;
    background: linear-gradient(112deg, transparent 42%, rgba(255,255,255,.55) 50%, transparent 58%);
    transform: translateX(-70%); animation: isaac-shine 3.6s ease-in-out infinite;
  }
  .isaac-landing__enter::after {
    content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none;
    background: linear-gradient(180deg, rgba(255,255,255,.35), transparent 42%);
  }
  @keyframes isaac-shine { 0%, 52% { transform: translateX(-80%); } 78%, 100% { transform: translateX(80%); } }
  @keyframes isaac-breathe {
    0%, 100% { transform: translateY(0) scale(1); }
    50% { transform: translateY(-2px) scale(1.012); }
  }
  .isaac-landing__enter:hover { filter: brightness(1.07) saturate(1.05); }
  .isaac-landing__enter:focus-visible { outline: 3px solid #ffeec2; outline-offset: 8px; }
  .isaac-landing__enter.is-pressed, .isaac-landing__enter:active {
    --lift: 3px;
    animation: none;
    transform: translateY(8px) scale(.985);
    box-shadow:
      inset 0 2px 0 rgba(255,255,255,.5),
      inset 0 -2px 8px rgba(90,58,10,.6),
      0 var(--lift) 0 #6d4a17,
      0 calc(var(--lift) + 10px) 18px rgba(0,0,0,.5);
  }
  .isaac-landing__enter.is-pressed::before { animation: none; transform: translateX(0); opacity: .8; }
  .isaac-landing__hint {
    position: absolute; left: 0; right: 0; bottom: 2.5%; text-align: center; transform: translateZ(20px);
    color: #7d7263; font-size: clamp(10px, 1.6vmin, 12px);
  }
  .isaac-landing__hint kbd {
    font: inherit; background: #241d19; border: 1px solid #3a2f27; border-radius: 3px; padding: 1px 5px;
  }
  .isaac-landing__pad {
    position: absolute; right: 14px; bottom: 12px; transform: translateZ(80px);
    display: grid; place-items: center; width: 46px; height: 46px; padding: 0;
    color: #e9dfcf; background: rgba(36,29,25,.92); border: 1px solid #3a2f27; border-radius: 50%;
    cursor: pointer; transition: transform 140ms ease-out, background 140ms ease-out, color 140ms ease-out, border-color 140ms;
  }
  .isaac-landing__pad svg { width: 22px; height: 22px; }
  .isaac-landing__pad:hover { background: #3a2c22; transform: translateZ(80px) scale(1.06); }
  .isaac-landing__pad.is-connected { color: #9ada86; border-color: #3d6b34; }
  .isaac-landing__pad.is-connected::after {
    content: ""; position: absolute; right: -1px; top: -1px; width: 11px; height: 11px; border-radius: 50%;
    background: #79b36a; box-shadow: 0 0 0 2px #14110f, 0 0 8px rgba(121,179,106,.9);
  }
  .isaac-landing__pad[hidden] { display: none !important; }
  /* The phone QR sits in the corner of the room: scan it before walking in and the
     phone is already player one. */
  .isaac-landing__scan {
    position: absolute; left: 14px; bottom: 12px; transform: translateZ(80px);
    display: flex; align-items: center; gap: 10px; padding: 8px 12px 8px 8px;
    background: rgba(20,17,15,.94); border: 1px solid #3a2f27; border-radius: 12px;
    box-shadow: 0 10px 26px rgba(0,0,0,.5);
  }
  .isaac-landing__scan[hidden] { display: none !important; }
  .isaac-landing__scan-qr { display: grid; place-items: center; width: 88px; height: 88px; background: #f4e7c8; border-radius: 6px; overflow: hidden; }
  .isaac-landing__scan-qr svg { width: 88px; height: 88px; display: block; }
  .isaac-landing__scan-text { display: flex; flex-direction: column; gap: 2px; max-width: 13em; }
  .isaac-landing__scan-text strong { font-size: 12px; font-weight: 600; color: #e9dfcf; }
  .isaac-landing__scan-text span { font-size: 11px; color: #7d7263; }
  .isaac-landing__scan-code {
    font-family: ui-monospace, Consolas, monospace; font-size: 15px !important; letter-spacing: .22em;
    color: #e0a842 !important; user-select: all;
  }
  @media (max-width: 900px), (max-height: 520px) {
    .isaac-landing__scan { display: none; }
  }
  .isaac-landing__vignette {
    position: absolute; inset: 0; pointer-events: none;
    background: radial-gradient(70% 65% at 50% 50%, transparent 40%, rgba(0,0,0,.72) 100%);
  }
  @media (prefers-reduced-motion: reduce) {
    .isaac-landing__room, .isaac-landing__leaf, .isaac-landing, .isaac-landing__glow { transition-duration: 1ms !important; }
    .isaac-landing__enter, .isaac-landing__enter::before, .isaac-landing__halo { animation: none !important; }
  }
`;

// A bare `setTimeout` cannot be handed around as a method: in a browser, calling
// it with anything but the global object as `this` throws Illegal invocation. The
// defaults call the globals directly, and the tests can still inject their own.
export const defaultTimers = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (id) => clearTimeout(id),
};

function ensureStyles(doc) {
  if (doc.getElementById(LANDING_CSS_ID)) return;
  const style = doc.createElement('style');
  style.id = LANDING_CSS_ID;
  style.textContent = LANDING_CSS;
  doc.head.appendChild(style);
}

// Build the scene and drive the walk-through. `host` is the element the landing
// covers (the game stage); `onEnter` runs at the press (the user gesture);
// `onPad` opens the phone-controller panel, when the page has one.
export function createLanding(opts = {}) {
  const {
    doc = typeof document !== 'undefined' ? document : null,
    host = null,
    onEnter = () => {},
    onPad = null,
    reducedMotion = false,
    log = () => {},
    timers = defaultTimers,
  } = opts;
  if (!doc || !host) throw new Error('createLanding needs a document and a host element');
  ensureStyles(doc);

  const el = doc.createElement('div');
  el.className = 'isaac-landing';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Enter the game');
  el.innerHTML = `
    <div class="isaac-landing__room">
      <div class="isaac-landing__wall"></div>
      <div class="isaac-landing__side isaac-landing__side--left"></div>
      <div class="isaac-landing__side isaac-landing__side--right"></div>
      <div class="isaac-landing__floor"></div>
      <div class="isaac-landing__door">
        <div class="isaac-landing__recess"></div>
        <div class="isaac-landing__glow"></div>
        <div class="isaac-landing__leaf isaac-landing__leaf--left"></div>
        <div class="isaac-landing__leaf isaac-landing__leaf--right"></div>
        <div class="isaac-landing__frame isaac-landing__frame--top"></div>
        <div class="isaac-landing__frame isaac-landing__frame--left"></div>
        <div class="isaac-landing__frame isaac-landing__frame--right"></div>
        <div class="isaac-landing__frame isaac-landing__frame--bottom"></div>
      </div>
      <div class="isaac-landing__title">The Browsing of Isaac</div>
      <div class="isaac-landing__sub">Repentance+ in a browser tab</div>
      <div class="isaac-landing__cta">
        <span class="isaac-landing__halo" aria-hidden="true"></span>
        <button class="isaac-landing__enter" type="button">Enter</button>
      </div>
      <div class="isaac-landing__hint">or press <kbd>Enter</kbd> · WASD moves, arrows shoot</div>
      <button class="isaac-landing__pad" type="button" hidden></button>
      <div class="isaac-landing__scan" data-scan hidden>
        <div class="isaac-landing__scan-qr" data-scan-qr></div>
        <div class="isaac-landing__scan-text">
          <strong>Scan to play with your phone</strong>
          <span>it becomes the controller</span>
          <span class="isaac-landing__scan-code" data-scan-code>------</span>
        </div>
      </div>
    </div>
    <div class="isaac-landing__vignette"></div>`;
  host.appendChild(el);

  const enterBtn = el.querySelector('.isaac-landing__enter');
  const padBtn = el.querySelector('.isaac-landing__pad');
  let state = 'idle';                  // idle | pressing | opening | entering | gone
  let finished = false;
  const pending = new Set();

  const later = (fn, ms) => {
    const id = timers.setTimeout(() => { pending.delete(id); fn(); }, ms);
    pending.add(id);
    return id;
  };
  const clearPending = () => { for (const id of pending) timers.clearTimeout(id); pending.clear(); };

  // Pointer parallax: the room leans a little toward the pointer, which sells
  // the depth before anything moves.
  function onPointerMove(event) {
    if (state !== 'idle') return;
    const box = el.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const nx = (event.clientX - box.left) / box.width - 0.5;
    const ny = (event.clientY - box.top) / box.height - 0.5;
    el.querySelector('.isaac-landing__room').style.setProperty('--tiltY', `${(nx * 7).toFixed(2)}deg`);
    el.querySelector('.isaac-landing__room').style.setProperty('--tiltX', `${(-ny * 4).toFixed(2)}deg`);
  }

  function finish() {
    if (finished) return;
    finished = true;
    state = 'gone';
    clearPending();
    el.classList.add('is-gone');
    later(() => { el.hidden = true; }, reducedMotion ? 20 : TIMELINE.fade + 40);
  }

  function enter() {
    if (state !== 'idle' && state !== 'pressing') return false;
    state = 'pressing';
    enterBtn.classList.add('is-pressed');
    if (reducedMotion) {
      // No theatre: hand the game over at once and cross-fade.
      onEnter();
      finish();
      return true;
    }
    later(() => {
      state = 'opening';
      el.classList.add('is-opening');
      // The gesture happens here: the door is opening, so the run may start
      // (the audio context has to be created inside this click).
      onEnter();
    }, TIMELINE.press);
    later(() => {
      state = 'entering';
      el.classList.add('is-entering');
    }, TIMELINE.press + TIMELINE.open * 0.35);
    later(() => { finish(); }, TIMELINE.press + TIMELINE.open + TIMELINE.push);
    return true;
  }

  function onKeyDown(event) {
    if (state !== 'idle') return;
    if (event.key === 'Enter' || event.key === ' ' || event.code === 'Space' || event.code === 'Enter') {
      event.preventDefault();
      enter();
    }
  }

  enterBtn.addEventListener('click', () => enter());
  el.addEventListener('pointermove', onPointerMove, { passive: true });
  doc.addEventListener('keydown', onKeyDown);
  if (padBtn && onPad) {
    padBtn.hidden = false;
    padBtn.innerHTML = JOYSTICK_ICON;
    setPadConnected(false);
    padBtn.addEventListener('click', (event) => { event.stopPropagation(); onPad(); });
  }

  // The scan card: the QR code of this room, drawn by the caller (the page has the
  // room, the landing only has the pixels).
  function setScan(svg, room) {
    const card = el.querySelector('[data-scan]');
    const box = el.querySelector('[data-scan-qr]');
    const code = el.querySelector('[data-scan-code]');
    if (!card || !box) return;
    if (!svg) { card.hidden = true; return; }
    if (box.dataset.qr !== svg) { box.dataset.qr = svg; box.innerHTML = svg; }
    if (code) code.textContent = room || '';
    card.hidden = false;
  }

  // The corner button is an icon: the title and the label carry the words, and a
  // green dot (and the accent) say a phone is already playing.
  function setPadConnected(connected) {
    if (!padBtn) return;
    padBtn.classList.toggle('is-connected', !!connected);
    const label = connected ? 'A phone is playing — show the QR code' : 'Play with your phone as a controller';
    padBtn.setAttribute('aria-label', label);
    padBtn.title = label;
  }

  return {
    element: el,
    enter,
    finish,
    state: () => state,
    isGone: () => finished,
    setPadConnected,
    setScan,
    setPadLabel: (text) => { if (padBtn) padBtn.title = text; },
    destroy: () => {
      clearPending();
      doc.removeEventListener('keydown', onKeyDown);
      el.remove();
    },
  };
}

export default { createLanding, landingEnabled, LANDING_CSS, JOYSTICK_ICON, TIMELINE, TRANSITION_MS, defaultTimers };
