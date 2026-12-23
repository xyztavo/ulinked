"use client";

import type { LucideIcon } from "lucide-react";
import type { GameEntry, GameId } from "@/config/config.games";

import {
  ArrowUpRight,
  AudioLines,
  Gamepad,
  Gamepad2,
  Joystick,
  Music2,
  Pickaxe,
  Play,
  Swords,
} from "lucide-react";
import { useMemo, useState } from "react";

import { AppModal } from "@/components/ui/app-modal";

const GAME_ICONS: Record<GameId, LucideIcon> = {
  isaac: Joystick,
  minecraft: Pickaxe,
  wosu: Music2,
  quaver: AudioLines,
  nds: Gamepad,
  "pokemon-boundless": Swords,
  "pokemon-platinum": Swords,
  "pokemon-heartfelt": Swords,
};

export function GamesHub({
  open,
  games,
  current,
  onClose,
  onSelect,
}: {
  open: boolean;
  games: GameEntry[];
  current: GameId | null;
  onClose: () => void;
  onSelect: (id: GameId) => void;
}) {
  const [filter, setFilter] = useState<string>("all");

  const filters = useMemo(() => {
    const counts = new Map<string, number>();

    for (const game of games) {
      counts.set(game.tag, (counts.get(game.tag) ?? 0) + 1);
    }

    return [
      { id: "all", label: "Todos", count: games.length },
      ...Array.from(counts.entries()).map(([tag, count]) => ({
        id: tag,
        label: tag,
        count,
      })),
    ];
  }, [games]);

  const activeFilter = filters.some((item) => item.id === filter)
    ? filter
    : "all";
  const visibleGames =
    activeFilter === "all"
      ? games
      : games.filter((game) => game.tag === activeFilter);

  return (
    <AppModal
      isOpen={open}
      labelledBy="games-hub-title"
      size="game"
      onClose={onClose}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 flex-col gap-3 border-b border-foreground/10 px-5 pb-4 pr-14 pt-5 sm:px-7 sm:pb-5 sm:pr-16 sm:pt-6">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-foreground/15 text-primary">
              <Gamepad2 size={19} />
            </span>
            <div className="min-w-0">
              <h2
                className="text-lg font-semibold leading-tight text-foreground sm:text-xl"
                id="games-hub-title"
              >
                Jogos
              </h2>
              <p className="mt-0.5 text-xs text-foreground/50">
                Escolha um jogo para girar o cubo até ele
              </p>
            </div>
          </div>

          <div
            aria-label="Filtrar por tipo de jogo"
            className="flex flex-wrap items-center gap-2"
            role="group"
          >
            {filters.map((item) => {
              const isActive = activeFilter === item.id;

              return (
                <button
                  key={item.id}
                  aria-pressed={isActive}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] transition-colors ${
                    isActive
                      ? "border-primary bg-primary text-white"
                      : "border-foreground/15 bg-foreground/[0.02] text-foreground/60 hover:border-primary/60 hover:text-foreground"
                  }`}
                  type="button"
                  onClick={() => setFilter(item.id)}
                >
                  {item.label}
                  <span className={isActive ? "text-white/70" : "text-foreground/35"}>
                    {item.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visibleGames.map((game) => {
              const Icon = GAME_ICONS[game.id];
              const isCurrent = current === game.id;

              return (
                <button
                  key={game.id}
                  aria-current={isCurrent ? "true" : undefined}
                  className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-foreground/[0.02] text-left outline-none transition-all duration-300 hover:-translate-y-1 hover:border-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
                    isCurrent
                      ? "border-primary/70 shadow-[0_12px_40px_rgba(115,0,255,.22)]"
                      : "border-foreground/15 hover:shadow-[0_18px_50px_rgba(115,0,255,.22)]"
                  }`}
                  type="button"
                  onClick={() => onSelect(game.id)}
                >
                  <div className="relative aspect-video overflow-hidden bg-black">
                    <img
                      alt={`${game.title} — ${game.subtitle}`}
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.045]"
                      loading="lazy"
                      src={game.image}
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background via-background/10 to-transparent opacity-90" />
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-white backdrop-blur-md">
                      <Icon size={12} />
                      {game.tag}
                    </span>
                    {isCurrent && (
                      <span className="absolute right-3 top-3 inline-flex items-center rounded-full bg-primary px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white">
                        Aberto
                      </span>
                    )}
                    <span className="absolute bottom-3 right-3 grid h-9 w-9 translate-y-1 place-items-center rounded-full border border-white/20 bg-primary text-white opacity-0 shadow-[0_6px_20px_rgba(115,0,255,.45)] transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
                      <Play fill="currentColor" size={14} />
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col gap-1.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-[15px] font-semibold leading-tight text-foreground">
                        {game.title}
                      </h3>
                      <ArrowUpRight
                        className="mt-0.5 shrink-0 text-foreground/35 transition-colors group-hover:text-primary"
                        size={15}
                      />
                    </div>
                    <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-primary/90">
                      {game.subtitle}
                    </p>
                    <p className="pt-1 text-xs leading-relaxed text-foreground/60">
                      {game.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </AppModal>
  );
}
