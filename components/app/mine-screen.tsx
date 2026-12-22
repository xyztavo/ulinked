"use client";

import { ArrowLeft, ExternalLink, Gamepad2, Github, Maximize2, Pickaxe } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import credits from "@/config/config.credits";
import mine from "@/config/config.mine";

export function MineScreen({
  active,
  onBack,
  onGames,
}: {
  active: boolean;
  onBack: () => void;
  onGames: () => void;
}) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [showFrame, setShowFrame] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // Keep the iframe during the 90° turn back so the face does not go blank,
  // then release it once that face is out of view.
  useEffect(() => {
    if (active) {
      setLoaded(false);
      setShowFrame(true);

      return;
    }

    const timer = window.setTimeout(() => {
      setShowFrame(false);
      setLoaded(false);
    }, 760);

    return () => window.clearTimeout(timer);
  }, [active]);

  const goFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();

      return;
    }

    if (frameRef.current?.requestFullscreen) {
      void frameRef.current.requestFullscreen().catch(() => {});
    }
  };

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden text-foreground">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[url('/assets/static.gif')] bg-repeat opacity-5"
      />
      <div className="relative z-10 flex items-center gap-3 pl-4 pr-16 pt-4 sm:pl-8 sm:pr-20 sm:pt-6">
        <button
          aria-label="Voltar"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-foreground/15 bg-transparent text-foreground/60 transition-colors hover:border-primary hover:bg-primary hover:text-white"
          type="button"
          onClick={onBack}
        >
          <ArrowLeft size={17} />
        </button>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-foreground/15 text-primary">
          <Pickaxe size={20} />
        </span>
        <div className="flex min-w-0 flex-col">
          <h2 className="truncate text-base font-semibold leading-tight sm:text-lg">
            Minecraft
          </h2>
          <span className="truncate text-[11px] text-foreground/50 sm:text-xs">
            Java Edition 26.3 · webcraft no navegador
          </span>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <button
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-foreground/15 bg-transparent px-3 text-xs text-foreground transition-colors hover:border-primary hover:bg-primary hover:text-white"
            title="Jogos"
            type="button"
            onClick={onGames}
          >
            <Gamepad2 size={14} />
            <span className="hidden sm:inline">Jogos</span>
          </button>
          <a
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-foreground/15 bg-transparent px-3 text-xs text-foreground transition-colors hover:border-primary hover:bg-primary hover:text-white"
            href={mine.url}
            rel="noreferrer"
            target="_blank"
          >
            <ExternalLink size={14} />
            <span className="hidden sm:inline">Nova aba</span>
          </a>
          <button
            aria-label="Fullscreen"
            className="grid h-10 w-10 place-items-center rounded-xl border border-foreground/15 bg-transparent text-foreground transition-colors hover:border-primary hover:bg-primary hover:text-white"
            type="button"
            onClick={goFullscreen}
          >
            <Maximize2 size={16} />
          </button>
        </div>
      </div>

      {showFrame && (
        <div className="relative z-10 min-h-0 flex-1 overflow-hidden border-t border-foreground/15 bg-black">
          <iframe
            ref={frameRef}
            allowFullScreen
            allow="autoplay; fullscreen; gamepad; pointer-lock; clipboard-write"
            className="h-full w-full border-0 bg-black"
            src={mine.url}
            title="Minecraft Webcraft"
            onLoad={() => setLoaded(true)}
          />
          {!loaded && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center bg-[#09070f] text-xs tracking-wide text-foreground/60">
              Carregando Minecraft…
            </div>
          )}
        </div>
      )}

      <div className="relative z-10 flex flex-wrap items-center justify-center gap-2 border-t border-foreground/15 bg-background px-4 py-2">
        <a
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-foreground/15 bg-transparent px-2.5 text-[11px] text-foreground/60 transition-colors hover:border-primary hover:bg-primary hover:text-white"
          href={credits.minecraft.repo}
          rel="noreferrer"
          target="_blank"
        >
          <Github size={13} />
          Webcraft no GitHub
        </a>
      </div>
    </div>
  );
}
