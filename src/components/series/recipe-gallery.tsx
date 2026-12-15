"use client";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { apiGet } from "@/lib/api-client";
import type { recipeCatalog } from "@/library/series-recipes";
import { Remix } from "./remix";

type Page = ReturnType<typeof recipeCatalog>;
export type Recipe = Page["items"][number];
const url = "/api/series-formats?recipes=true&";
export function RecipeGallery() {
  const [page, setPage] = React.useState<Page>(),
    [index, choose] = React.useState(0),
    [message, tell] = React.useState(""),
    [busy, wait] = React.useState(true);
  const query = React.useRef("");
  async function load(params: string, offset = 0) {
    wait(true);
    tell("");
    try {
      const data = await apiGet<Page>(url + params + "&offset=" + offset);
      setPage(data);
      choose(0);
      query.current = params;
    } catch (e) {
      tell(String(e));
    } finally {
      wait(false);
    }
  }
  React.useEffect(() => {
    let live = true;
    void apiGet<Page>(url)
      .then((data) => {
        if (live) setPage(data);
      })
      .catch((e) => {
        if (live) tell(String(e));
      })
      .finally(() => {
        if (live) wait(false);
      });
    return () => {
      live = false;
    };
  }, []);
  const selected = page?.items[index];
  return (
    <section
      className="grid min-w-0 grid-cols-1 gap-4"
      aria-label="Local recipes"
    >
      <div>
        <h2 className="text-xl font-semibold">Find a format</h2>
        <p className="text-muted-foreground text-sm">
          Explore a local example, then make your own copy.
        </p>
      </div>
      <form
        className="grid grid-cols-2 gap-2 md:grid-cols-5"
        onSubmit={(event) => {
          event.preventDefault();
          const params = new URLSearchParams();
          for (const [k, v] of new FormData(event.currentTarget))
            if (v) params.set(k, String(v));
          void load(params.toString());
        }}
      >
        <Input
          className="col-span-2"
          name="intent"
          aria-label="Recipe intent"
          placeholder="Try promo, comedy or geography"
        />
        <NativeSelect name="aspect" aria-label="Recipe aspect">
          <option value="">All aspects</option>
          {["9:16", "16:9", "1:1"].map((a) => (
            <option key={a}>{a}</option>
          ))}
        </NativeSelect>
        <NativeSelect name="sound" aria-label="Recipe sound">
          <option value="">Any sound</option>
          <option value="speech">Speech</option>
          <option value="score">Score</option>
          <option value="silent">Silent</option>
        </NativeSelect>
        <Button type="submit" disabled={busy}>
          Find recipes
        </Button>
      </form>
      {message && <p role="alert">{message}</p>}
      {page && (
        <div className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(17rem,1fr)_2fr]">
          <div className="grid min-w-0 grid-cols-1 gap-2">
            <p role="status">
              {busy
                ? "Searching…"
                : page.total
                  ? page.total + " recipes"
                  : "No matches. Try fewer filters."}
            </p>
            {page.items.map((item, i) => (
              <button
                type="button"
                key={item.id}
                aria-pressed={i === index}
                onClick={() => choose(i)}
                className="aria-pressed:border-primary aria-pressed:bg-muted grid gap-1 rounded-lg border p-3 text-left text-sm"
              >
                <strong>{item.title}</strong>
                <span>
                  {item.purpose} · {item.sound}
                </span>
                <span className="text-muted-foreground text-xs">
                  {item.preview
                    ? item.preview.duration.toFixed(1) + "s"
                    : "~" + item.estimate.max + "s"}{" "}
                  · {item.aspect} · {item.preview ? "Video" : "Example"}
                </span>
              </button>
            ))}
            <div className="flex items-center justify-between">
              <Button
                disabled={busy || !page.offset}
                variant="outline"
                onClick={() =>
                  void load(query.current, Math.max(0, page.offset - 6))
                }
              >
                Previous
              </Button>
              <Button
                disabled={busy || page.offset + page.items.length >= page.total}
                variant="outline"
                onClick={() => void load(query.current, page.offset + 6)}
              >
                Next
              </Button>
            </div>
            {page.issues.length > 0 && (
              <details>
                <summary>Unavailable files</summary>
                {page.issues.map((issue) => (
                  <p key={issue}>{issue}</p>
                ))}
              </details>
            )}
          </div>
          {selected && <Example key={selected.id} item={selected} />}
        </div>
      )}
    </section>
  );
}
function Example({ item }: { item: Recipe }) {
  const video = React.useRef<HTMLVideoElement>(null);
  const [message, tell] = React.useState(""),
    [manual, setManual] = React.useState(false),
    [input, setInput] = React.useState<unknown>();
  const [muted, mute] = React.useState(true);
  function play(at: number) {
    if (!video.current) return;
    video.current.currentTime = at;
    void video.current
      .play()
      .catch(() =>
        tell(
          "Could not start playback. Use the video controls or read the transcript.",
        ),
      );
  }
  async function use(download: boolean) {
    try {
      const recipe = (
        await apiGet<Page>(url + "id=" + encodeURIComponent(item.id))
      ).items[0];
      if (!recipe?.storyboard || recipe.revision !== item.revision)
        throw Error("Recipe changed. Search again.");
      if (!download) {
        video.current?.pause();
        setInput(recipe.storyboard);
        return;
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify(recipe.storyboard, null, 2)], {
          type: "application/json",
        }),
      );
      a.download = item.id + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (e) {
      tell(String(e));
    }
  }
  return (
    <Card className="grid min-w-0 grid-cols-1 gap-4 p-4">
      <div>
        <h3 className="text-lg font-semibold">{item.title}</h3>
        <p className="text-muted-foreground text-sm">
          {item.id} · v{item.version} · {item.reasons.join(" · ")}
        </p>
      </div>
      <div className="grid min-w-0 grid-cols-1 items-start gap-4 sm:grid-cols-2">
        <div className="grid min-w-0 grid-cols-1 gap-2">
          {item.preview ? (
            <>
              <video
                ref={video}
                src={item.preview.url}
                className="max-h-[55vh] w-full rounded-lg bg-black"
                aria-label={item.title + " preview"}
                controls
                muted={muted}
                playsInline
                preload="metadata"
                onVolumeChange={(e) => mute(e.currentTarget.muted)}
                onError={() =>
                  tell(
                    "Video unavailable. Read the transcript or download the example.",
                  )
                }
              />
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => play(0)}>
                  Replay
                </Button>
                {item.sound !== "silent" && (
                  <Button variant="outline" onClick={() => mute(!muted)}>
                    {muted ? "Enable sound" : "Mute"}
                  </Button>
                )}
              </div>
            </>
          ) : (
            <>
              {item.poster && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.poster}
                  alt="Example frames from this format"
                  onError={() => tell("Poster unavailable.")}
                />
              )}
              <p>Video unavailable. Open the JSON to make a local preview.</p>
            </>
          )}
        </div>
        <div className="grid min-w-0 gap-3 text-sm">
          <strong>Story beats · {item.timing}</strong>
          {item.beats.map((b) => (
            <div key={b.scene} className="grid gap-1">
              <button
                type="button"
                className="text-left font-medium enabled:underline"
                disabled={!item.preview}
                onClick={() => play(b.start)}
              >
                {b.start.toFixed(2)}s · {b.role} · {b.label}
              </button>
              {b.lines.map((l, i) => (
                <button
                  type="button"
                  className="text-left enabled:hover:underline"
                  key={i}
                  disabled={l.at === undefined}
                  onClick={() => play(l.at ?? b.start)}
                >
                  {l.at !== undefined && (
                    <span className="text-muted-foreground">
                      {l.at.toFixed(2)}s{" "}
                    </span>
                  )}
                  {l.speaker && <b>{l.speaker} </b>}
                  {l.text}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="grid gap-1 text-sm">
        <p>
          {item.fallback} · {item.aspects.join(", ")}
        </p>
        <p>
          Needs {item.required.join(", ")}. Optional media{" "}
          {item.optionalMedia.join(", ") || "none"}.
        </p>
        <p>{String(item.credit)}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void use(false)}>Use this format</Button>
        <Button variant="outline" onClick={() => void use(true)}>
          Download JSON
        </Button>
        <Button
          variant="outline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(item.prompt);
              tell("Prompt copied.");
            } catch {
              setManual(true);
            }
          }}
        >
          Copy MCP prompt
        </Button>
      </div>
      {manual && (
        <textarea
          aria-label="Copy prompt manually"
          readOnly
          onFocus={(e) => e.target.select()}
          value={item.prompt}
        />
      )}
      {message && <p role="status">{message}</p>}
      {!!input && (
        <Remix from={item.id} revision={item.revision} initial={input} />
      )}
    </Card>
  );
}
