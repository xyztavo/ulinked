import { Button } from "@heroui/button";
import { motion } from "framer-motion";
import { Disc3 } from "lucide-react";

import { AppModal } from "@/components/ui/app-modal";
import gallery from "@/config/config.gallery";

export function AlbumsModal({
  isOpen,
  onOpenChange,
}: {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}) {
  return (
    <AppModal
      isOpen={isOpen}
      labelledBy="albums-modal-title"
      size="2xl"
      onClose={() => onOpenChange(false)}
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex items-center gap-3 pb-4 pl-5 pr-12 pt-5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-foreground/15 text-primary">
            <Disc3 size={18} />
          </span>
          <div className="flex flex-col">
            <span
              className="text-base font-semibold leading-tight"
              id="albums-modal-title"
            >
              My Albums
            </span>
            <span className="text-[11px] font-normal text-foreground/50">
              A few collections
            </span>
          </div>
        </div>
        <div className="flex min-h-0 flex-1 flex-row flex-wrap items-start justify-center gap-4 overflow-y-auto px-5 py-5">
          {gallery.albums.map((album, i) => (
            <motion.a
              key={i}
              className="group flex w-32 flex-col overflow-hidden rounded-xl border border-foreground/15 transition-colors hover:border-primary/60"
              href={album.route}
              whileHover={{ y: -3 }}
            >
              <img
                alt={`${album.title} cover`}
                className="h-32 w-32 object-cover"
                src={album.coverImageSrc}
              />
              <span className="truncate px-2 py-2 text-center text-xs font-medium text-foreground transition-colors group-hover:text-primary">
                {album.title}
              </span>
            </motion.a>
          ))}
        </div>
        <div className="flex justify-end px-5 pb-5 pt-1">
          <Button
            className="font-semibold"
            color="primary"
            onPress={() => onOpenChange(false)}
          >
            Close
          </Button>
        </div>
      </div>
    </AppModal>
  );
}
