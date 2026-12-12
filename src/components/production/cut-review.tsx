"use client";

import { useState, useRef, type RefObject } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useClientWork } from "@/hooks/client-work";
import { campaignLabel } from "@/lib/client-work";
import { apiGet, apiPost } from "@/lib/api-client";
import {
  feedbackFile,
  reviewFilename,
  reviewIdentity,
  sameCut,
  type ReviewState,
  type ReviewRequest,
} from "@/lib/cut-review";

type Props = { cut: string; player?: RefObject<HTMLVideoElement | null> };
function url(cut: string) {
  return "/api/cut-review?cut=" + encodeURIComponent(cut);
}

export function CutReview({ cut, player }: Props) {
  const [opened, setOpened] = useState(false);
  return (
    <details
      className="space-y-2 rounded-lg border p-3 text-sm"
      onToggle={(e) => setOpened(e.currentTarget.open)}
    >
      <summary className="cursor-pointer font-medium">
        Client review and sign-off
      </summary>
      {opened && <ReviewEditor key={cut} cut={cut} player={player} />}
    </details>
  );
}

function ReviewEditor({ cut, player }: Props) {
  const work = useClientWork();
  const cache = useQueryClient();
  const key = ["cut-review", cut, work.revision];
  const query = useQuery({
    queryKey: key,
    queryFn: () => apiGet<ReviewState>(url(cut)),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const save = useMutation({
    mutationFn: (request: ReviewRequest) =>
      apiPost<ReviewState>("/api/cut-review", request),
    onSuccess: (state) => {
      cache.setQueryData(key, state);
      void cache.invalidateQueries({ queryKey: ["post-plan"] });
    },
  });
  const state = query.data;
  const [author, setAuthor] = useState("");
  return (
    <div className="grid min-w-0 gap-2">
      {query.isFetching && <p role="status">Checking the saved MP4…</p>}
      {(query.error || save.error) && (
        <p role="alert">{(query.error ?? save.error)?.message}</p>
      )}
      <Button
        size="sm"
        variant="outline"
        className="justify-self-start"
        disabled={query.isFetching || save.isPending}
        onClick={() => {
          save.reset();
          void query.refetch();
        }}
      >
        Reload review
      </Button>
      {state && !query.error && !query.isFetching && (
        <ReviewForm
          key={[
            state.fingerprint,
            state.revision,
            state.campaignId,
            state.brandKitId,
          ].join("-")}
          state={state}
          author={author}
          setAuthor={setAuthor}
          player={player}
          busy={save.isPending}
          submit={(entry) =>
            save.mutate({
              ...reviewIdentity.parse(state),
              revision: state.revision,
              entry,
            })
          }
        />
      )}
    </div>
  );
}

function ReviewForm({
  state,
  player,
  author,
  setAuthor,
  busy,
  submit,
}: {
  state: ReviewState;
  player?: Props["player"];
  author: string;
  setAuthor: (value: string) => void;
  busy: boolean;
  submit: (entry: ReviewRequest["entry"]) => void;
}) {
  const work = useClientWork();
  const ownPlayer = useRef<HTMLVideoElement>(null);
  const video = player ?? ownPlayer;
  const [at, setAt] = useState("0");
  const [message, setMessage] = useState("");
  const [approval, setApproval] = useState(false);
  const [importError, setError] = useState("");
  const [file, setFile] =
    useState<Extract<ReviewRequest["entry"], { action: "import" }>["file"]>();
  const identity = reviewIdentity.parse(state);
  const name = reviewFilename(state.cut, state.fingerprint);
  const template = {
    version: 1,
    ...identity,
    notes: [{ action: "note", author: author.trim(), at: 0, text: "" }],
  };
  const prior = state.history.filter((item) => !sameCut(state, item));
  const valid =
    author.trim() &&
    message.trim() &&
    at !== "" &&
    Number(at) >= 0 &&
    Number(at) <= 86400;
  function seek(time: number) {
    if (!video.current) return;
    video.current.pause();
    video.current.currentTime = time;
    video.current.focus();
    setAt(String(time));
  }
  async function inspect(chosen?: File) {
    setFile(undefined);
    setError("");
    if (!chosen) return;
    try {
      if (chosen.size > 512 * 1024) throw Error();
      const input = feedbackFile.parse(JSON.parse(await chosen.text()));
      if (!sameCut(input, state))
        setError("These notes belong to a different cut, client or brand.");
      else setFile(input);
    } catch {
      setError(
        "Use this cut’s feedback template with a name, time in seconds and text for each note.",
      );
    }
  }
  return (
    <fieldset disabled={busy} className="grid min-w-0 gap-3">
      <p role="status">
        <strong>
          {state.status === "approved"
            ? "Approved"
            : state.status === "changes"
              ? "Changes requested"
              : "Awaiting review"}
        </strong>{" "}
        · {campaignLabel(work, state.campaignId)}
      </p>
      <p className="text-muted-foreground text-xs break-all">
        {state.cut} · MP4 {state.fingerprint.slice(0, 12)}
      </p>
      <p className="text-xs">
        This record stays on this computer. Download and share files yourself.
        Studio sends no invitations or uploads.
      </p>
      <div className="flex flex-wrap gap-3">
        <a
          className="underline"
          download={name + ".mp4"}
          href={url(state.cut) + "&download=" + state.fingerprint}
        >
          Download review MP4
        </a>
        <a
          className="underline"
          download={name + ".json"}
          href={
            "data:application/json;charset=utf-8," +
            encodeURIComponent(JSON.stringify(template, null, 2))
          }
        >
          Feedback template
        </a>
      </div>
      {!player && (
        <video
          ref={ownPlayer}
          controls
          playsInline
          preload="metadata"
          className="max-h-72 w-full rounded bg-black"
          src={state.videoUrl}
          aria-label="Review this cut"
        />
      )}
      <ol className="max-h-52 space-y-2 overflow-auto">
        {state.notes.map((item, index) => (
          <li key={index} className="border-t pt-2 break-words">
            {item.at !== null && (
              <button
                type="button"
                className="mr-2 underline"
                onClick={() => seek(item.at!)}
              >
                {item.at}s
              </button>
            )}
            <strong>{item.author}</strong>
            {" · "}
            {item.action === "approved"
              ? "Approved this cut"
              : item.action === "changes"
                ? "Requested changes"
                : "Note"}
            <span className="text-muted-foreground block text-xs">
              {new Date(item.recordedAt).toLocaleString()}
              {item.imported ? " · Imported" : ""}
            </span>
            {item.text}
          </li>
        ))}
      </ol>
      {prior.length > 0 && (
        <details>
          <summary className="cursor-pointer">
            Earlier file or assignment · {prior.length} records
          </summary>
          <p>These decisions do not apply to this cut.</p>
          {prior.map((item, index) => (
            <p key={index} className="text-xs break-words">
              {item.recordedAt} · {item.fingerprint.slice(0, 12)} ·{" "}
              {item.author} · {item.action} {item.text}
            </p>
          ))}
        </details>
      )}
      <label>
        Reviewer name
        <Input
          value={author}
          maxLength={100}
          onChange={(e) => {
            setAuthor(e.target.value);
            setApproval(false);
          }}
        />
      </label>
      <div className="flex flex-wrap items-end gap-2">
        <label>
          Time in seconds
          <Input
            className="w-28"
            type="number"
            min={0}
            max={86400}
            step="any"
            value={at}
            onChange={(e) => setAt(e.target.value)}
          />
        </label>
        <Button
          type="button"
          variant="outline"
          onClick={() => setAt((video.current?.currentTime ?? 0).toFixed(2))}
        >
          Use playhead
        </Button>
      </div>
      <label>
        Feedback
        <Input
          maxLength={2000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        {(["note", "changes"] as const).map((action) => (
          <Button
            key={action}
            variant="outline"
            disabled={!valid}
            onClick={() =>
              submit({ action, author, text: message, at: Number(at) })
            }
          >
            {action === "note" ? "Add note" : "Request changes"}
          </Button>
        ))}
      </div>
      <details className="space-y-2">
        <summary className="cursor-pointer">Import feedback</summary>
        <p className="text-xs">
          Use the JSON template above. Add rows under notes with an author,
          text, time in seconds and the action “note” or “changes”. Approvals
          must be confirmed here.
        </p>
        <Input
          type="file"
          accept=".json"
          aria-label="Feedback JSON"
          onChange={(e) => void inspect(e.target.files?.[0])}
        />
        {importError && <p role="alert">{importError}</p>}
        {file && (
          <Button
            variant="outline"
            onClick={() => submit({ action: "import", file })}
          >
            Import {file.notes.length} notes ·{" "}
            {file.notes.filter((n) => n.action === "changes").length} change
            requests
          </Button>
        )}
      </details>
      {state.status !== "approved" && (
        <>
          <label className="border-t pt-3">
            <input
              type="checkbox"
              checked={approval}
              onChange={(e) => setApproval(e.target.checked)}
            />{" "}
            I confirm the named reviewer approved this exact MP4 for the
            displayed campaign.
          </label>
          <Button
            className="justify-self-start"
            disabled={!approval || !author.trim()}
            onClick={() =>
              submit({ action: "approved", confirmed: true, author })
            }
          >
            Record approval
          </Button>
        </>
      )}
    </fieldset>
  );
}
