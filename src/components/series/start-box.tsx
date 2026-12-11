"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Sparkles, Wand2 } from "lucide-react";
import { toast } from "sonner";

import { useStartSeriesEpisode } from "@/hooks/series-episodes";
import type { SeriesAspect } from "@/series/aspect";
import { SERIES_FORMATS, findSeriesFormat } from "@/series/catalog";
import { seriesFormsFor, type SeriesForm } from "@/series/forms";
import { suggestSeriesFormat } from "@/series/start";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";

/** The group a numbered column belongs to (q2_options → 2), or 0. */
const groupOf = (key: string) => {
  const m = /^(?:q|item|why|icon)(\d+)/.exec(key);
  return m ? Number(m[1]) : 0;
};

function FormFields({
  form,
  values,
  onChange,
}: {
  form: SeriesForm;
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
}) {
  const groups = Math.max(...form.columns.map((c) => groupOf(c.key)));
  const [shown, setShown] = React.useState(form.id === "countdown" ? 3 : 1);
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {form.columns
        .filter((c) => groupOf(c.key) <= shown)
        .map((c) => {
          const id = `start-${form.id}-${c.key}`;
          const long = c.key === "messages";
          return (
            <div
              key={c.key}
              className={`grid gap-1 ${long ? "sm:col-span-2" : ""}`}
            >
              <Label htmlFor={id} className="text-xs">
                {c.label}
                {c.required ? "" : " (optional)"}
              </Label>
              {long ? (
                <Textarea
                  id={id}
                  value={values[c.key] ?? ""}
                  placeholder={c.example?.replace(/ \/ /g, "\n")}
                  className="h-28 text-xs"
                  onChange={(e) => onChange(c.key, e.target.value)}
                />
              ) : (
                <Input
                  id={id}
                  value={values[c.key] ?? ""}
                  placeholder={c.example}
                  className="h-8 text-xs"
                  onChange={(e) => onChange(c.key, e.target.value)}
                />
              )}
              {c.help && (
                <p className="text-muted-foreground text-[10px]">{c.help}</p>
              )}
            </div>
          );
        })}
      {groups > 0 && shown < groups && (
        <Button
          size="sm"
          variant="ghost"
          className="w-fit"
          onClick={() => setShown((n) => n + 1)}
        >
          <Plus className="size-3.5" />
          {form.id === "quiz" ? "Another question" : "Another place"}
        </Button>
      )}
    </div>
  );
}

/**
 * "What do you want to make?" (M9.1): a topic, and optionally a format, length
 * and aspect. A text-led format can be filled in as a form and is built at
 * once (no AI); otherwise the episode is planned for a chat assistant.
 */
export function StartBox() {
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
  const [values, setValues] = React.useState<Record<string, string>>({});
  const suggested = topic.trim() ? suggestSeriesFormat(topic) : "";
  const chosen = findSeriesFormat(format || suggested);
  const forms = chosen ? seriesFormsFor(chosen.id) : [];
  const effectiveAspect =
    chosen && aspect && !chosen.aspects.includes(aspect) ? "" : aspect;
  const form = forms.find((f) => f.id === formId);

  const submit = () =>
    start.mutate(
      {
        ...(topic.trim() ? { topic: topic.trim() } : {}),
        ...(chosen ? { format: chosen.id } : {}),
        ...(form ? { form: form.id, fields: values } : {}),
        ...(Number(minutes) > 0 ? { minutes: Number(minutes) } : {}),
        ...(effectiveAspect ? { aspect: effectiveAspect } : {}),
        ...(title.trim() ? { title: title.trim() } : {}),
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
              placeholder={chosen ? String(chosen.minutes) : "1"}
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
        {form && (
          <FormFields
            key={form.id}
            form={form}
            values={values}
            onChange={(key, value) =>
              setValues((v) => ({ ...v, [key]: value }))
            }
          />
        )}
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
