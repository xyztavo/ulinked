import { ConfigProps } from "../types/config";

const config: ConfigProps = {
  options: {
    blog: true,
    gallery: false, // this will only hide the gallery page, you can still access it by going to its respective routes.
    umimic: true, // this is for the ai chatbot that mimics you
    isaac: true, // the joystick icon next to the chat button: the game, with your phone as the controller
    minecraft: true, // Minecraft Webcraft inside a modal
    wosu: true, // wosu! (osu! in the browser) inside a modal
    quaver: true, // Quaver Web Player (rhythm game) inside a modal
    hypno: true, // Hypno's Lullaby Reboot (FNF Poképasta, Godot/WASM 1080p) — opens hypno.lunai.monster in a new tab
  },
  nickname: "ustav",
  lanyard: {
    active: true /* if you don't wish to expose your Discord activities with lanyard, set to false */,
    discordId: "801073563368947742",
  },
  accentColor: "#7300ff",
  avatarImgSrc: "/assets/profile.png",
  buttons: [
    {
      title: "portfolio",
      link: "https://xyztavo.lunai.monster"
    },
    {
      title: "lunai.monster",
      link: "https://www.lunai.monster",
    },
    {
      title: "developer instagram",
      link: "https://www.instagram.com/ustav.dev/",
    },
    {
      title: "edits tiktok",
      link: "https://www.tiktok.com/@ustav.go",
    },
  ],
  githubLink: "https://github.com/xyztavo",
  instagramLink: "https://www.instagram.com/luna.ustav/",
  tiktokLink: "https://www.tiktok.com/@ustav.go",
  linkedInLink: "https://www.linkedin.com/in/gustavo-luna-6a33942aa/",
  discordLink: "https://discord.com/users/801073563368947742",
  ytMusicLink:
    "" /* if you don't wish the button to appear, you can either leave it blank or omit it */,
  youtubeLink: "https://www.youtube.com/@ustav_o",
  spotifyLink: "https://open.spotify.com/user/314j255v3f5u2yvilbdzywnsxps4",
  footer: "made with <3, ustav",
};

export default config;
