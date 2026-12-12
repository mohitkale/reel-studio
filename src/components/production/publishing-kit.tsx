"use client";

import * as React from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  CircleAlert,
  CircleCheck,
  Copy,
  Download,
  Loader2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { apiGet, apiPost } from "@/lib/api-client";
import { checkPlatforms } from "@/lib/publishing-kit";

type SavedKit = {
  title: string | null;
  description: string | null;
  hashtagLine: string | null;
  files: string[];
  notes: string[];
};

export function usePublishingKit(jobId: string) {
  return useQuery({
    queryKey: ["publishing-kit", jobId],
    queryFn: () =>
      apiGet<SavedKit>(`/api/production-jobs/${jobId}/export-folder`),
    retry: false,
  });
}

export function PublishingKit({ jobId }: { jobId: string }) {
  const url = `/api/production-jobs/${jobId}/export-folder`;
  const saved = usePublishingKit(jobId);
  const kit = saved.data;
  const recover = useMutation({
    mutationFn: () => apiPost(url, {}),
    onSuccess: () => saved.refetch(),
  });
  const [error, setError] = React.useState<string>();
  const [copied, setCopied] = React.useState<string>();
  const [fallback, setFallback] = React.useState<string>();
  const [zipping, setZipping] = React.useState(false);

  async function copy(label: string, text: string) {
    setFallback(undefined);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
    } catch {
      setFallback(text);
    }
  }

  async function downloadZip() {
    setZipping(true);
    setError(undefined);
    try {
      const response = await fetch(url + "?download=kit");
      if (!response.ok)
        throw new Error(
          "Could not download this render’s files. Refresh and try again.",
        );
      const downloadUrl = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = "publishing-kit.zip";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(downloadUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not make the zip");
    } finally {
      setZipping(false);
    }
  }

  if (!kit && saved.error)
    return (
      <section aria-labelledby="kit-title" className="space-y-2">
        <h2 id="kit-title" className="text-lg font-semibold">
          Publishing kit
        </h2>
        <p role="alert" className="text-sm">
          {recover.error?.message ?? saved.error.message}
        </p>
        <Button
          variant="outline"
          size="sm"
          disabled={recover.isPending}
          onClick={() => recover.mutate()}
        >
          {recover.isPending
            ? "Checking saved render…"
            : "Try to recover from this render"}
        </Button>
      </section>
    );
  if (!kit) return null;
  const fits =
    kit.title !== null && kit.description !== null && kit.hashtagLine !== null
      ? checkPlatforms({
          title: kit.title,
          description: kit.description,
          hashtags: kit.hashtagLine.split(/\s+/).filter(Boolean),
        })
      : [];

  return (
    <section aria-labelledby="kit-title" className="space-y-3">
      <h2 id="kit-title" className="text-lg font-semibold">
        Publishing kit
      </h2>
      {kit.notes.map((note) => (
        <p key={note} role="status" className="text-sm">
          {note}
        </p>
      ))}
      <dl className="space-y-3 text-sm">
        {(
          [
            ["Title", kit.title],
            ["Description", kit.description],
            ["Hashtags", kit.hashtagLine],
          ] as const
        ).map(
          ([label, text]) =>
            text !== null && (
              <div key={label} className="space-y-1">
                <dt className="flex items-center gap-2 font-medium">
                  {label}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void copy(label, text)}
                    aria-label={`Copy ${label.toLowerCase()}`}
                  >
                    <Copy className="size-3.5" aria-hidden />
                    {copied === label ? "Copied" : "Copy"}
                  </Button>
                </dt>
                <dd className="bg-muted/40 rounded-md border p-2 whitespace-pre-wrap">
                  {text}
                </dd>
              </div>
            ),
        )}
      </dl>
      {fallback && (
        <textarea
          readOnly
          aria-label="Text to copy"
          value={fallback}
          rows={4}
          className="bg-background w-full rounded-lg border p-2 text-sm"
          onFocus={(event) => event.currentTarget.select()}
        />
      )}
      <ul
        className="grid gap-1 text-sm sm:grid-cols-2"
        aria-label="Fit on each platform"
      >
        {fits.map((fit) => (
          <li key={fit.id} className="flex items-start gap-2">
            {fit.ok ? (
              <CircleCheck
                className="text-success mt-0.5 size-4 shrink-0"
                aria-label="fits"
              />
            ) : (
              <CircleAlert
                className="text-warning mt-0.5 size-4 shrink-0"
                aria-label="too long"
              />
            )}
            <span>
              {fit.label}
              {fit.problems.length > 0 && (
                <span className="text-muted-foreground">
                  {" "}
                  · {fit.problems.join("; ")}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ["landscape", "Thumbnail 1280×720", "thumbnail-1280x720.png"],
            ["vertical", "Thumbnail 1080×1920", "thumbnail-1080x1920.png"],
          ] as const
        ).map(
          ([size, label, file]) =>
            kit.files.includes(file) && (
              <Button key={size} variant="outline" size="sm" asChild>
                <a
                  href={`/api/production-jobs/${jobId}/thumbnail?size=${size}&download=1`}
                  download
                >
                  <Download className="size-4" aria-hidden /> {label}
                </a>
              </Button>
            ),
        )}
        <Button
          variant="outline"
          size="sm"
          disabled={zipping || !kit.files.length}
          onClick={() => void downloadZip()}
        >
          {zipping ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <Download className="size-4" aria-hidden />
          )}
          Download the kit (zip)
        </Button>
        {error && (
          <span role="alert" className="text-destructive text-sm">
            {error}
          </span>
        )}
      </div>
      <p className="text-muted-foreground text-xs">
        The zip contains the available publishing files for this render.
        Download the MP4 separately above. Check platform limits before posting.
      </p>
    </section>
  );
}
