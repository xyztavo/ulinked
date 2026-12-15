# The game, hosted by this app

`/isaac` is *The Binding of Isaac: Repentance+* — the WebAssembly port
([chiikabu/the-browsing-of-isaac](https://github.com/chiikabu/the-browsing-of-isaac),
GPL-3.0) — served by this Next.js app, with two additions:

- a **doorway landing**: the page opens on a 3D cellar door and the Enter press
  walks through it into the run (the press is also the user gesture the game's
  audio needs);
- a **QR phone controller**: a phone scans the code, opens `/isaac/pad.html`, and
  its two thumbs and buttons become a controller — player one when no gamepad is
  plugged in, the first free co-op slot otherwise.

## How it fits together

```
public/isaac/index.html     the game page (generated build) + one injected <script>
public/isaac/pad.html       the phone page the QR opens
public/isaac/*.mjs          the page modules (copied from the game repository)
public/isaac/isaac-phone.mjs this app's glue: landing + QR panel + the pad bridge
scripts/isaac/sync.mjs      copies the modules and (re)writes the game page
```

The game page is the project's published single-file build. It cannot be rebuilt
here (that needs the game's own files and toolchain), so `sync.mjs` takes it from
the nested game repository (`the-browsing-of-isaac/`, its own clone with its own
`.git`) and injects one marked block — a `<script type="module">` and a small
script that makes the page wait for the Play press. The game's payload (module,
memory image, archives) still streams from the project's CDN, exactly as it does
on the author's own site: this app hosts the page, not the game's data.

Nothing in the game was rebuilt: the port already polls virtual XInput pads
(`window.isaacVirtualPads`, how its online co-op feeds remote controllers), and
`isaac-phone.mjs` answers that poll with the phone's state — wrapping the page's
own registry so the co-op slots keep working.

## Everyday use

```sh
npm run isaac:sync     # after the game repository changes (or first time)
npm run isaac:check    # fails when public/isaac is out of date
npm run dev            # http://localhost:3000/isaac
```

`predev` checks the copy and refreshes it when stale; `prebuild` always refreshes
it, so a deploy can never ship a half-updated page.

## Options

| Query | Effect |
| --- | --- |
| `?landing=0` | skip the doorway (the page's own Play button is used) |
| `?pad=1` | open the phone panel as soon as the page is up |
| `?padws=wss://…` | use another relay for this visit |
| `?padpage=URL` | hand out another pad page in the QR |

## The relay

The phone and the page talk over a WebSocket relay, because the phone is not on
the same network connection as the browser tab. This app ships none: the default
is `padrelay` in the umimic service (`github.com/xyztavo/umimic`), deployed on
DisCloud, and the QR carries it explicitly when it is not the built-in one.

- Deployed relay: set `window.isaacPadRelayUrl` in `public/isaac/isaac-phone.mjs`
  (or pass `?padws=`) if the subdomain differs from `wss://umimic.discloud.app`.
- Local development: a page on `localhost` automatically uses the local relay
  (`ws://localhost:8787`), started from the game repository:

  ```sh
  node the-browsing-of-isaac/scripts/recomp/coop/pad_server.mjs --port 8787
  ```

  For a real phone on the same Wi-Fi, run it with `--lan` and pass both addresses
  explicitly: `/isaac?padws=ws://192.168.x.y:8787&padpage=http://192.168.x.y:3000/isaac/pad.html`.

## Testing

```sh
# the game repository's own suites (protocol, QR, relay, pad client, landing)
cd the-browsing-of-isaac && node --test tests/recomp-pad.test.js tests/recomp-landing.test.js

# the whole flow in a real browser, over Chrome DevTools Protocol
node the-browsing-of-isaac/scripts/recomp/web/drive_phonepad.mjs "http://127.0.0.1:3000/isaac/index.html"
# add --boot-wait 300 to also wait for the game page's own pad poll and ask it
# what it sees on player one's slot
```

The driver needs a Chromium and a relay (`--lan` for a phone); it prints
PASS/FAIL per step and exits non-zero on failure.
