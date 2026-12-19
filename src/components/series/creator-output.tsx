"use client";
import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { apiPost } from "@/lib/api-client";
import { CutReview } from "@/components/production/cut-review";
import { SERIES_ASPECTS } from "@/series/aspect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const bundle = z.object({
  folder: z.string(),
  files: z.array(z.string()),
  replacements: z.array(z.string()),
});
export function BundleButton({ id, job }: { id: string; job: string }) {
  const [info, set] = useState<z.infer<typeof bundle>>(),
    [busy, start] = useState(false),
    [error, fail] = useState("");
  async function exportFiles() {
    start(true);
    fail("");
    try {
      set(
        bundle.parse(
          await apiPost(
            "/api/series-episodes/" +
              id +
              "/renders/" +
              encodeURIComponent(job) +
              "/export",
            { bundle: true },
          ),
        ),
      );
    } catch (e) {
      fail((e as Error).message);
    } finally {
      start(false);
    }
  }
  return (
    <div className="grid gap-2 text-sm">
      <CutReview key={job} cut={"episode:" + id + ":" + job} />
      <Button disabled={busy} variant="outline" onClick={exportFiles}>
        {busy ? "Packaging…" : "Export creator bundle"}
      </Button>
      {error && <p role="alert">{error}</p>}
      {info && (
        <div className="break-all" role="status">
          Verified {info.files.length} files in <code>{info.folder}</code>
          <div className="my-2">
            <Button variant="outline" size="sm" onClick={() => {
              fail("");
              void apiPost(`/api/series-episodes/${id}/renders/${job}`, { action: "open-bundle" })
                .catch((e: Error) => fail(e.message));
            }}>Open bundle folder</Button>
          </div>
          <details>
            <summary className="cursor-pointer">Download individual files</summary>
            <ul>{info.files.map((file) => (
              <li key={file}>
                <a className="underline" href={`/media/series/${id}/bundles/${job}/${encodeURIComponent(file)}`} download>{file}</a>
              </li>
            ))}</ul>
          </details>
          {!!info.replacements.length && (
            <p>Supply separately · {info.replacements.join(", ")}</p>
          )}
        </div>
      )}
    </div>
  );
}
const report = z.object({
  id: z
    .string()
    .regex(/^ep_[a-z0-9]{10}$/)
    .optional(),
  duration: z.number(),
  warnings: z.array(z.string()),
  revision: z.string(),
});
export function MakeCut({
  id,
  name,
  scenes,
}: {
  id: string;
  name: string;
  scenes: { slug: string; lines?: { text: string }[]; evidence?: unknown }[];
}) {
  const [aspect, setAspect] = useState("9:16"),
    [title, setTitle] = useState((name + " · Short").slice(0, 80)),
    [omit, setOmit] = useState<string[]>([]);
  const [result, setResult] = useState<z.infer<typeof report>>(),
    [busy, start] = useState(false),
    [error, fail] = useState("");
  const key = useRef(""),
    router = useRouter(),
    cache = useQueryClient();
  if (scenes.length < 2) return null;
  async function submit() {
    start(true);
    fail("");
    try {
      if (!key.current) key.current = crypto.randomUUID();
      const next = report.parse(
        await apiPost("/api/series-episodes/start", {
          savedCut: {
            id,
            aspect,
            name: title.trim(),
            scenes: scenes.map((s) => s.slug).filter((k) => !omit.includes(k)),
            ...(result
              ? { sourceRevision: result.revision, requestKey: key.current }
              : {}),
          },
        }),
      );
      if (next.id) {
        void cache.invalidateQueries({ queryKey: ["series-episodes"] });
        router.push("/series/" + next.id);
      } else setResult(next);
    } catch (e) {
      fail((e as Error).message);
      setResult(undefined);
    } finally {
      start(false);
    }
  }
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">Make a cut</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogTitle>Make a separate cut</DialogTitle>
        <DialogDescription>
          Keep the opening, conclusion and sourced scenes. The original and its
          renders stay unchanged. Episode media will be copied.
        </DialogDescription>
        <fieldset
          disabled={busy}
          className="grid gap-3 text-sm"
          onChange={() => {
            setResult(undefined);
            key.current = "";
            fail("");
          }}
        >
          <label>
            Cut name
            <Input
              value={title}
              maxLength={80}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label>
            Frame
            <NativeSelect
              value={aspect}
              onChange={(e) => setAspect(e.target.value)}
            >
              {SERIES_ASPECTS.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </NativeSelect>
          </label>
          {scenes.map((s, i) => (
            <label key={s.slug}>
              <input
                type="checkbox"
                disabled={
                  i === 0 || i === scenes.length - 1 || protectedScene(s)
                }
                checked={!omit.includes(s.slug)}
                onChange={(e) =>
                  setOmit(
                    e.target.checked
                      ? omit.filter((k) => k !== s.slug)
                      : [...omit, s.slug],
                  )
                }
              />{" "}
              {i + 1} · {s.lines?.[0]?.text || s.slug}
            </label>
          ))}
          {result && (
            <p>
              About {Math.ceil(result.duration)} seconds · {omit.length} scenes
              omitted. {result.warnings.join(" ")}
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          <Button disabled={!title.trim() || busy} onClick={submit}>
            {busy ? "Working…" : result ? "Save as new episode" : "Check cut"}
          </Button>
        </fieldset>
      </DialogContent>
    </Dialog>
  );
}
function protectedScene(s: { evidence?: unknown }) {
  return z.object({ kind: z.literal("evidence") }).safeParse(s.evidence)
    .success;
}
