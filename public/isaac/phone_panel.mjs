// copied from scripts/recomp/web/phone_panel.mjs of the game repository by scripts/isaac/sync.mjs (sha256:a48fc1ebe266b1ba).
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
    background: rgba(6, 5, 4, .72); backdrop-filter: blur(2px);
    font: 14px/1.45 system-ui, "Segoe UI", Roboto, sans-serif; color: #e9dfcf;
  }
  .isaac-padpanel[hidden] { display: none !important; }
  .isaac-padpanel__card {
    width: min(92vw, 380px); max-height: 92vh; overflow: auto; background: #211b17;
    border: 1px solid #3a2f27; border-radius: 10px; padding: 16px 18px 14px;
    box-shadow: 0 24px 60px rgba(0,0,0,.6);
  }
  .isaac-padpanel__card h2 { margin: 0 0 2px; font-size: 15px; letter-spacing: .04em; display: flex; align-items: center; gap: 8px; }
  .isaac-padpanel__icon { display: inline-grid; place-items: center; width: 26px; height: 26px; border-radius: 8px; background: #2c241f; color: #e0a842; }
  .isaac-padpanel__icon svg { width: 17px; height: 17px; }
  .isaac-padpanel__lead { margin: 0 0 12px; color: #a1937f; font-size: 12px; }
  .isaac-padpanel__qr { display: flex; justify-content: center; margin: 4px 0 10px; }
  .isaac-padpanel__qr svg { width: min(60vw, 232px); height: auto; border-radius: 6px; image-rendering: pixelated; }
  .isaac-padpanel__qr[data-empty="1"] { color: #a1937f; font-size: 12px; text-align: center; }
  .isaac-padpanel__code {
    text-align: center; font-family: ui-monospace, Consolas, monospace; font-size: 26px; letter-spacing: .3em;
    color: #e0a842; margin: 0 0 4px; user-select: all;
  }
  .isaac-padpanel__status { text-align: center; font-size: 12px; color: #a1937f; min-height: 1.4em; }
  .isaac-padpanel__status[data-state="paired"] { color: #79b36a; }
  .isaac-padpanel__status[data-state="error"], .isaac-padpanel__status[data-state="closed"] { color: #d24d3f; }
  .isaac-padpanel__row { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin-top: 12px; }
  .isaac-padpanel button {
    font: inherit; font-size: 12px; color: #e9dfcf; background: #2c241f; border: 1px solid #3a2f27;
    border-radius: 6px; padding: 7px 12px; cursor: pointer;
  }
  .isaac-padpanel button:hover { background: #372c25; }
  .isaac-padpanel button.primary { background: #e0a842; color: #1b120c; border-color: #e0a842; font-weight: 600; }
  .isaac-padpanel__keys { margin: 12px 0 0; padding: 10px 12px; background: #1a1512; border-radius: 8px; color: #a1937f; font-size: 11.5px; }
  .isaac-padpanel__keys b { color: #e9dfcf; font-weight: 600; }
  .isaac-padpanel__note { margin: 10px 0 0; color: #7d7263; font-size: 11px; text-align: center; }
  /* Icon only (Lucide's joystick): the words live in the label and the tooltip. */
  .isaac-padbtn {
    position: fixed; right: 8px; bottom: 8px; z-index: 7; display: grid; place-items: center;
    width: 44px; height: 44px; padding: 0; color: #e9dfcf; background: rgba(33,27,23,.88);
    border: 1px solid #3a2f27; border-radius: 50%; cursor: pointer; opacity: .85;
    transition: transform 140ms ease-out, opacity 140ms ease-out, color 140ms, border-color 140ms;
  }
  .isaac-padbtn svg { width: 21px; height: 21px; }
  .isaac-padbtn:hover { opacity: 1; transform: scale(1.06); }
  .isaac-padbtn[data-state="paired"] { color: #9ada86; border-color: #3d6b34; opacity: 1; }
  .isaac-padbtn[data-state="paired"]::after {
    content: ""; position: absolute; right: 1px; top: 1px; width: 10px; height: 10px; border-radius: 50%;
    background: #79b36a; box-shadow: 0 0 0 2px #14110f, 0 0 8px rgba(121,179,106,.9);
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
      qrBox.innerHTML = renderQrSvg(invite, { title: 'Phone controller link', ...qrOptions });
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

export default { createPhonePanel, createPadButton, panelStatus, PANEL_CSS };
