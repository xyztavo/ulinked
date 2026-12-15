"use client";

import { Button } from "@heroui/button";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
} from "@heroui/modal";
import { Joystick } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import isaac from "@/config/config.isaac";

// The game is a plain page under public/isaac (see docs/ISAAC.md). Its two
// helpers are browser modules, so they are loaded at runtime instead of being
// bundled: the `new Function` wrapper keeps the bundler out of the import.
const loadModule = async <T,>(url: string): Promise<T> => {
  const importer = new Function("u", "return import(u)") as (
    u: string,
  ) => Promise<T>;

  return importer(url);
};

// The room code, the host token and the invite URL all come from the page's own
// protocol module, so the card and the game page cannot disagree about the format.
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

// The doorway the game opens on, played here first: the same scene and timeline the
// game page uses, so the site's card walks you through it and then hands over.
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

export function IsaacModal({
  isOpen,
  onOpenChange,
}: {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}) {
  const [qr, setQr] = useState<string>("");
  const [padUrl, setPadUrl] = useState<string>("/isaac/pad.html");
  const [code, setCode] = useState<string>("");
  const [token, setToken] = useState<string>("");
  const [error, setError] = useState<string>("");

  // One room per opening: the QR the phone scans and the room the game page opens
  // are the same code, so the phone is already player one when the run starts.
  useEffect(() => {
    if (!isOpen || code) return;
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
        setQr(qrMod.renderQrSvg(invite, { title: "Phone controller link" }));
        setCode(room);
        setToken(secret);
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, code]);

  // The doorway plays over the site, then the tab becomes the game: the game page
  // is asked to skip its own landing (?landing=0) because this one just played.
  const playDoorway = useCallback(async () => {
    // The relay is named explicitly so the game page and the QR cannot disagree.
    const url = `/isaac/?room=${encodeURIComponent(code)}&token=${encodeURIComponent(
      token,
    )}&modal=0&landing=0&padws=${encodeURIComponent(isaac.relayUrl)}`;

    try {
      const { createLanding } = await loadModule<LandingModule>(
        "/isaac/landing.mjs",
      );
      const host = document.createElement("div");

      host.style.cssText =
        "position:fixed;inset:0;z-index:80;background:#0a0806";
      document.body.appendChild(host);
      // The walk owns the screen: nothing scrolls behind the door.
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

      // A click anywhere while the door opens skips the rest of the walk.
      landing.element.addEventListener("click", go);
      landing.enter();
      const watch = window.setInterval(() => {
        if (landing.isGone()) {
          window.clearInterval(watch);
          go();
        }
      }, 100);
      // Nothing may leave a visitor staring at a closed door.
      window.setTimeout(go, 6000);
    } catch {
      window.location.assign(url);
    }
  }, [code, token]);

  const enter = useCallback(() => {
    void playDoorway();
  }, [playDoorway]);

  return (
    <Modal
      className="font-mono"
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      size="lg"
    >
      <ModalContent>
        {(onClose) => (
          <>
            <ModalHeader className="flex flex-col gap-1">
              <span className="flex items-center gap-2">
                <Joystick className="text-primary" size={20} />
                Play with your phone
              </span>
              <span className="text-sm font-normal text-default-500">
                Scan this and your phone becomes the controller — left thumb
                moves, right thumb shoots.
              </span>
            </ModalHeader>
            <ModalBody className="items-center justify-center gap-3">
              {error ? (
                <p className="text-sm text-danger">
                  Could not build the QR code ({error}).
                </p>
              ) : qr ? (
                <div
                  aria-label="Phone controller link"
                  className="h-56 w-56 rounded-lg bg-[#f4e7c8] p-2 [&>svg]:h-full [&>svg]:w-full"
                  dangerouslySetInnerHTML={{ __html: qr }}
                />
              ) : (
                <div className="h-56 w-56 animate-pulse rounded-lg bg-default-100" />
              )}
              <p className="font-mono text-2xl tracking-[0.3em] text-primary">
                {code || "······"}
              </p>
              <p className="text-center text-xs text-default-500">
                Scan the code, or open{" "}
                <span className="font-mono text-primary">
                  {padUrl.replace(/^https?:\/\//, "")}
                </span>{" "}
                on your phone and type this code.
              </p>
              <p className="text-center text-xs text-default-500">
                No phone? The keyboard works too: WASD moves, arrows shoot.
              </p>
            </ModalBody>
            <ModalFooter>
              <Button color="default" variant="light" onPress={onClose}>
                Not now
              </Button>
              <Button
                className="font-bold"
                color="primary"
                isDisabled={!code}
                onPress={() => {
                  enter();
                  onClose();
                }}
              >
                Enter the game
              </Button>
            </ModalFooter>
          </>
        )}
      </ModalContent>
    </Modal>
  );
}
