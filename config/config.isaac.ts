// The game (docs/ISAAC.md): the joystick icon beside the chat button, and the relay
// the phone talks to. The relay is the padrelay service in the umimic repository,
// deployed on DisCloud — set its subdomain here and the QR code, the game page and
// the phone all agree on it.
const isaac = {
  // Where the relay lives. Leave it as it is when umimic is on this subdomain; a
  // local relay is picked up automatically when the site runs on localhost.
  relayUrl: "wss://umimic.discloud.app",
  // The phone page the QR opens, relative to the site.
  padPage: "/isaac/pad.html",
};

export default isaac;
