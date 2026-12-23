import mine from "./config.mine";
import quaver from "./config.quaver";
import wosu from "./config.wosu";
import credits from "./config.credits";
import nds from "./config.nds";

export type GameId = "isaac" | "minecraft" | "wosu" | "quaver" | "nds";

export type GameEntry = {
  id: GameId;
  title: string;
  subtitle: string;
  description: string;
  image: string;
  tag: string;
  repo: string;
  url?: string;
};

const games: GameEntry[] = [
  {
    id: "isaac",
    title: "The Binding of Isaac",
    subtitle: "Repentance+ no navegador",
    description:
      "O roguelike original compilado para WebAssembly, com controle pelo celular via QR code.",
    image: "/assets/games/isaac.webp",
    tag: "Roguelike",
    repo: credits.isaac.repo,
  },
  {
    id: "minecraft",
    title: "Minecraft",
    subtitle: "Java Edition 26.3",
    description:
      "Webcraft: o Minecraft Java no navegador, com mods, shaders e multiplayer.",
    image: "/assets/games/minecraft.webp",
    tag: "Sandbox",
    repo: credits.minecraft.repo,
    url: mine.url,
  },
  {
    id: "wosu",
    title: "wosu!",
    subtitle: "osu! no navegador",
    description:
      "Clique nos círculos no ritmo da música. Baixe beatmaps ou envie seus arquivos .osz.",
    image: "/assets/games/wosu.webp",
    tag: "Ritmo",
    repo: credits.wosu.repo,
    url: wosu.url,
  },
  {
    id: "quaver",
    title: "Quaver Web",
    subtitle: "Quaver no navegador",
    description:
      "Player web do Quaver (.qp) em 4K e 7K, com mapas oficiais e da comunidade, skins e leaderboard.",
    image: "/assets/games/quaver.webp",
    tag: "Ritmo",
    repo: credits.quaver.repo,
    url: quaver.url,
  },
  {
    id: "nds",
    title: "NDS Web",
    subtitle: "Nintendo DS no navegador",
    description:
      "Emulador de Nintendo DS com catálogo de hacks e homebrew livre, além de suporte às suas ROMs locais.",
    image: "/assets/games/nds.webp",
    tag: "Emulação",
    repo: credits.nds.repo,
    url: nds.url,
  },
];

export default games;
