"use client";

import { Button } from "@heroui/button";
import { Music } from "lucide-react";
import { useState } from "react";

import { LanyardResponse } from "./linktree";

import { AppModal } from "@/components/ui/app-modal";
import config from "@/config/config";

export function Spotify({ data }: { data?: LanyardResponse }) {
  const [isSpotifyOpen, setIsSpotifyOpen] = useState(false);
  const onSpotifyOpen = () => setIsSpotifyOpen(true);
  const onSpotifyOpenChange = (open: boolean) => setIsSpotifyOpen(open);

  return (
    <>
      {/* spotify trigger */}
      {data?.data.spotify && config.lanyard && (
        <div className="flex flex-row items-center justify-center gap-2">
          <Button
            isIconOnly
            className="shadow-custom hover:text-white bg-transparent hover:bg-primary"
            size="sm"
            onPress={onSpotifyOpen}
          >
            <Music className="p-1" />
          </Button>
          <Button
            className="shadow-custom bg-transparent hover:bg-primary max-w-60 text-foreground"
            onPress={onSpotifyOpen} // This will trigger opening the modal
          >
            {data.data.spotify.song && <>{data.data.spotify.song}</>}
          </Button>
        </div>
      )}
      {/* spotify modal */}
      <AppModal
        isOpen={isSpotifyOpen}
        labelledBy="spotify-modal-title"
        size="md"
        onClose={() => onSpotifyOpenChange(false)}
      >
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex items-center gap-3 pb-4 pl-5 pr-12 pt-5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-foreground/15 text-primary">
              <Music size={18} />
            </span>
            <div className="flex flex-col">
              <span
                className="text-base font-semibold leading-tight"
                id="spotify-modal-title"
              >
                Now playing
              </span>
              <span className="text-[11px] font-normal text-foreground/50">
                on Spotify
              </span>
            </div>
          </div>
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-y-auto px-5 py-5">
            {data?.data.spotify?.track_id ? (
              <a
                className="group flex w-full max-w-xs flex-col items-center gap-4 rounded-xl border border-foreground/15 p-4 transition-colors hover:border-primary/60"
                href={`https://open.spotify.com/track/${data.data.spotify.track_id}`}
                rel="noreferrer"
                target="_blank"
              >
                {data.data.spotify.album_art_url && (
                  <img
                    alt="Album art"
                    className="h-36 w-36 rounded-xl shadow-[0_12px_32px_rgba(0,0,0,.45)] transition-transform duration-300 group-hover:scale-[1.03]"
                    src={data.data.spotify.album_art_url}
                  />
                )}
                <div className="flex flex-col items-center text-center">
                  {data.data.spotify.song && (
                    <h2 className="text-base font-semibold text-foreground transition-colors group-hover:text-primary">
                      {data.data.spotify.song}
                    </h2>
                  )}
                  {data.data.spotify.artist && (
                    <p className="text-sm text-foreground/60">
                      {data.data.spotify.artist}
                    </p>
                  )}
                  {data.data.spotify.album && (
                    <p className="text-xs text-foreground/45">
                      {data.data.spotify.album}
                    </p>
                  )}
                </div>
              </a>
            ) : (
              <p className="py-6 text-sm text-foreground/50">
                Nothing playing right now.
              </p>
            )}
          </div>
          <div className="flex flex-row items-center justify-between gap-3 px-5 pb-5 pt-1">
            {data?.data.spotify?.track_id && (
              <a
                aria-label="Open this track on Spotify"
                className="block h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-foreground/15 transition-transform duration-300 hover:scale-105"
                href={`https://open.spotify.com/track/${data.data.spotify.track_id}`}
                rel="noreferrer"
                target="_blank"
              >
                <img
                  alt="a gif of a cat jamming to the music."
                  className="h-full w-full object-cover"
                  src="/assets/cat-jam.gif"
                />
              </a>
            )}
            <Button
              className="ml-auto font-semibold"
              color="primary"
              onPress={() => onSpotifyOpenChange(false)}
            >
              Close
            </Button>
          </div>
        </div>
      </AppModal>
    </>
  );
}
