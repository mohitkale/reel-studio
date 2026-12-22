"use client";

import * as React from "react";
import {
  CheckCircle2,
  ClipboardCopy,
  Circle,
  Loader2,
  ScanEye,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";

import {
  fetchSeriesScenePrompt,
  useApplySeriesPlan,
  useSeriesPlan,
  type SeriesPlanResult,
} from "@/hooks/series-episodes";
import { continuityNote } from "@/series/outline-source";
import { LayoutPanel } from "@/components/series/layout-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`, {
      description: "Paste it into your chat assistant and send.",
    });
  } catch {
    toast.error("Could not copy to the clipboard");
  }
}

/** A reply box: paste the assistant's answer, apply it, see what to fix. */
function ReplyBox({
  plain = false,
  label,
  disabled,
  onApply,
}: {
  plain?: boolean;
  label: string;
  disabled?: string;
  onApply: (reply: string) => Promise<SeriesPlanResult>;
}) {
  const [reply, setReply] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [result, setResult] = React.useState<SeriesPlanResult | null>(null);
  async function apply() {
    setBusy(true);
    try {
      const r = await onApply(reply);
      setResult(r);
      if (r.ok) {
        setReply("");
        toast.success(
          r.warnings.length
            ? `Applied, with ${r.warnings.length} warning(s)`
            : "Applied",
        );
      }
    } catch (e) {
      toast.error("Could not apply the reply", {
        description: (e as Error).message,
      });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid gap-2">
      <Textarea
        value={reply}
        onChange={(e) => setReply(e.target.value)}
        placeholder={plain ? "Write or paste the narration for each scene" : "Paste the assistant's whole reply here"}
        className={plain ? "h-40" : "h-28 font-mono text-xs"}
        spellCheck={false}
        aria-label={label}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          onClick={() => void apply()}
          disabled={busy || !reply.trim() || Boolean(disabled)}
        >
          {busy ? <Loader2 className="animate-spin" /> : <Wand2 />}
          {plain ? "Use this script" : "Apply"}
        </Button>
        {disabled && (
          <span className="text-muted-foreground text-xs">{disabled}</span>
        )}
        {!plain && result?.fix && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => void copy(result.fix!, "Fix request")}
          >
            <ClipboardCopy />
            Copy fix request
          </Button>
        )}
      </div>
      {result && !result.ok && (
        <ul className="text-destructive list-disc space-y-0.5 pl-5 text-xs">
          {result.issues.slice(0, 10).map((i, n) => (
            <li key={n}>
              <span className="font-mono">{i.path || "reply"}</span>:{" "}
              {i.message}
            </li>
          ))}
        </ul>
      )}
      {result?.ok && result.warnings.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-5 text-xs text-amber-600 dark:text-amber-400">
          {result.warnings.slice(0, 8).map((i, n) => (
            <li key={n}>
              <span className="font-mono">{i.path}</span>: {i.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Writing an episode from its outline, in two steps, with any chat assistant:
 * copy a prompt, paste the reply. The script voices every scene as a title card
 * (a rough cut that already renders); then each scene gets its visuals.
 */
export function PlanTab({
  episodeId,
  dirty,
  onApplied,
}: {
  episodeId: string;
  dirty: boolean;
  /** The saved episode JSON after a reply was applied. */
  onApplied: (json: unknown) => void;
}) {
  const { data, isLoading, error } = useSeriesPlan(episodeId, true);
  const apply = useApplySeriesPlan(episodeId);
  const [open, setOpen] = React.useState<string | null>(null);
  // the scene under review (M8.5): opened after its visuals are applied
  const [reviewing, setReviewing] = React.useState<string | null>(null);
  if (isLoading)
    return <p className="text-muted-foreground text-sm">Loading the plan…</p>;
  if (error || !data)
    return (
      <p className="text-destructive text-sm">
        {(error as Error)?.message ?? "No plan"}
      </p>
    );
  const { plan, scriptPrompt } = data;
  const blocked = dirty ? "Save your edits first." : apply.isPending ? "Saving…" : undefined;
  const run = async (reply: string, sceneId?: string) => {
    const r = await apply.mutateAsync({ reply, sceneId });
    if (r.ok && r.episode) onApplied(r.episode.json);
    return r;
  };
  const written = plan.scenes.length - plan.remaining;
  const reviewCount = plan.scenes.filter((scene) => scene.review).length;
  const nextDraft = plan.scenes.find((s) => s.status === "draft");
  return (
    <div className="grid gap-4">
      <Card>
        <CardContent className="grid gap-3 p-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={plan.step === "script" ? "default" : "secondary"}>
              1
            </Badge>
            <span className="font-medium">The script</span>
            {plan.seconds && <Badge variant="outline">Target · {plan.seconds} seconds</Badge>}
            {plan.step !== "script" && (
              <span className="text-muted-foreground flex items-center gap-1 text-xs">
                <CheckCircle2 className="size-3.5 text-emerald-500" />
                {plan.scenes.length} scenes scripted
              </span>
            )}
          </div>
          {plan.continuity && continuityNote(plan.continuity) && (
            <details>
              <summary className="cursor-pointer">Previous episode notes</summary>
              <p className="whitespace-pre-wrap break-words">{continuityNote(plan.continuity)}</p>
            </details>
          )}
          {(plan.step === "script" || open === "script") && (
            <div className="grid gap-2">
              <strong>Write or paste your script</strong>
              {plan.storyFormat === "story" ? (
                <p>Write one post or separate up to 30 scenes with blank lines.
                  Every line is read aloud. Start a scene with <strong>Update:</strong> or <strong>Comment:</strong> for a new card.
                  For a silent byline, put <strong>Credit: Your name</strong> on the very first line.</p>
              ) : plan.storyFormat === "chat" ? (
                <p>Write one message per line. Start with a name, like <strong>{plan.speakers?.[0] ?? "Mia"}: Are you home?</strong>
                  {" "}Use a blank line for a new conversation. Each scene fits up to eight messages.
                  {plan.speakers?.length ? " Cast · " + plan.speakers.join(", ") : ""}</p>
              ) : <p>Separate 2 to 30 scenes with blank lines. {plan.speakers?.length
                ? "Start each line with a speaker’s name and a colon. Cast · " + plan.speakers.join(", ")
                : "Use one paragraph per scene. For a custom headline, put it on its own first line."}
                {" "}Then choose Finish remaining visuals locally. No assistant needed.</p>}
              {plan.storyFormat && <p>Choose Use this script, then Finish remaining visuals locally. You can edit the lines in Scenes.</p>}
              {plan.step !== "script" && <p>Replacing the script replaces all scene edits.</p>}
              <ReplyBox plain label="Plain script" disabled={blocked} onApply={async (plainScript) => {
                const r = await apply.mutateAsync({ plainScript });
                if (r.ok && r.episode) { onApplied(r.episode.json); setOpen(null); }
                return r;
              }} />
            </div>
          )}
          <strong>Use a chat assistant</strong>
          <p className="text-muted-foreground">
            The prompt includes your outline and any continuity notes. The reply provides
            each scene&apos;s narration, title and visual brief.
            {plan.step === "script"
              ? plan.storyFormat
                ? " Applying it builds editable story scenes."
                : " Once applied, the episode renders as a rough cut: voice, music, captions and a title card per scene."
              : " Applying a new script replaces every scene, including written visuals."}
          </p>
          <div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void copy(scriptPrompt, "Script prompt")}
            >
              <ClipboardCopy />
              Copy script prompt
            </Button>
          </div>
          {(plan.step === "script" || open === "script") && (
            <ReplyBox
              label="Script reply"
              disabled={blocked}
              onApply={(reply) => run(reply)}
            />
          )}
          {plan.step !== "script" && open !== "script" && (
            <button
              type="button"
              className="text-muted-foreground w-fit text-xs underline"
              onClick={() => setOpen("script")}
            >
              Paste a new script instead
            </button>
          )}
        </CardContent>
      </Card>

      {plan.step !== "script" && (
        <Card>
          <CardContent className="grid gap-3 p-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={plan.step === "visuals" ? "default" : "secondary"}
              >
                2
              </Badge>
              <span className="font-medium">Each scene&apos;s visuals</span>
              <span className="text-muted-foreground text-xs">
                {written} of {plan.scenes.length} saved{reviewCount > 0 && ` · ${reviewCount} suggested for review`}
              </span>
            </div>
            {plan.remaining > 0 && (
              <div className="grid justify-items-start gap-2">
                <Button disabled={!!blocked} onClick={() => apply.mutate({ finishVisuals: true }, {
                  onSuccess: (result) => {
                    if (!result.ok || !result.episode) {
                      toast.error(result.issues[0]?.message ?? "Review the scene details first.");
                      return;
                    }
                    onApplied(result.episode.json);
                    toast.success("Visuals saved. Preview the episode or revise an individual scene.");
                  },
                  onError: (error) => toast.error(error.message),
                })}>
                  <Wand2 /> Finish remaining visuals locally ({plan.remaining})
                </Button>
                <p className="text-muted-foreground">
                  {blocked ?? "Use local layouts for the draft scenes. Keep completed scenes, narration and timing. No writer needed."}
                </p>
              </div>
            )}
            <p className="text-muted-foreground">
              Each prompt holds the scene&apos;s exact lines, its brief, every
              element and two finished scenes like it.
              {!plan.storyFormat && " Scenes not written yet render as their title card."}
            </p>
            <ul className="divide-y rounded-lg border">
              {plan.scenes.map((s) => (
                <li key={s.id} className="grid gap-2 p-3">
                  <p className="text-muted-foreground text-xs">{s.brief}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    {s.status === "written" && !s.review ? (
                      <CheckCircle2 className="size-4 text-emerald-500" />
                    ) : (
                      <Circle className="text-muted-foreground size-4" />
                    )}
                    <span className="font-mono text-xs">{s.id}</span>
                    <span className="font-medium">{s.title}</span>
                    {s.layout && <Badge variant="secondary">{s.layout}{s.review && " · Check against brief"}</Badge>}
                    <span className="text-muted-foreground text-xs">
                      {s.slug}
                    </span>
                    <div className="ml-auto flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          try {
                            await copy(
                              await fetchSeriesScenePrompt(episodeId, s.id),
                              `${s.id} prompt`,
                            );
                            setOpen(s.id);
                          } catch (e) {
                            toast.error("Could not build the prompt", {
                              description: (e as Error).message,
                            });
                          }
                        }}
                      >
                        <ClipboardCopy />
                        Copy prompt
                      </Button>
                      {s.status === "written" && reviewing !== s.id && (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={dirty}
                          onClick={() => setReviewing(s.id)}
                        >
                          <ScanEye />
                          Review
                        </Button>
                      )}
                      {open !== s.id && (
                        <Button
                          size="sm"
                          variant={nextDraft?.id === s.id ? "default" : "ghost"}
                          onClick={() => setOpen(s.id)}
                        >
                          {s.status === "written" ? "Replace" : "Paste reply"}
                        </Button>
                      )}
                    </div>
                  </div>
                  <p className="text-muted-foreground text-xs">{s.brief}</p>
                  {open === s.id && (
                    <ReplyBox
                      label={`${s.id} reply`}
                      disabled={blocked}
                      onApply={async (reply) => {
                        const r = await run(reply, s.id);
                        if (r.ok && !r.warnings.length) setOpen(null);
                        if (r.ok) setReviewing(s.id);
                        return r;
                      }}
                    />
                  )}
                  {reviewing === s.id && (
                    <LayoutPanel
                      key={s.id}
                      episodeId={episodeId}
                      scenes={[s.id]}
                      review
                      autoRun
                      saveOnUse
                      onUse={onApplied}
                      onClose={() => setReviewing(null)}
                    />
                  )}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
