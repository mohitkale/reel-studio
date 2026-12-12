"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";

type SceneWindow = Window & { PREVIEW?: { seek: (t: number) => void } };
/** A continuous clock for locally compiled, caption-only preview pages. */
export function CaptionPlayer({
  scenes,
  title,
  kind,
  aspect,
}: {
  scenes: { html: string; duration: number }[];
  title: string;
  kind: "map" | "story";
  aspect: string;
}) {
  const frames = useRef<(HTMLIFrameElement | null)[]>([]);
  let duration = 0;
  const starts: number[] = [];
  for (const scene of scenes) {
    starts.push(duration);
    duration += scene.duration;
  }
  const indexAt = (t: number) => starts.findLastIndex((start) => t >= start);
  const resume = useRef(0);
  const [playing, play] = useState(false);
  const [loaded, setLoaded] = useState<Set<number>>(() => new Set());
  const ready = loaded.size === scenes.length;
  const [position, setPosition] = useState(
    kind === "story" ? 0 : Math.min(duration * 0.45, 2.5),
  );
  function seek(t: number) {
    const index = indexAt(t);
    const player = (frames.current[index]?.contentWindow as SceneWindow | null)
      ?.PREVIEW;
    // At either end, hold a readable frame instead of the entry or exit fade.
    const visibleTime =
      t >= duration - 0.01
        ? Math.max(starts[index]!, duration - 0.45)
        : t === 0
          ? 0.2
          : t;
    player?.seek(visibleTime - starts[index]!);
    setPosition(t);
  }
  const advance = useEffectEvent(seek);
  useEffect(() => {
    if (!playing) return;
    const start = performance.now();
    const offset = resume.current;
    let token = 0;
    function tick(now: number) {
      const next = Math.min(duration, offset + (now - start) / 1000);
      advance(next);
      resume.current = next >= duration ? 0 : next;
      if (next >= duration) play(false);
      else token = requestAnimationFrame(tick);
    }
    token = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(token);
  }, [playing, duration]);
  return (
    <div className="grid min-w-0 gap-2">
      <div
        className="relative overflow-hidden rounded-lg bg-black"
        style={{
          aspectRatio: aspect.replace(":", "/"),
          maxHeight: 445,
          width: "100%",
        }}
      >
        {scenes.map(({ html }, i) => {
          const active = i === indexAt(position);
          return (
            <iframe
              key={i}
              ref={(node) => {
                frames.current[i] = node;
              }}
              srcDoc={html}
              title={active ? title : title + " · scene " + (i + 1)}
              aria-hidden={!active}
              tabIndex={-1}
              className={
                "absolute inset-0 h-full w-full " +
                (active ? "visible" : "invisible")
              }
              onLoad={() => {
                const win = frames.current[i]
                  ?.contentWindow as SceneWindow | null;
                if (!win?.PREVIEW) return;
                void win.document.fonts.ready.then(() => {
                  if (frames.current[i]?.contentWindow === win) {
                    if (active) seek(position);
                    setLoaded((current) => new Set(current).add(i));
                  }
                });
              }}
            />
          );
        })}
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          type="button"
          disabled={!ready}
          onClick={() => {
            play(!playing);
          }}
        >
          {playing ? <Pause /> : <Play />}
          {playing ? "Pause " + kind : "Play " + kind}
        </Button>
        <input
          className="accent-primary min-w-0 flex-1"
          type="range"
          aria-label={kind === "map" ? "Map playhead" : "Story playhead"}
          min={0}
          max={duration}
          step={0.01}
          value={position}
          disabled={!ready}
          onChange={(e) => {
            play(false);
            const t = e.target.valueAsNumber;
            resume.current = t >= duration - 0.01 ? 0 : t;
            seek(t);
          }}
        />
        <span className="text-xs tabular-nums">{position.toFixed(1)}s</span>
      </div>
      <p className="text-muted-foreground text-xs">
        Caption preview · Draft timing · No voice needed
      </p>
    </div>
  );
}
