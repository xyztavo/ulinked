export interface ConfigProps {
  options: Options;
  nickname: string;
  lanyard: Lanyard;
  accentColor: string;
  avatarImgSrc: string;
  buttons: Button[];
  githubLink?: string;
  instagramLink?: string;
  tiktokLink?: string;
  linkedInLink?: string;
  discordLink?: string;
  ytMusicLink?: string;
  youtubeLink?: string;
  spotifyLink?: string;
  whatsAppLink?: string;
  mailLink?: string;
  footer: string;
}

interface Button {
  title: string;
  link: string;
  special?: boolean; // Special featured button with glow effect
}

interface Lanyard {
  active: boolean;
  discordId: string;
}

interface Options {
  gallery: boolean;
  blog: boolean;
  umimic: boolean;
  /** The joystick icon beside the chat button: the game, with a phone as the controller. */
  isaac?: boolean;
  /** Minecraft in the browser (webcraft), opened inside the site's modal. */
  minecraft?: boolean;
  /** wosu! (osu! in the browser), opened inside the site's modal. */
  wosu?: boolean;
  /** Quaver Web Player (rhythm game in the browser). */
  quaver?: boolean;
  /** Hypno's Lullaby Reboot [Demo] (Godot/WASM in 1080p, hosted at hypno.lunai.monster). */
  hypno?: boolean;
}
