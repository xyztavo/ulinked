// copied from scripts/recomp/web/landing.mjs of the game repository by scripts/isaac/sync.mjs (sha256:544b8062ffdf746a).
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
    transform-style: preserve-3d; transform: translateZ(var(--push, 0px)) rotateX(var(--tiltX, 0deg)) rotateY(var(--tiltY, 0deg));
    transition: transform ${TIMELINE.push}ms cubic-bezier(.6,.02,.7,.4);
  }
  .isaac-landing.is-entering .isaac-landing__room { transform: translateZ(760px); }
  .isaac-landing__wall {
    position: absolute; inset: 0; border: 2px solid #2a1f18; background:
      radial-gradient(60% 55% at 50% 58%, rgba(224,168,66,.18), transparent 70%),
      repeating-linear-gradient(90deg, #17120e 0 46px, #1c1611 46px 92px),
      linear-gradient(#1a140f, #0d0a08);
    box-shadow: inset 0 0 120px rgba(0,0,0,.85);
  }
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
    transform: translateX(-50%); transform-style: preserve-3d;
  }
  .isaac-landing__frame {
    position: absolute; inset: -8px; border: 3px solid #3a2f27; border-radius: 4px 4px 0 0;
    background: #0b0908; box-shadow: 0 0 0 2px #141110, 0 0 60px rgba(224,168,66,.16);
  }
  .isaac-landing__glow {
    position: absolute; inset: 0; background: radial-gradient(50% 60% at 50% 70%, rgba(255,214,140,.55), rgba(224,168,66,.12) 60%, transparent 75%);
    opacity: 0; transition: opacity 520ms ease-out;
  }
  .isaac-landing.is-opening .isaac-landing__glow { opacity: 1; }
  .isaac-landing__leaf {
    position: absolute; top: 0; bottom: 0; width: 50%; background:
      linear-gradient(90deg, #2b211a, #3a2c22 40%, #241b15),
      repeating-linear-gradient(0deg, rgba(0,0,0,.25) 0 2px, transparent 2px 18px);
    border: 1px solid #4a3a2c; box-shadow: inset 0 0 30px rgba(0,0,0,.6);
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
  .isaac-landing__enter {
    position: absolute; left: 50%; bottom: 8%; transform: translateX(-50%) translateZ(70px);
    display: flex; align-items: center; justify-content: center; min-width: 148px; min-height: 52px;
    padding: 12px 30px; font: inherit; font-size: 15px; font-weight: 700; letter-spacing: .22em; text-transform: uppercase;
    color: #1b120c; background: linear-gradient(#e0a842, #b07f28); border: 0; border-radius: 6px;
    box-shadow: 0 8px 0 #6d4a17, 0 12px 26px rgba(0,0,0,.6);
    transition: transform 110ms ease-out, box-shadow 110ms ease-out, filter 140ms ease-out;
    cursor: pointer;
  }
  .isaac-landing__enter:hover { filter: brightness(1.06); }
  .isaac-landing__enter:focus-visible { outline: 2px solid #e9dfcf; outline-offset: 6px; }
  .isaac-landing__enter.is-pressed, .isaac-landing__enter:active {
    transform: translateX(-50%) translateZ(70px) translateY(6px);
    box-shadow: 0 2px 0 #6d4a17, 0 6px 14px rgba(0,0,0,.6);
  }
  .isaac-landing__hint {
    position: absolute; left: 0; right: 0; bottom: 2.5%; text-align: center; transform: translateZ(20px);
    color: #7d7263; font-size: clamp(10px, 1.6vmin, 12px);
  }
  .isaac-landing__hint kbd {
    font: inherit; background: #241d19; border: 1px solid #3a2f27; border-radius: 3px; padding: 1px 5px;
  }
  .isaac-landing__pad {
    position: absolute; right: 14px; bottom: 12px; transform: translateZ(60px);
    display: flex; align-items: center; gap: 8px; font: inherit; font-size: 12px;
    color: #e9dfcf; background: #241d19; border: 1px solid #3a2f27; border-radius: 999px; padding: 9px 16px;
    cursor: pointer;
  }
  .isaac-landing__pad:hover { background: #2f251f; }
  .isaac-landing__pad[hidden] { display: none !important; }
  .isaac-landing__vignette {
    position: absolute; inset: 0; pointer-events: none;
    background: radial-gradient(70% 65% at 50% 50%, transparent 40%, rgba(0,0,0,.72) 100%);
  }
  @media (prefers-reduced-motion: reduce) {
    .isaac-landing__room, .isaac-landing__leaf, .isaac-landing { transition-duration: 1ms !important; }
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
      <div class="isaac-landing__floor"></div>
      <div class="isaac-landing__door">
        <div class="isaac-landing__frame"></div>
        <div class="isaac-landing__glow"></div>
        <div class="isaac-landing__leaf isaac-landing__leaf--left"></div>
        <div class="isaac-landing__leaf isaac-landing__leaf--right"></div>
      </div>
      <div class="isaac-landing__title">The Browsing of Isaac</div>
      <div class="isaac-landing__sub">Repentance+ in a browser tab</div>
      <button class="isaac-landing__enter" type="button">Enter</button>
      <div class="isaac-landing__hint">or press <kbd>Enter</kbd> · WASD moves, arrows shoot</div>
      <button class="isaac-landing__pad" type="button" hidden>📱 Use your phone as a controller</button>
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
    padBtn.addEventListener('click', (event) => { event.stopPropagation(); onPad(); });
  }

  return {
    element: el,
    enter,
    finish,
    state: () => state,
    isGone: () => finished,
    setPadLabel: (text) => { if (padBtn) padBtn.textContent = text; },
    destroy: () => {
      clearPending();
      doc.removeEventListener('keydown', onKeyDown);
      el.remove();
    },
  };
}

export default { createLanding, landingEnabled, LANDING_CSS, TIMELINE, TRANSITION_MS, defaultTimers };
