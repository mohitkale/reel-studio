"use client";
import { LessonStart } from "@/components/series/lesson-start";
import { SkitStart } from "@/components/series/skit-start";
import { ScriptStart } from "@/components/series/script-start";

import Link from "next/link";

import { useUiMode } from "@/hooks/ui-mode";
import { CreationHub } from "@/components/studio/creation-hub";
import { OnePromptCreate } from "@/components/studio/one-prompt-create";
import { CreationReadiness } from "@/components/projects/creation-readiness";
import {
  ProjectsLibrary,
  RecentVideos,
} from "@/components/projects/projects-library";
import { Onboarding } from "@/components/studio/onboarding";
import { ExamplesStrip } from "@/components/studio/example-previews";

export default function CreatePage() {
  const { mode, ready } = useUiMode();

  return (
    <div className="space-y-8">
      <Onboarding />
      <section className="space-y-2" aria-label="Create without a writer">
        <h2 className="text-lg font-semibold">Start with your own content</h2>
        <div className="flex flex-wrap items-center gap-2">
          <ScriptStart />
          <SkitStart />
          <LessonStart />
          <Link
            href="/settings#connect-assistant"
            className="text-sm underline"
          >
            Connect my assistant
          </Link>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          {[
            [
              "/series",
              "Make a series",
              "Skits, lessons and recurring characters",
            ],
            [
              "/examples",
              "Remix a video",
              "Change the words in a working example",
            ],
            [
              "/recordings",
              "Use a recording",
              "Turn your own footage into clips",
            ],
          ].map(([href, label, detail]) => (
            <Link
              key={href}
              href={href}
              className="bg-card hover:border-primary rounded-xl border p-4 focus-visible:ring-2"
            >
              <strong>{label}</strong>
              <span className="text-muted-foreground block text-sm">
                {detail}
              </span>
            </Link>
          ))}
        </div>
      </section>
      <OnePromptCreate />
      <p className="text-muted-foreground text-sm">
        <Link href="/scenes" className="text-foreground underline">
          Browse scene types and looks
        </Link>{" "}
        to see what a video can contain, or{" "}
        <Link href="/batch" className="text-foreground underline">
          make many videos from a list of topics
        </Link>
        , or{" "}
        <Link href="/recordings" className="text-foreground underline">
          turn a recording into clips
        </Link>
        , or{" "}
        <Link href="/series" className="text-foreground underline">
          make a series episode
        </Link>
        .
      </p>
      <ExamplesStrip />
      {ready && mode === "simple" ? (
        <>
          <RecentVideos />
          <p className="text-muted-foreground text-sm">
            Your finished videos are in the{" "}
            <Link href="/library" className="text-foreground underline">
              Library
            </Link>
            . Want every manual control? Switch to Pro at the top.
          </p>
        </>
      ) : (
        <>
          <details className="rounded-xl border p-3">
            <summary className="cursor-pointer text-sm font-medium">
              More ways to create a podcast, voiceover, clip or manual video
            </summary>
            <div className="mt-4">
              <CreationHub />
            </div>
          </details>
          <details className="rounded-xl border p-3">
            <summary className="cursor-pointer text-sm font-medium">
              Check creation readiness
            </summary>
            <div className="mt-3">
              <CreationReadiness />
            </div>
          </details>
          <ProjectsLibrary />
        </>
      )}
    </div>
  );
}
