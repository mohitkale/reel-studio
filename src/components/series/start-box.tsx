"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Sparkles, Wand2 } from "lucide-react";
import { toast } from "sonner";

import { useStartSeriesEpisode } from "@/hooks/series-episodes";
import type { SeriesAspect } from "@/series/aspect";
import { SERIES_FORMATS, findSeriesFormat } from "@/series/catalog";
import { SERIES_FORMS, seriesFormsFor, type SeriesForm } from "@/series/forms";
import { shortFormTopic, suggestSeriesFormat } from "@/series/start";
import { CreatorDialog } from "./creator-reels";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";

/** The group a numbered column belongs to (q2_options → 2), or 0. */
const groupOf = (key: string) => {
  const m = /^(?:q|item|why|icon)(\d+)/.exec(key);
  return m ? Number(m[1]) : 0;
};

interface FormDraft {
  values: Record<string, string>;
  shown: number;
}

/** Drafts are per form because the countdown and fact share a catalog format. */
function useFormDraft(form?: SeriesForm) {
  const [drafts, setDrafts] = React.useState<
    Partial<Record<SeriesForm["id"], FormDraft>>
  >({});
  const draft: FormDraft = (form && drafts[form.id]) ?? {
    values: {},
    shown: form?.id === "countdown" ? 3 : 1,
  };
  const update = (next: FormDraft) => {
    if (form) setDrafts((prev) => ({ ...prev, [form.id]: next }));
  };
  return { draft, update };
}

function choiceList(
  key: string,
  type: string,
  options: string,
): [string, string][] | undefined {
  if (key.endsWith("_type")) {
    return [
      ["choice", "Multiple choice"],
      ["tf", "True or false"],
      ["emoji", "Guess the emoji"],
      ["wyr", "Would you rather"],
    ];
  }
  if (key === "theme") {
    return [
      ["imessage", "iMessage"],
      ["whatsapp", "WhatsApp"],
      ["discord", "Discord"],
    ];
  }
  if (!key.endsWith("_answer")) return;
  const answers =
    type === "tf"
      ? ["True", "False"]
      : options
          .split("|")
          .map((s) => s.trim())
          .filter(Boolean);
  return [
    ["", answers.length ? "Choose an answer" : "Enter options first"],
    ...Array.from(new Set(answers), (value): [string, string] => [
      value,
      value,
    ]),
  ];
}

function FormFields({
  form,
  draft,
  update,
}: {
  form: SeriesForm;
  draft: FormDraft;
  update: (next: FormDraft) => void;
}) {
  const prefix = React.useId();
  const { values, shown } = draft;
  const groups = Math.max(...form.columns.map((c) => groupOf(c.key)));
  const columns: SeriesForm["columns"] =
    form.id === "fact"
      ? [{ key: "title", label: "Title" }, ...form.columns]
      : form.columns;
  const sample = () => {
    const examples: Record<string, string> = {};
    for (const { key, example } of form.columns) {
      if (example)
        examples[key] =
          key === "messages" ? example.replace(/ \/ /g, "\n") : example;
    }
    update({ shown, values: examples });
  };
  return (
    <div className="grid min-w-0 gap-3 sm:grid-cols-2">
      <div className="flex items-center gap-3 sm:col-span-2">
        <p className="text-muted-foreground flex-1 text-xs">
          {form.description}
        </p>
        {!Object.values(values).some((value) => value.trim()) && (
          <Button type="button" size="sm" variant="secondary" onClick={sample}>
            Use sample
          </Button>
        )}
      </div>
      {columns
        .filter((c) => groupOf(c.key) <= shown)
        .map((c) => {
          const id = `${prefix}-${form.id}-${c.key}`;
          const long = c.key === "messages";
          const onChange = (value: string) =>
            update({ shown, values: { ...values, [c.key]: value } });
          const question = `q${groupOf(c.key)}`;
          const type = values[`${question}_type`] || "choice";
          if (
            (c.key.endsWith("_emoji") && type !== "emoji") ||
            (c.key.endsWith("_options") && type === "tf") ||
            (c.key.endsWith("_answer") && type === "wyr")
          )
            return null;
          const required =
            c.required ||
            ((question === "q1" || !!values[question]?.trim()) &&
              /_(answer|options|emoji)$/.test(c.key));
          const choices = choiceList(
            c.key,
            type,
            values[`${question}_options`] ?? "",
          );
          return (
            <div
              key={c.key}
              className={`grid min-w-0 content-start gap-1 ${long ? "sm:col-span-2" : ""}`}
            >
              <Label htmlFor={id} className="text-xs">
                {c.label}
                {required || choices ? "" : " (optional)"}
              </Label>
              {choices ? (
                <NativeSelect
                  id={id}
                  required={required}
                  value={values[c.key] ?? choices[0][0]}
                  onChange={(e) => onChange(e.target.value)}
                  className="h-8 text-xs"
                >
                  {choices.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </NativeSelect>
              ) : long ? (
                <Textarea
                  id={id}
                  required={required}
                  value={values[c.key] ?? ""}
                  placeholder={c.example?.replace(/ \/ /g, "\n")}
                  className="h-28 text-xs"
                  onChange={(e) => onChange(e.target.value)}
                />
              ) : (
                <Input
                  id={id}
                  required={required}
                  maxLength={c.key === "title" ? 120 : undefined}
                  value={values[c.key] ?? ""}
                  placeholder={c.example}
                  className="h-8 text-xs"
                  onChange={(e) => onChange(e.target.value)}
                />
              )}
              {!choices && c.help && (
                <p className="text-muted-foreground text-[10px]">{c.help}</p>
              )}
            </div>
          );
        })}
      {groups > 0 && shown < groups && (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="w-fit"
          onClick={() => update({ values, shown: shown + 1 })}
        >
          <Plus className="size-3.5" />
          {form.id === "quiz" ? "Another question" : "Another place"}
        </Button>
      )}
    </div>
  );
}

/** A direct route to the local forms, including both forms under Top-N. */
export function QuickForms() {
  const router = useRouter();
  const start = useStartSeriesEpisode();
  const [form, setForm] = React.useState(SERIES_FORMS[0]!);
  const [aspect, setAspect] = React.useState<SeriesAspect>("9:16");
  const fields = useFormDraft(form);
  const [error, setError] = React.useState("");
  const busy = start.isPending || start.isSuccess;
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    const { values } = fields.draft;
    start.mutate(
      {
        format: form.format,
        form: form.id,
        fields: values,
        aspect,
        ...(values.title?.trim() ? { title: values.title.trim() } : {}),
      },
      {
        onSuccess: (r) => router.push(`/series/${r.episode.id}?preview=1`),
        onError: (e) => setError(e.message),
      },
    );
  };
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">Quiz, countdown, fact or chat</Button>
      </DialogTrigger>
      <DialogContent className="grid-cols-1 sm:max-w-xl">
        <DialogTitle>Make a short</DialogTitle>
        <DialogDescription>
          Start with a sample or write your own. Save an editable episode and
          preview it locally.
        </DialogDescription>
        <form onSubmit={save} className="min-w-0">
          <fieldset
            disabled={busy}
            className="grid min-w-0 grid-cols-1 gap-4 text-sm"
          >
            <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
              <label>
                Format
                <NativeSelect
                  value={form.id}
                  onChange={(e) => {
                    setError("");
                    setForm(SERIES_FORMS.find((f) => f.id === e.target.value)!);
                  }}
                >
                  {SERIES_FORMS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.id === "fact" ? "Fun fact" : f.name}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <label>
                Frame
                <NativeSelect
                  value={aspect}
                  onChange={(e) => setAspect(e.target.value as SeriesAspect)}
                >
                  {findSeriesFormat(form.format)?.aspects.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </NativeSelect>
              </label>
            </div>
            <FormFields form={form} {...fields} />
            {error && (
              <p role="alert" className="text-destructive">
                {error}
              </p>
            )}
            <Button type="submit">
              {busy ? "Building…" : "Save and preview"}
            </Button>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * "What do you want to make?" (M9.1): a topic, and optionally a format, length
 * and aspect. A text-led format can be filled in as a form and is built at
 * once (no AI); otherwise the episode is planned for a chat assistant.
 */
export function StartBox({
  suggestion,
}: {
  suggestion?: (format: string, topic: string) => React.ReactNode;
} = {}) {
  const router = useRouter();
  const start = useStartSeriesEpisode();
  const [topic, setTopic] = React.useState("");
  const [format, setFormat] = React.useState("");
  const [minutes, setMinutes] = React.useState("");
  const [aspect, setAspect] = React.useState<"" | SeriesAspect>("");
  const [title, setTitle] = React.useState("");
  // queue a render once it is built (M10.2)
  const [render, setRender] = React.useState<
    "" | "check" | "preview" | "draft"
  >("");
  const [formId, setFormId] = React.useState("");
  const starter = !format ? shortFormTopic(topic) : undefined;
  const suggested = topic.trim() ? suggestSeriesFormat(topic) : "";
  const chosen = findSeriesFormat(format || suggested);
  const forms = chosen ? seriesFormsFor(chosen.id) : [];
  const effectiveAspect =
    chosen && aspect && !chosen.aspects.includes(aspect) ? "" : aspect;
  const form = forms.find((f) => f.id === formId);
  const fields = useFormDraft(form);
  const episodeTitle = (form ? fields.draft.values.title : title)?.trim();

  const submit = () =>
    start.mutate(
      {
        ...(topic.trim() ? { topic: topic.trim() } : {}),
        ...(chosen ? { format: chosen.id } : {}),
        ...(form ? { form: form.id, fields: fields.draft.values } : {}),
        ...(Number(minutes) > 0 ? { minutes: Number(minutes) } : {}),
        ...(effectiveAspect ? { aspect: effectiveAspect } : {}),
        ...(episodeTitle ? { title: episodeTitle } : {}),
        ...(render ? { render } : {}),
      },
      {
        onSuccess: (r) => {
          if (r.renderError)
            toast.message("Not rendering yet", { description: r.renderError });
          toast.success(
            r.mode === "built"
              ? "Built from the form"
              : r.mode === "planned"
                ? `Planned as a ${findSeriesFormat(r.format)?.name ?? r.format}`
                : "Started from the example",
            { description: r.next },
          );
          router.push(`/series/${r.episode.id}`);
        },
        onError: (e) =>
          toast.error("Could not start it", {
            description: (e as Error).message,
          }),
      },
    );

  return (
    <Card>
      <CardContent className="grid gap-3 p-4">
        <Label htmlFor="start-topic" className="text-base font-semibold">
          What do you want to make?
        </Label>
        <Textarea
          id="start-topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="A quiz about space, a top 5 of the fastest animals, a chat story where a roommate eats the cake, how a database index works…"
          className="h-16 text-sm"
        />
        {starter && <CreatorDialog key={starter} format={starter} title={topic.trim().slice(0, 80)} />}
        {chosen && suggestion?.(chosen.id, topic)}
        <div className="flex flex-wrap items-end gap-2">
          <div className="grid gap-1">
            <Label htmlFor="start-format" className="text-xs">
              Format
            </Label>
            <NativeSelect
              id="start-format"
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              className="h-8 text-xs"
            >
              <option value="">
                {suggested
                  ? `Pick for me (${findSeriesFormat(suggested)?.name})`
                  : "Pick for me"}
              </option>
              {SERIES_FORMATS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="grid gap-1">
            <Label htmlFor="start-minutes" className="text-xs">
              Minutes
            </Label>
            <Input
              id="start-minutes"
              inputMode="decimal"
              value={minutes}
              placeholder={chosen && ["story-narration", "chat-story"].includes(chosen.id) ? "Auto" : chosen ? String(chosen.minutes) : "1"}
              onChange={(e) => setMinutes(e.target.value)}
              className="h-8 w-20 text-xs"
            />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="start-aspect" className="text-xs">
              Frame
            </Label>
            <NativeSelect
              id="start-aspect"
              value={effectiveAspect}
              onChange={(e) => setAspect(e.target.value as SeriesAspect | "")}
              className="h-8 text-xs"
            >
              <option value="">
                {chosen
                  ? `The format's (${chosen.aspects[0]})`
                  : "The format's"}
              </option>
              {(chosen?.aspects ?? ["16:9", "9:16", "1:1"]).map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="grid gap-1">
            <Label htmlFor="start-render" className="text-xs">
              Then
            </Label>
            <NativeSelect
              id="start-render"
              value={render}
              onChange={(e) =>
                setRender(e.target.value as "" | "check" | "preview" | "draft")
              }
              className="h-8 text-xs"
            >
              <option value="">Just make it</option>
              <option value="check">Render a check (360p)</option>
              <option value="preview">Render a preview (720p)</option>
              <option value="draft">Render a draft (1080p)</option>
            </NativeSelect>
          </div>
          {!form && (
            <div className="grid min-w-40 flex-1 gap-1">
              <Label htmlFor="start-title" className="text-xs">
                Title (optional)
              </Label>
              <Input
                id="start-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
          )}
        </div>
        {forms.length > 0 && (
          <div
            className="flex flex-wrap items-center gap-1.5 text-xs"
            role="radiogroup"
            aria-label="How to write it"
          >
            <span className="text-muted-foreground">Write it:</span>
            {[{ id: "", name: "with a chat assistant" }, ...forms].map((f) => (
              <button
                key={f.id || "plan"}
                type="button"
                role="radio"
                aria-checked={(form?.id ?? "") === f.id}
                onClick={() => setFormId(f.id)}
                className={`rounded-md border px-2 py-0.5 ${(form?.id ?? "") === f.id ? "border-primary bg-primary/10" : "text-muted-foreground"}`}
              >
                {f.id ? `fill in the ${f.name.toLowerCase()} form` : f.name}
              </button>
            ))}
          </div>
        )}
        {form && <FormFields form={form} {...fields} />}
        <div className="flex items-center gap-2">
          <Button
            onClick={submit}
            disabled={
              start.isPending ||
              (!form && !topic.trim() && !chosen) ||
              (!form && !!chosen?.fields.length && !topic.trim())
            }
          >
            {form ? <Wand2 /> : <Sparkles />}
            {start.isPending
              ? "Starting…"
              : form
                ? "Build it"
                : chosen && !chosen.fields.length
                  ? "Start from its example"
                  : "Plan it"}
          </Button>
          <span className="text-muted-foreground text-xs">
            {form
              ? "Built from your fields on this computer, ready to preview and render."
              : chosen && !chosen.fields.length
                ? "Opens the bundled example for editing."
                : "Planned here; a chat assistant (or an MCP agent) writes the script from the prompt on the Plan tab."}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
