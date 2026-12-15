"use client";
import { Camera, Joystick } from "lucide-react";
import { Button } from "@heroui/button";
import { Badge } from "@heroui/badge";
import { useDisclosure } from "@heroui/modal";
import useSWR from "swr";
import axios from "axios";
import Head from "next/head";

import gallery from "../../config/config.gallery";
import config from "../../config/config";


import { AlbumsModal } from "./albums-modal";
import { IsaacModal } from "./isaac-modal";
import SocialMedia from "./social-media";
import { Spotify } from "./spotify";
import { BadgeAvatar } from "./badge-avatar";
import { UMimic } from "./mimic";

import { ThemeSwitch } from "@/components/app/theme-switch";
import { LanyardData } from "@/types/lanyard-data";

export interface LanyardResponse {
  data: LanyardData;
  success: boolean;
}

export default function Linktree() {
  const {
    isOpen: isAlbumsOpen,
    onOpen: onAlbumsOpen,
    onOpenChange: onAlbumsOpenChange,
  } = useDisclosure();
  const {
    isOpen: isIsaacOpen,
    onOpen: onIsaacOpen,
    onOpenChange: onIsaacOpenChange,
  } = useDisclosure();

  const { data } = useSWR<LanyardResponse>(
    "/lanyard",
    async () => {
      const res = await axios.get(
        "https://api.lanyard.rest/v1/users/" + config.lanyard.discordId,
      );

      return res.data;
    },
    { refreshInterval: 10000 },
  );

  return (
    <>
      {/* Preload album cover images */}
      <Head>
        {gallery.albums.map((album) => (
          <link
            key={album.coverImageSrc}
            as="image"
            href={album.coverImageSrc}
            rel="preload"
          />
        ))}
        {gallery.albums.map((album) =>
          album.posts.map((post) => (
            <link key={post.src} as="image" href={post.src} rel="preload" />
          )),
        )}
      </Head>
      <div className={"flex flex-col items-center justify-center gap-8"}>
        <Spotify data={data} />
        {/* avatar and status */}
        <BadgeAvatar data={data} />
        {/* Mimic, Gallery and theme switch */}
        <div className="flex flex-row gap-4 justify-center items-center">
          {/* AI Mimic Button */}
          {config.options.umimic && <UMimic />}
          {/* The game, with your phone as the controller */}
          {config.options.isaac !== false && (
            <Button
              isIconOnly
              className="shadow-custom hover:text-white bg-transparent hover:bg-primary"
              aria-label="The Binding of Isaac — play with your phone as the controller"
              title="The Binding of Isaac"
              onPress={onIsaacOpen}
            >
              <Joystick />
            </Button>
          )}
          {config.options.gallery && (
            <Button
              isIconOnly
              className="shadow-custom hover:text-white bg-transparent hover:bg-primary"
              onPress={onAlbumsOpen}
            >
              <Camera />
            </Button>
          )}
          <ThemeSwitch />
        </div>
        {/* albuns modal */}
        <AlbumsModal isOpen={isAlbumsOpen} onOpenChange={onAlbumsOpenChange} />
        {/* the game's QR card */}
        <IsaacModal isOpen={isIsaacOpen} onOpenChange={onIsaacOpenChange} />
        {/* Buttons */}
        <div className="flex flex-col gap-6">
          {config.buttons.map((button) => (
            <div key={button.link} className="relative inline-flex group">
              {button.special && (
                <div className="absolute -inset-1 bg-gradient-to-r from-primary via-purple-600 to-primary rounded-lg blur opacity-75 group-hover:opacity-100 transition duration-1000 group-hover:duration-200 animate-pulse" />
              )}
              {button.special ? (
                <Badge
                  className="font-bold"
                  color="primary"
                  content="R$10/mês"
                  placement="top-right"
                  size="lg"
                >
                  <Button
                    className="relative text-foreground hover:text-white w-64 hover:bg-primary bg-transparent shadow-custom border border-foreground/15 font-semibold"
                    size="lg"
                    onPress={() => window.open(button.link, "_blank")}
                  >
                    {button.title}
                  </Button>
                </Badge>
              ) : (
                <Button
                  className="relative text-foreground hover:text-white w-64 hover:bg-primary bg-transparent shadow-custom border border-foreground/15"
                  size="lg"
                  onPress={() => window.open(button.link, "_blank")}
                >
                  {button.title}
                </Button>
              )}
            </div>
          ))}
        </div>
        {/* Social Media */}
        <SocialMedia />
      </div>
    </>
  );
}
