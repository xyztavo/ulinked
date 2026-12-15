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

export function IsaacModal({
  isOpen,
  onOpenChange,
}: {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}) {
  const [qr, setQr] = useState<string>("");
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
          pageUrl: new URL("/isaac/pad.html", window.location.href).toString(),
          room,
        });

        if (cancelled) return;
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

  const enter = useCallback(() => {
    // The card is behind us: the game page goes straight to its doorway.
    const url = `/isaac/?room=${encodeURIComponent(code)}&token=${encodeURIComponent(
      token,
    )}&modal=0`;

    window.open(url, "_blank");
  }, [code, token]);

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
