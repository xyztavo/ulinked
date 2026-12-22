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
    position: absolute; inset: 0; z-index: 6; overflow: hidden; background: #09070f;
    display: flex; align-items: center; justify-content: center;
    font: 14px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; color: #f4f1fa;
    perspective: 1100px; perspective-origin: 50% 46%;
    transition: opacity ${TIMELINE.fade}ms linear;
    touch-action: manipulation;
  }
  .isaac-landing[hidden] { display: none !important; }
  .isaac-landing.is-gone { opacity: 0; pointer-events: none; }
  .isaac-landing__room {
    position: relative; width: min(124vmin, 980px); aspect-ratio: 16 / 9;
    transform-style: preserve-3d;
    transform: translateZ(var(--push, 0px)) rotateX(var(--tiltX, 0deg)) rotateY(var(--tiltY, 0deg));
    transition: transform ${TIMELINE.push}ms cubic-bezier(.62, .02, .72, .42);
  }
  /* The camera walks into the doorway: past the frame, up and over. */
  .isaac-landing.is-entering .isaac-landing__room {
    transform: translateZ(1150px) translateY(-2%) rotateX(-4deg);
  }
  .isaac-landing__wall {
    position: absolute; inset: 0; border: 1px solid rgba(255,255,255,.06); background:
      radial-gradient(56% 58% at 50% 54%, rgba(115,0,255,.16), transparent 72%),
      repeating-linear-gradient(90deg, rgba(255,255,255,.022) 0 1px, transparent 1px 72px),
      linear-gradient(#100c19, #07050c);
    box-shadow: inset 0 0 140px rgba(0,0,0,.85);
    transform: translateZ(-240px);
  }
  /* Two side walls give the room a real depth before anything moves. */
  .isaac-landing__side {
    position: absolute; top: -6%; height: 112%; width: 520px;
    background: linear-gradient(90deg, rgba(0,0,0,.72), rgba(18,13,28,.5)),
      repeating-linear-gradient(0deg, rgba(160,107,255,.04) 0 1px, transparent 1px 38px);
    box-shadow: inset 0 0 90px rgba(0,0,0,.75);
  }
  .isaac-landing__side--left { left: 0; transform-origin: left center; transform: rotateY(72deg) translateZ(-20px); }
  .isaac-landing__side--right { right: 0; transform-origin: right center; transform: rotateY(-72deg) translateZ(-20px); }
  .isaac-landing__floor {
    position: absolute; left: -6%; right: -6%; bottom: -34%; height: 46%;
    background:
      repeating-linear-gradient(90deg, rgba(160,107,255,.05) 0 1px, transparent 1px 84px),
      repeating-linear-gradient(0deg, rgba(160,107,255,.05) 0 1px, transparent 1px 44px),
      linear-gradient(#0c0914, #050408);
    transform: rotateX(72deg); transform-origin: 50% 0;
    box-shadow: 0 -30px 60px rgba(0,0,0,.72) inset;
  }
  .isaac-landing__door {
    position: absolute; left: 50%; bottom: 26%; width: 21%; height: 45%;
    transform: translateX(-50%) translateZ(0); transform-style: preserve-3d;
  }
  /* Four bars of the frame, in depth, so the doorway reads as an opening and not
     as a rectangle painted on the wall. */
  .isaac-landing__frame { position: absolute; background: #1a1426; box-shadow: 0 0 0 1px rgba(255,255,255,.07); }
  .isaac-landing__frame--top { left: -10px; right: -10px; top: -10px; height: 10px; }
  .isaac-landing__frame--bottom { left: -10px; right: -10px; bottom: -6px; height: 6px; background: #20182f; }
  .isaac-landing__frame--left, .isaac-landing__frame--right { top: -10px; bottom: -6px; width: 10px; }
  .isaac-landing__frame--left { left: -10px; }
  .isaac-landing__frame--right { right: -10px; }
  .isaac-landing__recess {
    position: absolute; inset: 0;
    background: radial-gradient(60% 70% at 50% 78%, rgba(115,0,255,.38), #06040b 72%);
    box-shadow: inset 0 0 44px rgba(0,0,0,.92);
  }
  /* A strip of light leaking out under the door. */
  .isaac-landing__door::after {
    content: ""; position: absolute; left: 8%; right: 8%; bottom: -4px; height: 5px; border-radius: 50%;
    background: radial-gradient(50% 100% at 50% 50%, rgba(167,120,255,.7), transparent 75%);
    filter: blur(3px);
  }
  .isaac-landing__glow {
    position: absolute; inset: -30%; opacity: 0;
    background: radial-gradient(45% 50% at 50% 60%, rgba(167,120,255,.65), rgba(115,0,255,.22) 55%, transparent 75%);
    transition: opacity 420ms ease-out, transform 900ms ease-out;
    transform: scale(.75); filter: blur(4px);
  }
  .isaac-landing.is-opening .isaac-landing__glow { opacity: 1; transform: scale(1.1); }
  .isaac-landing.is-entering .isaac-landing__glow { opacity: 0; transform: scale(2.2); }
  .isaac-landing__leaf {
    position: absolute; top: 0; bottom: 0; width: 50%;
    background:
      linear-gradient(180deg, rgba(255,255,255,.05), transparent 30%),
      linear-gradient(90deg, #15101f, #221934 50%, #120e1c);
    border: 1px solid rgba(160,107,255,.2);
    box-shadow: inset 0 0 34px rgba(0,0,0,.55);
    transition: transform ${TIMELINE.open}ms cubic-bezier(.5, .05, .3, 1);
  }
  .isaac-landing__leaf--left { left: 0; transform-origin: left center; border-radius: 2px 0 0 0; }
  .isaac-landing__leaf--right { right: 0; transform-origin: right center; border-radius: 0 2px 0 0; }
  .isaac-landing__leaf::after {
    content: ""; position: absolute; top: 48%; width: 6px; height: 6px; border-radius: 50%;
    background: #a678ff; box-shadow: 0 0 10px rgba(115,0,255,.8);
  }
  .isaac-landing__leaf--left::after { right: 9px; }
  .isaac-landing__leaf--right::after { left: 9px; }
  .isaac-landing.is-opening .isaac-landing__leaf--left { transform: rotateY(-88deg); }
  .isaac-landing.is-opening .isaac-landing__leaf--right { transform: rotateY(88deg); }
  .isaac-landing__title {
    position: absolute; left: 0; right: 0; top: 15%; text-align: center; transform: translateZ(40px);
    font-family: system-ui, "Segoe UI", Roboto, sans-serif; font-weight: 600; line-height: 1.2;
    letter-spacing: .26em; text-transform: uppercase; font-size: clamp(17px, 3.6vmin, 28px);
    color: #f4f1fa; text-shadow: 0 2px 24px rgba(115,0,255,.3);
  }
  .isaac-landing__sub {
    position: absolute; left: 0; right: 0; top: calc(15% + clamp(30px, 5vmin, 48px)); text-align: center; transform: translateZ(30px);
    color: #9b93ac; font-size: clamp(10px, 1.6vmin, 12px); letter-spacing: .14em; text-transform: uppercase;
  }
  .isaac-landing__cta {
    position: absolute; left: 50%; bottom: 12%; transform: translateX(-50%) translateZ(120px);
    display: flex; align-items: center; justify-content: center;
  }
  .isaac-landing__halo {
    position: absolute; left: 50%; top: 50%; width: 160%; height: 260%; transform: translate(-50%, -50%);
    background: radial-gradient(50% 50% at 50% 50%, rgba(115,0,255,.32), transparent 72%);
    filter: blur(14px); pointer-events: none;
  }
  .isaac-landing__enter {
    position: relative; isolation: isolate; overflow: hidden;
    min-width: 180px; min-height: 54px; padding: 15px 42px;
    font: inherit; font-size: 14px; font-weight: 700; letter-spacing: .22em; text-transform: uppercase;
    color: #ffffff; border: 1px solid rgba(255,255,255,.16); border-radius: 12px; cursor: pointer;
    background: #7300ff;
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.22),
      0 1px 0 rgba(0,0,0,.4),
      0 12px 34px rgba(115,0,255,.4);
    transition: transform 140ms ease-out, background 140ms ease-out, box-shadow 140ms ease-out;
  }
  .isaac-landing__enter:hover {
    background: #821dff;
    transform: translateY(-1px);
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.24),
      0 1px 0 rgba(0,0,0,.4),
      0 16px 42px rgba(115,0,255,.5);
  }
  .isaac-landing__enter:focus-visible { outline: 2px solid #b78cff; outline-offset: 4px; }
  .isaac-landing__enter.is-pressed, .isaac-landing__enter:active {
    transform: translateY(1px) scale(.985);
    background: #6600e0;
    box-shadow: inset 0 2px 6px rgba(0,0,0,.3), 0 6px 18px rgba(115,0,255,.32);
  }
  .isaac-landing__hint {
    position: absolute; left: 0; right: 0; bottom: 2.5%; text-align: center; transform: translateZ(20px);
    color: #7e768f; font-size: clamp(10px, 1.5vmin, 12px);
  }
  .isaac-landing__hint kbd {
    font: inherit; background: #15101f; border: 1px solid rgba(236,237,238,.15); border-radius: 4px; padding: 1px 6px; color: #cfc7e0;
  }
  .isaac-landing__pad {
    position: absolute; right: 14px; bottom: 12px; transform: translateZ(80px);
    display: grid; place-items: center; width: 44px; height: 44px; padding: 0;
    color: #f4f1fa; background: rgba(17,13,26,.92); border: 1px solid rgba(236,237,238,.15); border-radius: 50%;
    cursor: pointer; transition: transform 140ms ease-out, background 140ms ease-out, color 140ms ease-out, border-color 140ms;
  }
  .isaac-landing__pad svg { width: 21px; height: 21px; }
  .isaac-landing__pad:hover { background: #221935; border-color: rgba(160,107,255,.45); color: #c3a6ff; transform: translateZ(80px) scale(1.05); }
  .isaac-landing__pad.is-connected { color: #c3a6ff; border-color: rgba(115,0,255,.65); }
  .isaac-landing__pad.is-connected::after {
    content: ""; position: absolute; right: 0; top: 0; width: 10px; height: 10px; border-radius: 50%;
    background: #9d6bff; box-shadow: 0 0 0 2px #0c0913, 0 0 8px rgba(115,0,255,.9);
  }
  .isaac-landing__pad[hidden] { display: none !important; }
  /* The phone QR sits in the corner of the room: scan it before walking in and the
     phone is already player one. */
  .isaac-landing__scan {
    position: absolute; left: 14px; bottom: 12px; transform: translateZ(80px);
    display: flex; align-items: center; gap: 12px; padding: 9px 14px 9px 9px;
    background: rgba(14,11,21,.94); border: 1px solid rgba(236,237,238,.15); border-radius: 12px;
    box-shadow: 0 12px 32px rgba(0,0,0,.5);
  }
  .isaac-landing__scan[hidden] { display: none !important; }
  .isaac-landing__scan-qr { display: grid; place-items: center; width: 86px; height: 86px; background: #ffffff; border-radius: 9px; overflow: hidden; padding: 3px; box-sizing: border-box; }
  .isaac-landing__scan-qr svg { width: 80px; height: 80px; display: block; }
  .isaac-landing__scan-text { display: flex; flex-direction: column; gap: 3px; max-width: 14em; }
  .isaac-landing__scan-text strong { font-size: 12px; font-weight: 600; color: #f4f1fa; }
  .isaac-landing__scan-text span { font-size: 11px; color: #9b93ac; }
  .isaac-landing__scan-code {
    font-family: ui-monospace, Consolas, monospace; font-size: 14px !important; letter-spacing: .22em;
    color: #b794ff !important; user-select: all;
  }
  @media (max-width: 900px), (max-height: 520px) {
    .isaac-landing__scan { display: none; }
  }
  .isaac-landing__vignette {
    position: absolute; inset: 0; pointer-events: none;
    background: radial-gradient(70% 65% at 50% 50%, transparent 42%, rgba(0,0,0,.72) 100%);
  }
  @media (prefers-reduced-motion: reduce) {
    .isaac-landing__room, .isaac-landing__leaf, .isaac-landing, .isaac-landing__glow { transition-duration: 1ms !important; }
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
