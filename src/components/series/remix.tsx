"use client";
import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { apiPost } from "@/lib/api-client";
import type { remix } from "@/library/series-remix";

export function growth<T>(growth: unknown) {
  return apiPost<T>("/api/series-episodes/start", { growth });
}
export function show(value: unknown) {
  return JSON.stringify(value, null, 2);
}
type Report = Awaited<ReturnType<typeof remix>>;
export function Remix({
  from,
  initial,
  revision,
}: {
  from: string;
  initial?: unknown;
  revision?: string;
}) {
  const [text, set] = React.useState(initial ? show(initial) : ""),
    [pin, pinTo] = React.useState(revision),
    [result, report] = React.useState<Report>(),
    [error, tell] = React.useState(""),
    [busy, wait] = React.useState(false),
    [reviewed, review] = React.useState(false);
  const key = React.useRef("");
  function change(value: string) {
    set(value);
    report(undefined);
    review(false);
    key.current = "";
  }
  async function run(mode: "load" | "preview" | "save") {
    wait(true);
    tell("");
    try {
      const r = await growth<Report>({
        action: "remix",
        from,
        ...(mode === "load"
          ? {}
          : {
              revision: pin,
              storyboard: JSON.parse(text),
              reviewedEvidence: reviewed,
            }),
        ...(mode === "save"
          ? {
              accept: result?.accept,
              requestKey: (key.current ||= crypto.randomUUID()),
            }
          : {}),
      });
      pinTo(r.revision);
      set(show(r.storyboard));
      report(r);
      if (mode === "load") {
        key.current = "";
        review(false);
      }
    } catch (e) {
      tell(String(e));
    } finally {
      wait(false);
    }
  }
  let board: Report["storyboard"] | undefined;
  try {
    board = JSON.parse(text);
  } catch {}
  const cast = board?.pack?.cast;
  return (
    <fieldset
      disabled={busy}
      className="grid min-w-0 gap-3 rounded-lg border p-3 text-sm"
    >
      <legend className="font-semibold">
        {initial ? "Make a copy" : "Continue as a new episode"}
      </legend>
      {!initial && (
        <Button variant="outline" onClick={() => void run("load")}>
          {text ? "Reload saved script" : "Load saved script"}
        </Button>
      )}
      {text && (
        <>
          {board?.pack && Array.isArray(board.scenes) && (
            <>
              <label>
                New topic or title
                <Input
                  value={String(board.title ?? "")}
                  onChange={(e) =>
                    change(show({ ...board, title: e.target.value }))
                  }
                />
              </label>
              <label>
                Frame
                <NativeSelect
                  value={String(board.format ?? "")}
                  onChange={(e) =>
                    change(show({ ...board, format: e.target.value }))
                  }
                >
                  {["9:16", "1:1", "16:9"].map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </NativeSelect>
              </label>
              <label>
                Brand accent
                <Input
                  type="color"
                  value={String(
                    (board.pack.profile as { accent?: string })?.accent ??
                      "#71e2bd",
                  )}
                  onChange={(e) =>
                    change(
                      show({
                        ...board,
                        pack: {
                          ...board.pack,
                          profile: {
                            ...Object(board.pack.profile),
                            accent: e.target.value,
                          },
                        },
                      }),
                    )
                  }
                />
              </label>
              {Array.isArray(cast) &&
                cast.map((c, i) => (
                  <div key={i} className="grid grid-cols-2 gap-2">
                    {["name", "voiceId"].map((k) => (
                      <label key={k}>
                        {c?.id} · {k}
                        <Input
                          value={String(c?.[k] ?? "")}
                          onChange={(e) => {
                            cast[i] = { ...c, [k]: e.target.value };
                            change(show(board));
                          }}
                        />
                      </label>
                    ))}
                  </div>
                ))}
              {board.scenes.map((s, i) => (
                <div key={i}>
                  {["headline", "narration"]
                    .filter((k) => typeof s?.[k] === "string")
                    .map((k) => (
                      <label key={k}>
                        {i + 1} · {k}
                        <Input
                          value={String(s[k])}
                          onChange={(e) => {
                            s[k] = e.target.value;
                            change(show(board));
                          }}
                        />
                      </label>
                    ))}
                </div>
              ))}
            </>
          )}
          <label>
            Editable Storyboard v1 · script, voice, shot and media references
            <Textarea
              rows={8}
              value={text}
              onChange={(e) => change(e.target.value)}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={reviewed}
              onChange={(e) => {
                review(e.target.checked);
                report(undefined);
              }}
            />{" "}
            I checked the sources and dates for this topic.
          </label>
          <Button variant="outline" onClick={() => void run("preview")}>
            Review copy
          </Button>
          {result && (
            <>
              <p className="break-all">
                Changed fields · {result.diff.join(", ") || "none"}
              </p>
              {[...result.required, ...result.warnings].map((v, i) => (
                <p key={i}>{v}</p>
              ))}
              {"id" in result ? (
                <Link className="underline" href={"/series/" + result.id}>
                  Open new episode
                </Link>
              ) : (
                <Button
                  disabled={!!result.required.length}
                  onClick={() => void run("save")}
                >
                  Save new episode
                </Button>
              )}
            </>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  );
}
