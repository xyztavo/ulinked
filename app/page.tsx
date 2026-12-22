"use client";
import React, { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

import config from "../config/config";

import Blog from "@/components/blog/blog";
import Footer from "@/components/app/footer";
import { IsaacScreen } from "@/components/app/isaac-screen";
import Linktree from "@/components/app/linktree";
import { MineScreen } from "@/components/app/mine-screen";

type Scene = "site" | "isaac" | "mine";

export default function Home() {
  const [scene, setScene] = useState<Scene>("site");
  const siteRef = useRef<HTMLDivElement>(null);
  const isaacRef = useRef<HTMLDivElement>(null);
  const mineRef = useRef<HTMLDivElement>(null);

  const canIsaac = config.options.isaac !== false;
  const canMine = config.options.minecraft !== false;

  // Only the face looking at the camera is focusable/clickable.
  useEffect(() => {
    siteRef.current?.toggleAttribute("inert", scene !== "site");
    isaacRef.current?.toggleAttribute("inert", scene !== "isaac");
    mineRef.current?.toggleAttribute("inert", scene !== "mine");
  }, [scene]);

  useEffect(() => {
    document.body.style.overflow = scene === "site" ? "" : "hidden";
  }, [scene]);

  useEffect(() => {
    if (scene === "site") return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;

      event.preventDefault();
      setScene((current) => (current === "mine" ? "isaac" : "site"));
    };

    document.addEventListener("keydown", onKeyDown);

    return () => document.removeEventListener("keydown", onKeyDown);
  }, [scene]);

  const openGames = () => {
    setScene(canIsaac ? "isaac" : "mine");
  };

  return (
    <div className="scene-viewport fixed inset-0 z-20 bg-background">
      <div className="scene-shift">
        <div className="scene-cube" data-scene={scene}>
          {/* SITE FACE */}
          <div
            ref={siteRef}
            aria-hidden={scene !== "site"}
            className="scene-face scene-face--site bg-background text-foreground"
          >
            <div className="relative flex min-h-full flex-col items-center justify-center px-4 py-10">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[url('/assets/static.gif')] bg-repeat opacity-5"
              />
              <div className="relative z-10 flex w-full flex-col items-center justify-center">
                <div className="flex flex-col items-center justify-center gap-12 md:flex-row md:gap-[10rem]">
                  <Linktree onOpenGames={openGames} />
                  {config.options.blog && <Blog />}
                </div>
                <Footer />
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
              showMinecraft={canMine}
              onBack={() => setScene("site")}
              onMinecraft={() => setScene("mine")}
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
              onBack={() => setScene("isaac")}
            />
          </div>
        </div>
      </div>

      {scene !== "site" && (
        <button
          aria-label="Close"
          className="absolute right-4 top-4 z-50 grid h-10 w-10 place-items-center rounded-xl border border-foreground/15 bg-background/85 text-foreground/60 transition-colors hover:border-primary hover:bg-primary hover:text-white sm:right-6 sm:top-6"
          type="button"
          onClick={() => setScene("site")}
        >
          <X size={17} />
        </button>
      )}
    </div>
  );
}
