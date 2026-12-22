"use client";

import { X } from "lucide-react";
import { ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type ModalSize = "sm" | "md" | "lg" | "xl" | "2xl" | "game";

const SIZES: Record<ModalSize, string> = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-xl",
  "2xl": "max-w-2xl",
  game: "max-w-6xl",
};

export interface AppModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
  size?: ModalSize;
  className?: string;
  ariaLabel?: string;
  labelledBy?: string;
  hideCloseButton?: boolean;
}

// A small modal built on a portal: no component-library wrapper between the
// panel and the classes below, so the border and surface are the same as the
// ulinked buttons (border-foreground/15 + shadow-custom).
export function AppModal({
  isOpen,
  onClose,
  children,
  size = "md",
  className = "",
  ariaLabel,
  labelledBy,
  hideCloseButton = false,
}: AppModalProps) {
  const [mounted, setMounted] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    previousFocus.current = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();

        return;
      }

      if (event.key !== "Tab") return;

      const panel = panelRef.current;

      if (!panel) return;

      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null || el.tagName === "IFRAME");

      if (!focusable.length) {
        event.preventDefault();
        panel.focus();

        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    const focusTimer = window.setTimeout(() => {
      const panel = panelRef.current;

      if (!panel) return;

      const target = panel.querySelector<HTMLElement>("[data-autofocus]");

      (target ?? panel).focus();
    }, 30);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      previousFocus.current?.focus?.();
    };
  }, [isOpen]);

  if (!mounted || !isOpen) return null;

  return createPortal(
    <div className="app-modal-backdrop fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-6">
      <button
        aria-label="Close modal"
        className="absolute inset-0 cursor-default"
        tabIndex={-1}
        type="button"
        onClick={() => onCloseRef.current()}
      />
      <div
        ref={panelRef}
        aria-label={ariaLabel}
        aria-labelledby={labelledBy}
        aria-modal="true"
        className={`app-modal-panel relative z-10 flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-xl border border-foreground/15 bg-background text-foreground shadow-custom outline-none ${SIZES[size]} ${className}`}
        role="dialog"
        tabIndex={-1}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 bg-[url('/assets/static.gif')] bg-repeat opacity-5"
        />
        {!hideCloseButton && (
          <button
            aria-label="Close"
            className="absolute right-3 top-3 z-20 grid h-8 w-8 place-items-center rounded-lg border border-foreground/15 bg-background/85 text-foreground/60 transition-colors hover:border-primary hover:bg-primary hover:text-white"
            type="button"
            onClick={() => onCloseRef.current()}
          >
            <X size={16} />
          </button>
        )}
        <div className="relative z-10 flex min-h-0 flex-1 flex-col">
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}
