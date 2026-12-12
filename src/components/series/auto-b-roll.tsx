"use client";

import * as React from "react";
import { Images, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { useAddSeriesMedia } from "@/hooks/series-episodes";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { NativeSelect } from "@/components/ui/native-select";
import { hasStarterRoll, undoStarterRoll } from "@/series/starter-roll";
import {
  applyRoll,
  matchRoll,
  moveRoll,
  rollTargets,
  type RollDraft,
  type RollMatch,
} from "@/series/b-roll";

export const mediaTypes =
  "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm";

function FilePreview({ file }: { file: File }) {
  const box = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const node = box.current?.querySelector("img, video");
    if (!node) return;
    const url = URL.createObjectURL(file);
    node.setAttribute("src", url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <div ref={box} className="bg-muted h-16 w-16 overflow-hidden rounded">
      {/\.(mp4|webm)$/i.test(file.name) ? (
        <video
          className="size-full object-cover"
          muted
          preload="metadata"
          playsInline
          aria-label={file.name}
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- object URLs exist only on the creator's computer
        <img className="size-full object-cover" loading="lazy" alt="" />
      )}
    </div>
  );
}

export function AutoBroll<T extends RollDraft>({
  draft,
  episodeId,
  onApply,
}: {
  draft: T;
  episodeId: string;
  onApply: (next: T) => void;
}) {
  const upload = useAddSeriesMedia(episodeId);
  return (
    <RollPicker draft={draft} onApply={onApply} upload={upload.mutateAsync} />
  );
}

export function RollPicker<T extends RollDraft>(
  props:
    | {
        draft: T;
        onApply: (next: T) => void;
        upload: (file: File) => Promise<{ src: string }>;
      }
    | { draft: T; onQueue: (files: Map<number, File>) => void },
) {
  const { draft } = props;
  const pending = "onQueue" in props;
  const [open, setOpen] = React.useState(false);
  const [progress, setProgress] = React.useState("");
  const [error, setError] = React.useState("");
  const [selection, setSelection] = React.useState<{
    draft: T;
    files: File[];
    byName: boolean;
    rows: RollMatch[];
  }>();
  const [undo, setUndo] = React.useState<{ before: T; after: T }>();
  const targets = React.useMemo(
    () => (open ? rollTargets(draft) : []),
    [open, draft],
  );
  const picker = React.useRef<HTMLInputElement>(null);
  const folder = React.useRef<HTMLInputElement>(null);
  // On retry, reuse files that were copied before an upload failed.
  const copies = React.useRef(new WeakMap<File, string>());
  const active = React.useRef<T | null>(draft);
  React.useLayoutEffect(() => {
    active.current = draft;
    return () => {
      active.current = null;
    };
  }, [draft]);
  const selected = selection?.rows.filter((r) => r.scene !== null).length ?? 0;
  const changed = selection && selection.draft !== draft;
  function propose(files: File[], byName: boolean) {
    setError("");
    setSelection({
      draft,
      files,
      byName,
      rows: matchRoll(
        targets,
        files.map((f) => f.name),
        byName,
      ),
    });
  }
  async function apply() {
    if (!selection || !selected || progress || changed) return;
    setError("");
    if (pending) {
      const files = new Map<number, File>();
      selection.rows.forEach((row, i) => {
        if (row.scene !== null) files.set(row.scene, selection.files[i]);
      });
      props.onQueue(files);
      setSelection(undefined);
      setOpen(false);
      return;
    }
    const placed = new Map<number, string>();
    let name = "";
    try {
      for (const [i, row] of selection.rows.entries()) {
        if (row.scene === null) continue;
        const file = selection.files[i];
        name = file.name;
        setProgress("Copying " + (placed.size + 1) + " of " + selected + "…");
        const src = copies.current.get(file) ?? (await props.upload(file)).src;
        copies.current.set(file, src);
        if (active.current !== draft)
          throw Error("The draft changed. Review matches again.");
        placed.set(row.scene, src);
      }
      const after = applyRoll(draft, placed);
      props.onApply(after);
      setUndo({ before: draft, after });
      setSelection(undefined);
      setOpen(false);
      toast.success("B-roll added to the draft", {
        description: "Preview the scenes, then save to keep the changes.",
      });
    } catch (e) {
      setError(
        name +
          " · " +
          (e as Error).message +
          " No scenes changed. Skip the file or retry.",
      );
    } finally {
      setProgress("");
    }
  }
  function choose(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length) return;
    const valid = files.filter(
      (f) =>
        /\.(png|jpe?g|webp|gif|mp4|webm)$/i.test(f.name) &&
        f.size &&
        f.size <= 200 * 1024 * 1024,
    );
    propose(valid, true);
    if (valid.length !== files.length)
      setError(
        "Skipped " +
          (files.length - valid.length) +
          " empty, unsupported or oversized files. Use JPG, PNG, WebP, GIF, MP4 or WebM up to 200 MB each.",
      );
  }
  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (progress) return;
          if (!next) {
            setError("");
            setSelection(undefined);
          }
          setOpen(next);
        }}
      >
        <DialogTrigger asChild>
          <Button variant="outline">
            <Images />
            Auto B-roll
          </Button>
        </DialogTrigger>
        <DialogContent className="grid-cols-1 sm:max-w-xl">
          <DialogTitle>Match B-roll to scenes</DialogTitle>
          <DialogDescription>
            Add muted clips or photos behind the existing visuals. Match
            filenames to scene numbers like s02 and spoken words, then fill in
            order.
          </DialogDescription>
          <p className="text-sm">
            {targets.length} of {draft.scenes.length} scenes available.{" "}
            {pending
              ? "Unmatched scenes use local graphics. Nothing is copied until Save and preview."
              : "Lessons, locked scenes and scenes with media stay untouched."}
          </p>
          <fieldset
            disabled={!!progress || !targets.length}
            className="grid min-w-0 grid-cols-1 gap-3 text-sm"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" onClick={() => picker.current?.click()}>
                Choose photos and clips
              </Button>
              <input
                ref={picker}
                type="file"
                multiple
                accept={mediaTypes}
                className="hidden"
                aria-label="B-roll files"
                onChange={choose}
              />
              <Button variant="outline" onClick={() => folder.current?.click()}>
                Choose folder
              </Button>
              <input
                type="file"
                multiple
                className="hidden"
                aria-label="B-roll folder"
                ref={(el) => {
                  folder.current = el;
                  if (el) el.webkitdirectory = true;
                }}
                onChange={choose}
              />
              {selection && selection.files.length > 0 && (
                <NativeSelect
                  aria-label="Match files by"
                  value={selection.byName ? "name" : "order"}
                  onChange={(e) =>
                    propose(selection.files, e.target.value === "name")
                  }
                >
                  <option value="name">Filename, then order</option>
                  <option value="order">File order only</option>
                </NativeSelect>
              )}
            </div>
            {selection &&
              selection.files.length > 0 &&
              (changed ? (
                <Button
                  onClick={() => propose(selection.files, selection.byName)}
                >
                  Draft changed · Review matches again
                </Button>
              ) : (
                <>
                  <ol className="grid max-h-[42dvh] grid-cols-1 gap-3 overflow-y-auto pr-1">
                    {selection.files.map((file, i) => {
                      const row = selection.rows[i];
                      return (
                        <li
                          key={i}
                          className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3"
                        >
                          <FilePreview file={file} />
                          <div className="grid min-w-0 grid-cols-1 gap-1">
                            <p className="truncate" title={file.name}>
                              {file.name}{" "}
                              <span className="text-muted-foreground text-xs">
                                · {row.reason}
                              </span>
                            </p>
                            <NativeSelect
                              aria-label={"Scene for " + file.name}
                              value={row.scene ?? ""}
                              onChange={(e) => {
                                const scene =
                                  e.target.value === ""
                                    ? null
                                    : Number(e.target.value);
                                setSelection({
                                  ...selection,
                                  rows: moveRoll(selection.rows, i, scene),
                                });
                              }}
                            >
                              <option value="">Skip this file</option>
                              {targets.map((t) => (
                                <option value={t.index} key={t.index}>
                                  {t.id} · {t.label}
                                </option>
                              ))}
                            </NativeSelect>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                  <p className="text-muted-foreground text-xs">
                    {selected} matched · {selection.files.length - selected}{" "}
                    skipped. Choosing an occupied scene swaps files. The episode
                    folder keeps a copy of each matched file, even after Undo.
                  </p>
                </>
              ))}
            {error && (
              <p role="alert" className="text-destructive break-words">
                {error}
              </p>
            )}
            <Button
              disabled={!selected || changed || !!progress}
              onClick={apply}
            >
              {progress || (pending ? "Confirm matches" : "Apply to draft")}
            </Button>
          </fieldset>
        </DialogContent>
      </Dialog>
      {!pending && undo?.after === draft && (
        <Button
          variant="outline"
          onClick={() => {
            props.onApply(undo.before);
            setUndo(undefined);
          }}
        >
          <Undo2 />
          Undo B-roll
        </Button>
      )}
      {!pending && hasStarterRoll(draft) && (
        <Button
          variant="outline"
          onClick={() => props.onApply(undoStarterRoll(draft))}
        >
          <Undo2 />
          Undo starter B-roll
        </Button>
      )}
    </>
  );
}
