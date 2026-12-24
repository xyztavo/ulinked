"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

import config from "../config/config";

import games, { GameId } from "@/config/config.games";
import Blog from "@/components/blog/blog";
import Footer from "@/components/app/footer";
import { GamesHub } from "@/components/app/games-hub";
import { IsaacScreen } from "@/components/app/isaac-screen";
import Linktree from "@/components/app/linktree";
import { MineScreen } from "@/components/app/mine-screen";
import { QuaverScreen } from "@/components/app/quaver-screen";
import { WosuScreen } from "@/components/app/wosu-screen";

type Scene = "site" | "isaac" | "mine" | "wosu" | "quaver";

// Five walls around the room (a pentagonal prism): turning +72° per wall
// brings each face to the camera, and the shortest path turns both ways.
const SCENE_ANGLES: Record<Scene, number> = {
  site: 0,
  isaac: 72,
  mine: 144,
  wosu: 216,
  quaver: 288,
};

const GAME_SCENES: Partial<Record<GameId, Scene>> = {
  isaac: "isaac",
  minecraft: "mine",
  wosu: "wosu",
  quaver: "quaver",
};

const SCENE_GAMES: Partial<Record<Scene, GameId>> = {
  isaac: "isaac",
  mine: "minecraft",
  wosu: "wosu",
  quaver: "quaver",
};

const canIsaac = config.options.isaac !== false;
const canMine = config.options.minecraft !== false;
const canWosu = config.options.wosu !== false;
const canQuaver = config.options.quaver !== false;
const canHypno = config.options.hypno !== false;

const GAME_ENABLED: Record<GameId, boolean> = {
  isaac: canIsaac,
  minecraft: canMine,
  wosu: canWosu,
  quaver: canQuaver,
  hypno: canHypno,
};

const availableGames = games.filter((game) => GAME_ENABLED[game.id]);

export default function Home() {
  const [scene, setScene] = useState<Scene>("site");
  const [rotation, setRotation] = useState(0);
  const [hubOpen, setHubOpen] = useState(false);
  const siteRef = useRef<HTMLDivElement>(null);
  const isaacRef = useRef<HTMLDivElement>(null);
  const mineRef = useRef<HTMLDivElement>(null);
  const wosuRef = useRef<HTMLDivElement>(null);
  const quaverRef = useRef<HTMLDivElement>(null);

  const goToScene = useCallback((next: Scene) => {
    setRotation((current) => {
      const target = SCENE_ANGLES[next];
      const delta = ((target - current + 540) % 360) - 180;

      return current + delta;
    });
    setScene(next);
  }, []);

  useEffect(() => {
    siteRef.current?.toggleAttribute("inert", hubOpen || scene !== "site");
    isaacRef.current?.toggleAttribute("inert", hubOpen || scene !== "isaac");
    mineRef.current?.toggleAttribute("inert", hubOpen || scene !== "mine");
    wosuRef.current?.toggleAttribute("inert", hubOpen || scene !== "wosu");
    quaverRef.current?.toggleAttribute(
      "inert",
      hubOpen || scene !== "quaver",
    );
  }, [scene, hubOpen]);

  useEffect(() => {
    document.body.style.overflow = scene === "site" ? "" : "hidden";
  }, [scene]);

  useEffect(() => {
    if (scene === "site" || hubOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;

      event.preventDefault();
      goToScene("site");
    };

    document.addEventListener("keydown", onKeyDown);

    return () => document.removeEventListener("keydown", onKeyDown);
  }, [scene, hubOpen, goToScene]);

  const selectGame = (id: GameId) => {
    const entry = games.find((game) => game.id === id);

    if (entry?.external && entry.url) {
      setHubOpen(false);
      // window.open(..., "noopener") returns null even when it opens the tab,
      // so the old window.open + location.assign fallback navigated twice.
      // A programmatic anchor click always opens exactly one new tab.
      const link = document.createElement("a");

      link.href = entry.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      link.remove();

      return;
    }

    const nextScene = GAME_SCENES[id];

    if (!nextScene) return;

    setHubOpen(false);
    goToScene(nextScene);
  };

  return (
    <>
      <div className="scene-viewport fixed inset-0 z-20 bg-background">
        <div className="scene-shift">
          <div
            className="scene-cube"
            data-scene={scene}
            style={{ transform: `rotateY(${rotation}deg)` }}
          >
            {/* SITE FACE */}
            <div
              ref={siteRef}
              aria-hidden={scene !== "site"}
              className="scene-face scene-face--site bg-background text-foreground"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[url('/assets/static.gif')] bg-repeat opacity-5"
              />
              <div className="relative z-10 h-full overflow-y-auto">
                <div className="flex min-h-full flex-col items-center justify-center px-4 py-10">
                  <div className="flex w-full flex-col items-center justify-center">
                    <div className="flex flex-col items-center justify-center gap-12 md:flex-row md:gap-[10rem]">
                      <Linktree onOpenGames={() => setHubOpen(true)} />
                      {config.options.blog && <Blog />}
                    </div>
                    <Footer />
                  </div>
                </div>
              </div>
            </div>

            {/* ISAAC FACE */}
            <div
              ref={isaacRef}
              aria-hidden={scene !== "isaac"}
              className="scene-face scene-face--isaac bg-background font-mono text-foreground"
            >
              <IsaacScreen
                active={scene === "isaac"}
                onBack={() => goToScene("site")}
                onGames={() => setHubOpen(true)}
              />
            </div>

            {/* MINECRAFT FACE */}
            <div
              ref={mineRef}
              aria-hidden={scene !== "mine"}
              className="scene-face scene-face--mine bg-background font-mono text-foreground"
            >
              <MineScreen
                active={scene === "mine"}
                onBack={() => goToScene("site")}
                onGames={() => setHubOpen(true)}
              />
            </div>

            {/* WOSU FACE */}
            <div
              ref={wosuRef}
              aria-hidden={scene !== "wosu"}
              className="scene-face scene-face--wosu bg-background font-mono text-foreground"
            >
              <WosuScreen
                active={scene === "wosu"}
                onBack={() => goToScene("site")}
                onGames={() => setHubOpen(true)}
              />
            </div>

            {/* QUAVER FACE */}
            <div
              ref={quaverRef}
              aria-hidden={scene !== "quaver"}
              className="scene-face scene-face--quaver bg-background font-mono text-foreground"
            >
              <QuaverScreen
                active={scene === "quaver"}
                onBack={() => goToScene("site")}
                onGames={() => setHubOpen(true)}
              />
            </div>
          </div>
        </div>

        {scene !== "site" && (
          <button
            aria-label="Close"
            className="absolute right-4 top-4 z-50 grid h-10 w-10 place-items-center rounded-xl border border-foreground/15 bg-background/85 text-foreground/60 transition-colors hover:border-primary hover:bg-primary hover:text-white sm:right-6 sm:top-6"
            type="button"
            onClick={() => goToScene("site")}
          >
            <X size={17} />
          </button>
        )}
      </div>

      <GamesHub
        current={SCENE_GAMES[scene] ?? null}
        games={availableGames}
        open={hubOpen}
        onClose={() => setHubOpen(false)}
        onSelect={selectGame}
      />
    </>
  );
}
