"use client";

import {
  useEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  CopyPlus,
  Film,
  Globe2,
  Play,
} from "lucide-react";
import { geoExamples } from "@/series/geo-examples";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { formatSeconds } from "./format";
import { GeoRemix } from "./geo-remix";
import { useSaveStoryboard } from "./guided-start";
import { StoryPlayer } from "./story-player";

type GalleryItem = {
  id: string;
  title: string;
  aspect: string;
  duration: number;
  requirements: string;
  source: string;
  remix: string;
  storyboard: unknown;
};

function Poster({ example }: { example: GalleryItem }) {
  const [missing, setMissing] = useState(false);
  return (
    <span className="relative grid aspect-video w-full place-items-center overflow-hidden bg-[#09162b] text-white">
      {missing ? (
        <span className="grid place-items-center gap-1 text-xs">
          <Film className="size-5" aria-hidden />
          Poster unavailable
        </span>
      ) : (
        <Image
          fill
          unoptimized
          src={"/api/series-formats/thumbs/" + encodeURIComponent(example.id)}
          alt={"A frame from " + example.title}
          className="object-contain"
          onError={() => setMissing(true)}
        />
      )}
    </span>
  );
}

// Mount the save hook with the dialog. Retries reuse the request identity,
// while opening a new copy of the same example starts a fresh episode.
function StoryDetails({ example }: { example: GalleryItem }) {
  const { save, busy, error } = useSaveStoryboard();
  const installed = geoExamples.find((item) => item.id === example.id);
  return (
    <div className="grid min-w-0 gap-4">
      <dl className="grid gap-3 text-sm">
        {[
          ["Sources", example.source],
          ["Requirements", example.requirements],
          ["Remix", example.remix],
        ].map(([label, value]) => (
          <div key={label} className="space-y-0.5">
            <dt className="font-semibold">{label}</dt>
            <dd className="text-muted-foreground wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-2 border-t pt-4">
        <Button
          type="button"
          disabled={busy}
          onClick={() => void save(() => example.storyboard)}
        >
          <CopyPlus aria-hidden />
          {busy ? "Creating copy…" : "Create editable copy"}
        </Button>
        <p className="text-muted-foreground text-xs">
          Start a new episode in Studio. The original stays in the gallery.
        </p>
      </div>
      {installed && (
        <GeoRemix
          example={installed}
          busy={busy}
          onSave={(board) => void save(() => board)}
        />
      )}
      {error && (
        <p role="alert" className="text-destructive text-sm wrap-anywhere">
          {error}
        </p>
      )}
    </div>
  );
}

export function StoryDialog({
  example,
  player,
  children,
}: {
  example: GalleryItem;
  player: ReactNode;
  children?: ReactElement;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        {children ?? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-label={"Watch " + example.title}
          >
            <Play aria-hidden /> Watch
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-4xl grid-cols-1 p-4 sm:p-6">
        <div className="min-w-0 space-y-1 pr-6">
          <DialogTitle className="wrap-anywhere">{example.title}</DialogTitle>
          <DialogDescription>
            {example.aspect} · {formatSeconds(example.duration)} · Local preview
          </DialogDescription>
        </div>
        <div className="grid min-w-0 grid-cols-1 items-start gap-5 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="min-w-0 md:sticky md:top-0">{player}</div>
          <StoryDetails example={example} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function WatchGeoExample({ id }: { id: string }) {
  const example = geoExamples.find((item) => item.id === id);
  return example ? (
    <StoryDialog example={example} player={<StoryPlayer example={example} />} />
  ) : null;
}

export function GeoGallery() {
  const strip = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ first: true, last: false });
  useEffect(() => {
    const list = strip.current;
    if (!list || typeof ResizeObserver === "undefined") return;
    function measure() {
      const { scrollLeft, scrollWidth, clientWidth } = list!;
      const first = scrollLeft <= 1;
      const last = scrollWidth - clientWidth - scrollLeft <= 1;
      setEdges((current) =>
        current.first === first && current.last === last
          ? current
          : { first, last },
      );
    }
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    list.addEventListener("scroll", measure);
    return () => {
      observer.disconnect();
      list.removeEventListener("scroll", measure);
    };
  }, []);
  function advance(direction: number) {
    const list = strip.current;
    if (!list) return;
    list.scrollBy({
      left: direction * list.clientWidth * 0.82,
      behavior: "auto",
    });
  }
  return (
    <section
      id="geo-stories"
      aria-label="Geo Stories"
      className="min-w-0 scroll-mt-20 space-y-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <Globe2 className="text-primary size-5" aria-hidden />
          Geo Stories
        </h2>
        <div className="flex gap-1.5" hidden={edges.first && edges.last}>
          <Button
            type="button"
            size="icon"
            variant="outline"
            aria-label="Previous stories"
            disabled={edges.first}
            onClick={() => advance(-1)}
          >
            <ArrowLeft aria-hidden />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="outline"
            aria-label="Next stories"
            disabled={edges.last}
            onClick={() => advance(1)}
          >
            <ArrowRight aria-hidden />
          </Button>
        </div>
      </div>
      <p className="text-muted-foreground text-sm">
        Watch a map story, then make a copy to edit the places, evidence and
        narration.
      </p>
      <ul
        ref={strip}
        className="flex snap-x snap-mandatory scroll-px-1 gap-3 overflow-x-auto p-1 pb-3 motion-safe:scroll-smooth"
      >
        {geoExamples.map((example) => (
          <li
            key={example.id}
            className="w-60 max-w-[86%] shrink-0 snap-start"
            data-example={example.id}
          >
            <StoryDialog
              example={example}
              player={<StoryPlayer example={example} />}
            >
              <button
                type="button"
                aria-label={"Watch " + example.title}
                className="group bg-card hover:border-primary focus-visible:ring-ring flex h-full w-full flex-col overflow-hidden rounded-xl border text-left shadow-sm focus-visible:ring-2"
              >
                <Poster example={example} />
                <span className="flex grow flex-col gap-2 p-3">
                  <span className="text-sm leading-snug font-semibold">
                    {example.title}
                  </span>
                  <span className="text-muted-foreground mt-auto flex items-center gap-2 text-xs tabular-nums">
                    <span className="text-primary flex items-center gap-1 font-medium group-hover:underline">
                      <Play aria-hidden className="size-3 fill-current" />
                      Watch
                    </span>
                    {example.aspect} · {formatSeconds(example.duration)}
                  </span>
                </span>
              </button>
            </StoryDialog>
          </li>
        ))}
      </ul>
    </section>
  );
}
