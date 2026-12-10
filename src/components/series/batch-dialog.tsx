"use client";

import { SeasonPanel } from "./season-panel";
import * as React from "react";
import Link from "next/link";
import { Download, Sheet, Upload } from "lucide-react";
import { toast } from "sonner";

import {
  useSeriesBatch,
  type SeriesBatchResult,
  type SeriesQuality,
} from "@/hooks/series-episodes";
import type { SeriesAspect } from "@/series/aspect";
import { SERIES_FORMS, findSeriesForm, sheetTemplate } from "@/series/forms";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Batch from a sheet (M9.2): a CSV or TSV (a spreadsheet saved as CSV) with one
 * row per short and a form's fields as columns. Check the rows, then make one
 * episode per row and, if asked, queue their renders.
 */
export function BatchDialog() {
  const batch = useSeriesBatch();
  const [open, setOpen] = React.useState(false);
  const [formId, setFormId] = React.useState("quiz");
  const [sheet, setSheet] = React.useState("");
  const [aspect, setAspect] = React.useState<"" | SeriesAspect>("");
  const [render, setRender] = React.useState<"" | SeriesQuality>("");
  const [result, setResult] = React.useState<SeriesBatchResult | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const form = findSeriesForm(formId)!;
  const ready = result?.checked ? result.rows.filter((r) => r.ok).length : 0;

  const run = (check: boolean) =>
    batch.mutate(
      {
        form: formId,
        sheet,
        ...(aspect ? { aspect } : {}),
        ...(!check && render ? { render } : {}),
        check,
      },
      {
        onSuccess: (r) => {
          setResult(r);
          if (!check)
            toast.success(`${r.created} episode(s) made`, {
              description: r.queued
                ? `${r.queued} render(s) queued.`
                : "Open them to preview and render.",
            });
        },
        onError: (e) =>
          toast.error("Could not read the sheet", {
            description: (e as Error).message,
          }),
      },
    );

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setResult(null);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">
          <Sheet />
          From a sheet
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Many shorts from a sheet</DialogTitle>
          <DialogDescription>
            One row per short, the form&apos;s fields as columns: a spreadsheet
            saved as CSV, or pasted from it (tab separated). Each row is built
            on this computer, no AI, in the format&apos;s look and voice.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-end gap-2">
          <div className="grid gap-1">
            <Label htmlFor="batch-form" className="text-xs">
              Form
            </Label>
            <NativeSelect
              id="batch-form"
              value={formId}
              onChange={(e) => {
                setFormId(e.target.value);
                setResult(null);
              }}
              className="h-8 text-xs"
            >
              {SERIES_FORMS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="grid gap-1">
            <Label htmlFor="batch-aspect" className="text-xs">
              Frame
            </Label>
            <NativeSelect
              id="batch-aspect"
              value={aspect}
              onChange={(e) => setAspect(e.target.value as SeriesAspect | "")}
              className="h-8 text-xs"
            >
              <option value="">The example&apos;s</option>
              <option value="9:16">9:16</option>
              <option value="16:9">16:9</option>
              <option value="1:1">1:1</option>
            </NativeSelect>
          </div>
          <div className="grid gap-1">
            <Label htmlFor="batch-render" className="text-xs">
              Then render
            </Label>
            <NativeSelect
              id="batch-render"
              value={render}
              onChange={(e) => setRender(e.target.value as SeriesQuality | "")}
              className="h-8 text-xs"
            >
              <option value="">No, I will render them</option>
              <option value="check">Check (fast 360p)</option>
              <option value="preview">Preview (720p)</option>
              <option value="draft">Draft</option>
              <option value="standard">Standard</option>
            </NativeSelect>
          </div>
          <div className="ml-auto flex gap-1">
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                download(`${form.id}-template.csv`, sheetTemplate(form))
              }
            >
              <Download className="size-3.5" />
              Template
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="size-3.5" />
              Open CSV
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) {
                  setSheet(await file.text());
                  setResult(null);
                }
              }}
            />
          </div>
        </div>
        <p className="text-muted-foreground text-xs">{form.description}</p>
        <Textarea
          aria-label="Sheet"
          value={sheet}
          onChange={(e) => {
            setSheet(e.target.value);
            setResult(null);
          }}
          placeholder={sheetTemplate(form)}
          className="h-40 font-mono text-xs"
          spellCheck={false}
        />
        {result && (
          <div className="grid gap-1 text-xs" aria-label="Rows">
            {result.unknownColumns.length > 0 && (
              <p className="text-amber-600 dark:text-amber-400">
                Not used by this form: {result.unknownColumns.join(", ")}
              </p>
            )}
            <ul className="divide-y rounded-md border">
              {result.rows.map((r) => (
                <li key={r.row} className="flex flex-wrap gap-2 px-2 py-1">
                  <span className="text-muted-foreground w-10">#{r.row}</span>
                  <span className="min-w-40 flex-1 font-medium">
                    {r.title || "(no title)"}
                  </span>
                  {r.ok ? (
                    r.id ? (
                      <Link className="underline" href={`/series/${r.id}`}>
                        Open
                        {r.jobId ? " (rendering)" : ""}
                      </Link>
                    ) : (
                      <span className="text-emerald-600 dark:text-emerald-400">
                        Ready
                      </span>
                    )
                  ) : (
                    <span className="text-destructive">
                      {r.issues
                        .slice(0, 3)
                        .map((i) => `${i.column}: ${i.message}`)
                        .join("; ")}
                    </span>
                  )}
                  {r.renderError && (
                    <span className="text-destructive w-full">
                      Render not queued: {r.renderError}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => run(true)}
            disabled={batch.isPending || !sheet.trim()}
          >
            Check the rows
          </Button>
          <Button
            onClick={() => run(false)}
            disabled={batch.isPending || !result?.checked || !ready}
          >
            {batch.isPending
              ? "Working…"
              : `Make ${ready} episode${ready === 1 ? "" : "s"}${render ? " and render" : ""}`}
          </Button>
          <span className="text-muted-foreground text-xs">
            Rows with problems are skipped.
          </span>
        </div>
        <SeasonPanel />
      </DialogContent>
    </Dialog>
  );
}
