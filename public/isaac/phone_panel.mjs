// copied from scripts/recomp/web/phone_panel.mjs of the game repository by scripts/isaac/sync.mjs (sha256:08c2d47f9339d1ad).
// Edit it there and run `npm run isaac:sync`; this copy is overwritten.
// phone_panel.mjs -- the game page's "use your phone as a controller" panel: a QR
// code, the room code, and what the phone is doing right now.
//
// The QR is drawn locally (qr.mjs) as an inline SVG -- nothing is sent to a QR
// service, and the room code only travels in the URL's fragment, which the
// browser never sends to a server.
import { renderQrSvg } from './qr.mjs';
import { JOYSTICK_ICON } from './landing.mjs';

export const PANEL_CSS_ID = 'isaac-phone-panel-css';

export const PANEL_CSS = `
  .isaac-padpanel {
    position: fixed; inset: 0; z-index: 8; display: flex; align-items: center; justify-content: center;
    background: rgba(5, 4, 9, .76); backdrop-filter: blur(4px);
    font: 14px/1.45 system-ui, "Segoe UI", Roboto, sans-serif; color: #f4f1fa;
  }
  .isaac-padpanel[hidden] { display: none !important; }
  .isaac-padpanel__card {
    width: min(92vw, 380px); max-height: 92vh; overflow: auto; background: #0e0b15;
    border: 1px solid rgba(236,237,238,.15); border-radius: 12px; padding: 18px 18px 16px;
    box-shadow: 0 24px 60px rgba(0,0,0,.65), inset 0 1px 0 rgba(255,255,255,.04);
  }
  .isaac-padpanel__card h2 { margin: 0 0 4px; font-size: 16px; letter-spacing: .01em; display: flex; align-items: center; gap: 9px; }
  .isaac-padpanel__icon { display: inline-grid; place-items: center; width: 30px; height: 30px; border-radius: 9px; background: rgba(115,0,255,.18); color: #b794ff; }
  .isaac-padpanel__icon svg { width: 18px; height: 18px; }
  .isaac-padpanel__lead { margin: 0 0 14px; color: #9b93ac; font-size: 12px; }
  .isaac-padpanel__qr { display: flex; justify-content: center; margin: 4px 0 12px; }
  .isaac-padpanel__qr svg { width: min(60vw, 228px); height: auto; border-radius: 10px; image-rendering: pixelated; box-shadow: 0 8px 24px rgba(0,0,0,.35); }
  .isaac-padpanel__qr[data-empty="1"] { color: #9b93ac; font-size: 12px; text-align: center; }
  .isaac-padpanel__code {
    text-align: center; font-family: ui-monospace, Consolas, monospace; font-size: 24px; letter-spacing: .3em;
    color: #b794ff; margin: 0 0 4px; user-select: all;
  }
  .isaac-padpanel__status { text-align: center; font-size: 12px; color: #9b93ac; min-height: 1.4em; }
  .isaac-padpanel__status[data-state="paired"] { color: #b794ff; }
  .isaac-padpanel__status[data-state="error"], .isaac-padpanel__status[data-state="closed"] { color: #ff7a7a; }
  .isaac-padpanel__row { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin-top: 14px; }
  .isaac-padpanel button {
    font: inherit; font-size: 12px; font-weight: 500; color: #f4f1fa; background: #171122; border: 1px solid rgba(236,237,238,.15);
    border-radius: 12px; padding: 8px 13px; cursor: pointer; transition: background 140ms, border-color 140ms, transform 140ms;
  }
  .isaac-padpanel button:hover { background: #21182f; border-color: rgba(160,107,255,.35); }
  .isaac-padpanel button:active { transform: translateY(1px); }
  .isaac-padpanel button.primary { background: #7300ff; color: #ffffff; border-color: rgba(255,255,255,.16); font-weight: 600; }
  .isaac-padpanel button.primary:hover { background: #821dff; }
  .isaac-padpanel__keys { margin: 14px 0 0; padding: 10px 12px; background: #0a0810; border: 1px solid rgba(255,255,255,.06); border-radius: 10px; color: #9b93ac; font-size: 11.5px; }
  .isaac-padpanel__keys b { color: #f4f1fa; font-weight: 600; }
  .isaac-padpanel__note { margin: 10px 0 0; color: #726b80; font-size: 11px; text-align: center; }
  /* Icon only (Lucide's joystick): the words live in the label and the tooltip. */
  .isaac-padbtn {
    position: fixed; right: 8px; bottom: 8px; z-index: 7; display: grid; place-items: center;
    width: 44px; height: 44px; padding: 0; color: #f4f1fa; background: rgba(14,11,21,.9);
    border: 1px solid rgba(255,255,255,.12); border-radius: 50%; cursor: pointer; opacity: .88;
    transition: transform 140ms ease-out, opacity 140ms ease-out, color 140ms, border-color 140ms, background 140ms;
  }
  .isaac-padbtn svg { width: 21px; height: 21px; }
  .isaac-padbtn:hover { opacity: 1; transform: scale(1.05); background: #1f1730; border-color: rgba(160,107,255,.4); color: #c3a6ff; }
  .isaac-padbtn[data-state="paired"] { color: #c3a6ff; border-color: rgba(115,0,255,.65); opacity: 1; }
  .isaac-padbtn[data-state="paired"]::after {
    content: ""; position: absolute; right: 0; top: 0; width: 10px; height: 10px; border-radius: 50%;
    background: #9d6bff; box-shadow: 0 0 0 2px #0c0913, 0 0 8px rgba(115,0,255,.9);
  }
`;

function ensureStyles(doc) {
  if (doc.getElementById(PANEL_CSS_ID)) return;
  const style = doc.createElement('style');
  style.id = PANEL_CSS_ID;
  style.textContent = PANEL_CSS;
  doc.head.appendChild(style);
}

// What the panel says about a phone's state.
export function panelStatus({ status, detail, slot, paired } = {}) {
  if (status === 'error') return { text: detail || 'the relay could not be reached', state: 'error' };
  if (status === 'closed') return { text: detail ? `closed — ${detail}` : 'not connected', state: 'closed' };
  if (paired) return { text: slot >= 0 ? `a phone is playing as player ${slot + 1}` : 'a phone is connected', state: 'paired' };
  if (status === 'connecting') return { text: 'opening the room…', state: 'connecting' };
  if (status === 'open') return { text: 'waiting for a phone to scan…', state: 'open' };
  return { text: 'not connected', state: 'idle' };
}

export function createPhonePanel(opts = {}) {
  const {
    doc = typeof document !== 'undefined' ? document : null,
    controller,
    onClose = () => {},
    qrOptions = {},
    log = () => {},
  } = opts;
  if (!doc || !controller) throw new Error('createPhonePanel needs a document and a controller');
  ensureStyles(doc);

  const el = doc.createElement('div');
  el.className = 'isaac-padpanel';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Play with your phone');
  el.innerHTML = `
    <div class="isaac-padpanel__card" role="document">
      <h2><span class="isaac-padpanel__icon" data-icon aria-hidden="true"></span>Play with your phone</h2>
      <p class="isaac-padpanel__lead">Scan this with your phone and it becomes a controller: left thumb moves, right thumb shoots.</p>
      <div class="isaac-padpanel__qr" data-qr></div>
      <p class="isaac-padpanel__code" data-code>------</p>
      <p class="isaac-padpanel__status" data-status></p>
      <div class="isaac-padpanel__row">
        <button type="button" class="primary" data-open>Open the room</button>
        <button type="button" data-new>New code</button>
        <button type="button" data-kick>Drop the phone</button>
        <button type="button" data-close>Close</button>
      </div>
      <div class="isaac-padpanel__keys">
        <b>Left thumb</b> move · <b>right thumb</b> shoot · <b>ITEM / CARD</b> active item and card · <b>BOMB / DROP</b> ·
        <b>START</b> pause · <b>MAP</b> map and back
      </div>
      <p class="isaac-padpanel__note">Your phone talks to the relay in <span data-relay>—</span>; the code stays in the link's fragment.</p>
    </div>`;
  doc.body.appendChild(el);

  el.querySelector('[data-icon]').innerHTML = JOYSTICK_ICON;
  const qrBox = el.querySelector('[data-qr]');
  const codeEl = el.querySelector('[data-code]');
  const statusEl = el.querySelector('[data-status]');
  const relayEl = el.querySelector('[data-relay]');
  const openBtn = el.querySelector('[data-open]');

  function renderQr() {
    const invite = controller.inviteUrl();
    try {
      qrBox.dataset.empty = '0';
      qrBox.innerHTML = renderQrSvg(invite, { title: 'Phone controller link', light: '#ffffff', dark: '#0b0812', ...qrOptions });
    } catch (e) {
      // A URL too long for the encoder is worth saying out loud rather than
      // showing an empty box.
      qrBox.dataset.empty = '1';
      qrBox.textContent = `Could not draw the QR code (${e.message}). The link is ${invite}`;
    }
  }

  function refresh() {
    const snapshot = controller.snapshot();
    codeEl.textContent = snapshot.room;
    const status = panelStatus(snapshot);
    statusEl.textContent = status.text;
    statusEl.dataset.state = status.state;
    relayEl.textContent = snapshot.relayUrl.replace(/^wss?:\/\//, '');
    openBtn.textContent = snapshot.status === 'open' || snapshot.paired ? 'Close the room' : 'Open the room';
    renderQr();
  }

  function open() {
    el.hidden = false;
    controller.open();
    refresh();
  }
  function close() {
    el.hidden = true;
    onClose();
  }
  const toggle = () => (el.hidden ? open() : close());

  el.querySelector('[data-close]').addEventListener('click', close);
  el.querySelector('[data-new]').addEventListener('click', () => { controller.rotateCode(); refresh(); });
  el.querySelector('[data-kick]').addEventListener('click', () => { controller.kick('dropped from the game page'); refresh(); });
  openBtn.addEventListener('click', () => {
    if (controller.status === 'open' || controller.isPaired()) controller.close('closed from the game page');
    else controller.open();
    refresh();
  });
  el.addEventListener('click', (event) => { if (event.target === el) close(); });
  const onKey = (event) => { if (event.key === 'Escape' && !el.hidden) { event.stopPropagation(); close(); } };
  doc.addEventListener('keydown', onKey, true);

  const unsubscribe = controller.onChange(() => refresh());
  refresh();

  return {
    element: el,
    open,
    close,
    toggle,
    isOpen: () => !el.hidden,
    refresh,
    destroy: () => { unsubscribe(); doc.removeEventListener('keydown', onKey, true); el.remove(); },
  };
}

// The first thing the game page shows: the QR code, and one button to walk in. The
// phone can be scanning while the door is still shut, so it is player one from the
// first frame of the run.
export const START_MODAL_CSS = `
  .isaac-start { position: fixed; inset: 0; z-index: 9; display: flex; align-items: center; justify-content: center;
    background: radial-gradient(60% 60% at 50% 45%, rgba(15,11,24,.78), rgba(5,4,9,.94)); backdrop-filter: blur(5px);
    font: 14px/1.45 system-ui, "Segoe UI", Roboto, sans-serif; color: #f4f1fa;
    animation: isaac-start-in 200ms ease-out both; }
  .isaac-start[hidden] { display: none !important; }
  @keyframes isaac-start-in { from { opacity: 0; } to { opacity: 1; } }
  .isaac-start__card {
    width: min(92vw, 420px); text-align: center; padding: 24px 22px 20px;
    background: linear-gradient(#100c19, #0c0913); border: 1px solid rgba(236,237,238,.15); border-radius: 12px;
    box-shadow: 0 30px 80px rgba(0,0,0,.72), inset 0 1px 0 rgba(255,255,255,.05);
    animation: isaac-start-card 240ms cubic-bezier(.2,.9,.3,1) both;
  }
  @keyframes isaac-start-card { from { opacity: 0; transform: translateY(10px) scale(.98); } to { opacity: 1; transform: none; } }
  .isaac-start__title { display: flex; align-items: center; justify-content: center; gap: 10px; margin: 0 0 6px; font-size: 18px; letter-spacing: .01em; }
  .isaac-start__title span.icon { display: inline-grid; place-items: center; width: 32px; height: 32px; border-radius: 10px; background: rgba(115,0,255,.18); color: #b794ff; }
  .isaac-start__title svg { width: 19px; height: 19px; }
  .isaac-start__lead { margin: 0 0 16px; color: #9b93ac; font-size: 12.5px; }
  .isaac-start__qr { display: grid; place-items: center; margin: 0 auto 12px; width: min(58vw, 226px); height: min(58vw, 226px);
    background: #ffffff; border-radius: 12px; padding: 10px; box-sizing: border-box; }
  .isaac-start__qr svg { width: 100%; height: 100%; display: block; }
  .isaac-start__qr[data-empty="1"] { background: #120e1b; color: #9b93ac; font-size: 12px; padding: 18px; }
  .isaac-start__code { font-family: ui-monospace, Consolas, monospace; font-size: 22px; letter-spacing: .3em; color: #b794ff; margin: 0 0 4px; user-select: all; }
  .isaac-start__hint { margin: 0 0 18px; color: #7e768f; font-size: 11.5px; }
  .isaac-start__row { display: flex; flex-direction: column; gap: 8px; }
  .isaac-start button { font: inherit; border-radius: 12px; cursor: pointer; padding: 13px 18px; border: 1px solid rgba(236,237,238,.15); background: #171122; color: #f4f1fa; transition: background 140ms, border-color 140ms, transform 140ms; }
  .isaac-start button:hover { background: #21182f; border-color: rgba(160,107,255,.35); }
  .isaac-start button:active { transform: translateY(1px); }
  .isaac-start button.primary {
    border: 1px solid rgba(255,255,255,.16); font-weight: 700; letter-spacing: .16em; text-transform: uppercase; color: #ffffff;
    background: #7300ff;
    box-shadow: inset 0 1px 0 rgba(255,255,255,.2), 0 12px 32px rgba(115,0,255,.36);
  }
  .isaac-start button.primary:hover { background: #821dff; }
  .isaac-start button.primary:active { transform: translateY(1px) scale(.99); background: #6600e0; }
  .isaac-start button.ghost { background: transparent; color: #9b93ac; font-size: 12px; border-color: transparent; }
  .isaac-start button.ghost:hover { color: #f4f1fa; background: transparent; }
  @media (prefers-reduced-motion: reduce) { .isaac-start, .isaac-start__card { animation: none; } }
`;

export function createStartModal(opts = {}) {
  const { doc = typeof document !== 'undefined' ? document : null, controller, onEnter = () => {}, onSkip = null, log = () => {} } = opts;
  if (!doc || !controller) throw new Error('createStartModal needs a document and a controller');
  ensureStyles(doc);
  if (!doc.getElementById('isaac-start-css')) {
    const style = doc.createElement('style');
    style.id = 'isaac-start-css';
    style.textContent = START_MODAL_CSS;
    doc.head.appendChild(style);
  }

  const el = doc.createElement('div');
  el.className = 'isaac-start';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Play with your phone');
  el.innerHTML = `
    <div class="isaac-start__card" role="document">
      <h2 class="isaac-start__title"><span class="icon" data-icon aria-hidden="true"></span>Play with your phone</h2>
      <p class="isaac-start__lead">Scan this and your phone becomes the controller — left thumb moves, right thumb shoots.</p>
      <div class="isaac-start__qr" data-qr></div>
      <p class="isaac-start__code" data-code>------</p>
      <p class="isaac-start__hint">No phone? The keyboard works too: WASD moves, arrows shoot.</p>
      <div class="isaac-start__row">
        <button type="button" class="primary" data-enter>Enter the game</button>
        <button type="button" class="ghost" data-skip hidden>Enter without the phone</button>
      </div>
    </div>`;
  el.querySelector('[data-icon]').innerHTML = JOYSTICK_ICON;
  doc.body.appendChild(el);

  const qrBox = el.querySelector('[data-qr]');
  const codeEl = el.querySelector('[data-code]');
  const skipBtn = el.querySelector('[data-skip]');
  if (onSkip) skipBtn.hidden = false;

  function render() {
    const snapshot = controller.snapshot();
    codeEl.textContent = snapshot.room;
    try {
      qrBox.dataset.empty = '0';
      qrBox.innerHTML = renderQrSvg(controller.inviteUrl(), { title: 'Phone controller link', light: '#ffffff', dark: '#0b0812' });
    } catch (e) {
      qrBox.dataset.empty = '1';
      qrBox.textContent = `Could not draw the QR code (${e.message})`;
    }
  }

  function close() { el.hidden = true; }
  function open() { el.hidden = false; render(); controller.open(); }

  el.querySelector('[data-enter]').addEventListener('click', () => { close(); onEnter(); });
  skipBtn.addEventListener('click', () => { close(); (onSkip || onEnter)(); });
  el.addEventListener('click', (event) => { if (event.target === el) { close(); onEnter(); } });
  const onKey = (event) => {
    if (el.hidden) return;
    if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') { event.preventDefault(); close(); onEnter(); }
  };
  doc.addEventListener('keydown', onKey, true);
  const unsubscribe = controller.onChange((ev) => { if (ev.type === 'room' && !el.hidden) render(); });
  log('the start card is ready');

  return {
    element: el,
    open,
    close,
    isOpen: () => !el.hidden,
    render,
    destroy: () => { unsubscribe(); doc.removeEventListener('keydown', onKey, true); el.remove(); },
  };
}

// A small always-there button that opens the panel; the landing shows its own.
export function createPadButton(opts = {}) {
  const { doc = typeof document !== 'undefined' ? document : null, onOpen = () => {}, controller = null } = opts;
  if (!doc) throw new Error('createPadButton needs a document');
  ensureStyles(doc);
  const btn = doc.createElement('button');
  btn.type = 'button';
  btn.className = 'isaac-padbtn';
  btn.innerHTML = JOYSTICK_ICON;
  const label = () => {
    const paired = controller ? controller.isPaired() : false;
    const text = paired ? 'A phone is playing — show the QR code' : 'Play with your phone as a controller';
    btn.setAttribute('aria-label', text);
    btn.title = text;
    btn.dataset.state = paired ? 'paired' : 'idle';
  };
  label();
  btn.addEventListener('click', () => onOpen());
  const unsubscribe = controller ? controller.onChange(() => label()) : () => {};
  return { element: btn, destroy: () => { unsubscribe(); btn.remove(); } };
}

export default { createPhonePanel, createPadButton, createStartModal, panelStatus, PANEL_CSS, START_MODAL_CSS };
