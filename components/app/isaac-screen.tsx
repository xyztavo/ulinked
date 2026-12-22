"use client";

import { ArrowLeft, ExternalLink, Github, Joystick, Pickaxe } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@heroui/button";

import credits from "@/config/config.credits";
import isaac from "@/config/config.isaac";

const loadModule = async <T,>(url: string): Promise<T> => {
  const importer = new Function("u", "return import(u)") as (
    u: string,
  ) => Promise<T>;

  return importer(url);
};

type ProtocolModule = {
  generatePadCode: () => string;
  generatePadToken: () => string;
  buildPadInviteUrl: (options: {
    pageUrl: string;
    room: string;
    relayUrl?: string;
  }) => string;
};

type QrModule = {
  renderQrSvg: (text: string, options?: Record<string, unknown>) => string;
};

type Landing = {
  element: HTMLElement;
  enter: () => boolean;
  isGone: () => boolean;
  destroy: () => void;
};

type LandingModule = {
  createLanding: (options: {
    host: HTMLElement;
    reducedMotion?: boolean;
    onEnter?: () => void;
  }) => Landing;
};

export function IsaacScreen({
  active,
  showMinecraft,
  onBack,
  onMinecraft,
}: {
  active: boolean;
  showMinecraft: boolean;
  onBack: () => void;
  onMinecraft: () => void;
}) {
  const [qr, setQr] = useState("");
  const [padUrl, setPadUrl] = useState("/isaac/pad.html");
  const [code, setCode] = useState("");
  const [token, setToken] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!active || code) return;

    let cancelled = false;

    (async () => {
      try {
        const [pad, qrMod] = await Promise.all([
          loadModule<ProtocolModule>("/isaac/pad_protocol.mjs"),
          loadModule<QrModule>("/isaac/qr.mjs"),
        ]);
        const room = pad.generatePadCode();
        const secret = pad.generatePadToken();
        const invite = pad.buildPadInviteUrl({
          pageUrl: new URL(isaac.padPage, window.location.origin).toString(),
          room,
          relayUrl: isaac.relayUrl,
        });

        if (cancelled) return;
        setPadUrl(new URL(isaac.padPage, window.location.origin).toString());
        setQr(
          qrMod.renderQrSvg(invite, {
            title: "Phone controller link",
            light: "#ffffff",
            dark: "#0b0812",
          }),
        );
        setCode(room);
        setToken(secret);
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [active, code]);

  const playDoorway = useCallback(async () => {
    const url = `/isaac/?room=${encodeURIComponent(code)}&token=${encodeURIComponent(
      token,
    )}&modal=0&landing=0&padws=${encodeURIComponent(isaac.relayUrl)}`;

    try {
      const { createLanding } = await loadModule<LandingModule>(
        "/isaac/landing.mjs",
      );
      const host = document.createElement("div");

      host.style.cssText =
        "position:fixed;inset:0;z-index:80;background:#09070f";
      document.body.appendChild(host);
      const previousOverflow = document.body.style.overflow;

      document.body.style.overflow = "hidden";
      const reduced =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const landing = createLanding({ host, reducedMotion: reduced });
      let left = false;
      const go = () => {
        if (left) return;

        left = true;
        document.body.style.overflow = previousOverflow;
        window.location.assign(url);
      };

      landing.element.addEventListener("click", go);
      landing.enter();
      const watch = window.setInterval(() => {
        if (landing.isGone()) {
          window.clearInterval(watch);
          go();
        }
      }, 100);

      window.setTimeout(go, 6000);
    } catch {
      window.location.assign(url);
    }
  }, [code, token]);

  const enter = () => {
    onBack();
    void playDoorway();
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
          <Joystick size={20} />
        </span>
        <div className="flex min-w-0 flex-col">
          <h2 className="truncate text-base font-semibold leading-tight sm:text-lg">
            The Binding of Isaac
          </h2>
          <span className="truncate text-[11px] text-foreground/50 sm:text-xs">
            Play with your phone as the controller
          </span>
        </div>
      </div>

      <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-y-auto px-4 py-4 sm:gap-5">
        {error ? (
          <p className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
            Could not build the QR code ({error}).
          </p>
        ) : qr ? (
          <div className="rounded-xl bg-white p-3 shadow-[0_12px_40px_rgba(0,0,0,.45)]">
            <div
              dangerouslySetInnerHTML={{ __html: qr }}
              aria-label="Phone controller link"
              className="h-44 w-44 [&>svg]:h-full [&>svg]:w-full sm:h-56 sm:w-56"
            />
          </div>
        ) : (
          <div className="h-48 w-48 animate-pulse rounded-xl border border-foreground/15 bg-primary/10 sm:h-60 sm:w-60" />
        )}
        <div className="flex flex-col items-center gap-1">
          <span className="text-[10px] uppercase tracking-[0.22em] text-foreground/50">
            Room code
          </span>
          <p className="font-mono text-2xl tracking-[0.3em] text-primary sm:text-3xl">
            {code || "······"}
          </p>
        </div>
        <p className="max-w-md text-center text-xs leading-relaxed text-foreground/60 sm:text-sm">
          Scan the code, or open{" "}
          <span className="font-mono text-primary">
            {padUrl.replace(/^https?:\/\//, "")}
          </span>{" "}
          on your phone and type this code. No phone? The keyboard works too:
          WASD moves, arrows shoot.
        </p>
      </div>

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-4 pb-5 pt-2 sm:px-8 sm:pb-7">
        <div className="flex flex-wrap items-center gap-2">
          {showMinecraft && (
            <button
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-foreground/15 bg-transparent px-4 text-xs font-semibold uppercase tracking-[.16em] text-foreground transition-colors hover:border-primary hover:bg-primary hover:text-white"
              type="button"
              onClick={onMinecraft}
            >
              <Pickaxe size={15} />
              Jogar Minecraft
            </button>
          )}
          <a
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-foreground/15 bg-transparent px-3 text-xs font-medium text-foreground/70 transition-colors hover:border-primary hover:bg-primary hover:text-white"
            href={credits.isaac.site}
            rel="noreferrer"
            target="_blank"
          >
            <ExternalLink size={14} />
            Isaac original
          </a>
          <a
            aria-label={`${credits.author.name} no GitHub`}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-foreground/15 bg-transparent px-3 text-xs font-medium text-foreground/70 transition-colors hover:border-primary hover:bg-primary hover:text-white"
            href={credits.author.github}
            rel="noreferrer"
            target="_blank"
          >
            <Github size={14} />
            GitHub
          </a>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            className="border border-foreground/15 bg-transparent text-foreground hover:border-primary hover:bg-primary hover:text-white"
            onPress={onBack}
          >
            Back
          </Button>
          <Button
            className="font-semibold"
            color="primary"
            isDisabled={!code}
            onPress={enter}
          >
            Enter the game
          </Button>
        </div>
      </div>
    </div>
  );
}
