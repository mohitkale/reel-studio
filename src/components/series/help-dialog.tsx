"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Copy } from "lucide-react";
import { toast } from "sonner";

import { apiGet } from "@/lib/api-client";
import type { SeriesHelpView } from "@/library/series-help";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

function Preview({ entry }: { entry: SeriesHelpView }) {
  const p = entry.preview;
  if (!p)
    return (
      <div className="bg-muted text-muted-foreground flex h-[120px] w-[120px] items-center justify-center rounded text-[10px]">
        No frame yet
      </div>
    );
  if ("thumbUrl" in p)
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={p.thumbUrl}
        alt={`${entry.name} example`}
        className="h-[120px] w-auto rounded object-contain"
      />
    );
  // a tile of the demo's frames sheet, scaled to 120 px high
  const k = 120 / p.h;
  return (
    <div
      role="img"
      aria-label={`${entry.name} in ${entry.from?.example} ${entry.from?.scene}`}
      className="shrink-0 rounded bg-black"
      style={{
        width: Math.round(p.w * k),
        height: 120,
        backgroundImage: `url(${p.sheetUrl})`,
        backgroundSize: `${p.sheetW * k}px ${p.sheetH * k}px`,
        backgroundPosition: `-${p.x * k}px -${p.y * k}px`,
      }}
    />
  );
}

function EntryCard({ entry }: { entry: SeriesHelpView }) {
  return (
    <div
      className="grid gap-3 rounded-lg border p-3 sm:grid-cols-[auto_1fr]"
      data-help={`${entry.kind}:${entry.name}`}
    >
      <Preview entry={entry} />
      <div className="grid min-w-0 content-start gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-semibold">{entry.name}</span>
          {entry.from && (
            <span className="text-muted-foreground text-xs">
              from {entry.from.example} · {entry.from.scene}
            </span>
          )}
          {entry.snippet && (
            <Button
              size="sm"
              variant="ghost"
              className="ml-auto h-7"
              onClick={() => {
                void navigator.clipboard.writeText(entry.snippet!);
                toast.success(`Copied the ${entry.name} JSON`);
              }}
            >
              <Copy className="size-3.5" />
              Copy JSON
            </Button>
          )}
        </div>
        {entry.fields.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {entry.fields.map((f) => (
              <Badge
                key={f}
                variant="outline"
                className="font-mono text-[10px]"
              >
                {f}
              </Badge>
            ))}
          </div>
        )}
        {entry.snippet && (
          <pre className="bg-muted max-h-48 overflow-auto rounded p-2 text-[11px] leading-snug">
            {entry.snippet}
          </pre>
        )}
      </div>
    </div>
  );
}

/**
 * Inline help (M9.6): every compose element, scene recipe and format, with its
 * fields, a frame of an example scene and its JSON to copy into a scene.
 */
export function HelpDialog() {
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const help = useQuery({
    queryKey: ["series-help"],
    enabled: open,
    staleTime: Infinity,
    queryFn: () =>
      apiGet<{ entries: SeriesHelpView[] }>("/api/series-help").then(
        (r) => r.entries,
      ),
  });
  const query = q.trim().toLowerCase();
  const shown = (kind: SeriesHelpView["kind"]) =>
    (help.data ?? []).filter(
      (e) =>
        e.kind === kind &&
        (!query ||
          e.name.includes(query) ||
          e.fields.some((f) => f.toLowerCase().includes(query))),
    );
  const tabs = [
    { kind: "element" as const, label: "Elements" },
    { kind: "recipe" as const, label: "Recipes" },
    { kind: "format" as const, label: "Formats" },
  ];
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <BookOpen />
          Help
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Elements, recipes and formats</DialogTitle>
          <DialogDescription>
            Each with its fields, a frame from an example and its JSON: copy it
            into a scene&apos;s compose elements (or, for a format, the scenes).
          </DialogDescription>
        </DialogHeader>
        <Input
          aria-label="Search help"
          placeholder="Search by name or field (chart, icon, versus…)"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {help.isLoading && (
          <p className="text-muted-foreground text-sm">Loading…</p>
        )}
        <Tabs defaultValue="element">
          <TabsList>
            {tabs.map((t) => (
              <TabsTrigger key={t.kind} value={t.kind}>
                {t.label} ({shown(t.kind).length})
              </TabsTrigger>
            ))}
          </TabsList>
          {tabs.map((t) => (
            <TabsContent
              key={t.kind}
              value={t.kind}
              className="mt-3 grid gap-2"
            >
              {shown(t.kind).map((e) => (
                <EntryCard key={`${e.kind}:${e.name}`} entry={e} />
              ))}
            </TabsContent>
          ))}
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
