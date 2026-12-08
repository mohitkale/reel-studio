"use client";

import * as React from "react";
import { Copy, Loader2, PencilRuler } from "lucide-react";
import { toast } from "sonner";

import { useSeriesRevise } from "@/hooks/series-episodes";
import type { SeriesReviseResult } from "@/library/series-revise";
import { readSeriesPatch } from "@/series/revise-patch";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type Checked = Extract<SeriesReviseResult, { mode: "checked" | "revised" }>;

const sceneIds = (draft: unknown): string[] =>
  draft &&
  typeof draft === "object" &&
  Array.isArray((draft as { scenes?: unknown }).scenes)
    ? (draft as { scenes: Array<{ id?: unknown }> }).scenes.map((s) =>
        String(s?.id),
      )
    : [];

function Summary({ r }: { r: Checked }) {
  const kept = [...r.changes.unchanged, ...r.changes.visual];
  const voiced = [...r.changes.revoiced, ...r.changes.added];
  return (
    <ul className="text-sm" aria-label="What the revision changes">
      <li>
        <span className="font-medium">Keep their voice and preview:</span>{" "}
        {kept.length ? kept.join(", ") : "none"}
        {r.changes.visual.length
          ? ` (${r.changes.visual.join(", ")} changed on screen only)`
          : ""}
      </li>
      <li>
        <span className="font-medium">Voiced again:</span>{" "}
        {voiced.length ? voiced.join(", ") : "none"}
      </li>
      {r.changes.removed.length > 0 && (
        <li>
          <span className="font-medium">Removed:</span>{" "}
          {r.changes.removed.join(", ")}
        </li>
      )}
      {r.changes.episode.length > 0 && (
        <li>
          <span className="font-medium">Episode settings changed:</span>{" "}
          {r.changes.episode.join(", ")}
        </li>
      )}
      {r.warnings.length > 0 && (
        <li className="text-muted-foreground">
          {r.warnings.length} warning(s), as in the check.
        </li>
      )}
    </ul>
  );
}

/**
 * Revise in place (M10.3): pick the scenes, say what to change, copy the prompt
 * to any chat assistant, paste its JSON Patch back, check it and apply it.
 * Scenes the patch leaves heard the same keep their voice and preview.
 */
export function ReviseDialog({
  episodeId,
  draft,
  onRevised,
}: {
  episodeId: string;
  /** The editor's draft: the revision applies to it, then saves. */
  draft: unknown;
  onRevised: (json: unknown) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [scope, setScope] = React.useState<string[]>([]);
  const [instructions, setInstructions] = React.useState("");
  const [reply, setReply] = React.useState("");
  const [checked, setChecked] = React.useState<Checked | null>(null);
  const [issues, setIssues] = React.useState<
    Array<{ path: string; message: string }>
  >([]);
  const revise = useSeriesRevise(episodeId);
  const ids = sceneIds(draft);
  const patch = readSeriesPatch(reply);
  const scenes = scope.length ? { scenes: scope } : {};
  const fail = (title: string) => (err: Error) =>
    toast.error(title, { description: err.message });

  const run = (checkOnly: boolean) =>
    revise.mutate(
      { episode: draft, patch: patch!, ...scenes, checkOnly },
      {
        onSuccess: (r) => {
          if (r.mode === "invalid") {
            setChecked(null);
            setIssues(r.issues);
            return;
          }
          if (r.mode === "prompt") return;
          setIssues([]);
          setChecked(r);
          if (r.mode === "revised") {
            onRevised(r.json);
            toast.success("Revised and saved", {
              description: `${r.changes.revoiced.length + r.changes.added.length} scene(s) voiced again; the rest keep their voice and preview.`,
            });
            setOpen(false);
            setReply("");
            setChecked(null);
          }
        },
        onError: fail(
          checkOnly ? "Could not check the patch" : "Could not revise",
        ),
      },
    );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <PencilRuler />
          Revise
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Revise scenes</DialogTitle>
          <DialogDescription>
            Say what to change, copy the prompt to any chat assistant and paste
            its reply (a JSON Patch) back. Scenes it leaves sounding the same
            keep their voice and preview.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label>Scenes (none picked: the whole episode)</Label>
            <div className="flex flex-wrap gap-1.5" role="group">
              {ids.map((id) => (
                <Button
                  key={id}
                  size="sm"
                  variant={scope.includes(id) ? "default" : "outline"}
                  aria-pressed={scope.includes(id)}
                  onClick={() =>
                    setScope((s) =>
                      s.includes(id) ? s.filter((x) => x !== id) : [...s, id],
                    )
                  }
                >
                  {id}
                </Button>
              ))}
            </div>
          </div>
          <div className="grid gap-1.5">
            <div className="flex items-center gap-2">
              <Label htmlFor="revise-instructions">What to change</Label>
              <Button
                size="sm"
                variant="ghost"
                className="ml-auto"
                disabled={!instructions.trim() || revise.isPending}
                onClick={() =>
                  revise.mutate(
                    { episode: draft, instructions, ...scenes },
                    {
                      onSuccess: (r) => {
                        if (r.mode !== "prompt") return;
                        void navigator.clipboard.writeText(r.prompt);
                        toast.success("Prompt copied", {
                          description:
                            "Paste it into any chat assistant, then paste its reply below.",
                        });
                      },
                      onError: fail("Could not write the prompt"),
                    },
                  )
                }
              >
                <Copy className="size-3.5" />
                Copy prompt
              </Button>
            </div>
            <Textarea
              id="revise-instructions"
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Make the cheetah line punchier and give its card a bigger title"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="revise-reply">The reply (a JSON Patch)</Label>
            <Textarea
              id="revise-reply"
              rows={8}
              className="font-mono text-xs"
              value={reply}
              onChange={(e) => {
                setReply(e.target.value);
                setChecked(null);
                setIssues([]);
              }}
              placeholder='[{ "op": "replace", "path": "/scenes/@s02/lines/0/text", "value": "…" }]'
            />
            <p className="text-muted-foreground text-xs">
              {reply.trim()
                ? patch
                  ? `${patch.length} operation(s) read from the reply.`
                  : "No JSON Patch found in the reply yet."
                : "Paths like /scenes/@<scene id>/lines/0/text name a scene by its id."}
            </p>
          </div>
          {issues.length > 0 && (
            <ul className="text-destructive text-sm" role="alert">
              {issues.slice(0, 6).map((i) => (
                <li key={i.path + i.message}>
                  {i.path}: {i.message}
                </li>
              ))}
              <li>Nothing was saved.</li>
            </ul>
          )}
          {checked && <Summary r={checked} />}
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              disabled={!patch || revise.isPending}
              onClick={() => run(true)}
            >
              Check
            </Button>
            <Button
              disabled={!patch || revise.isPending}
              onClick={() => run(false)}
            >
              {revise.isPending && <Loader2 className="animate-spin" />}
              Apply and save
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
