"use client";
import { toast } from "sonner";
import Link from "next/link";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiPost } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import type { PlannedPost } from "@/lib/post-plan";
import type { DeliveryAction, DeliveryReport } from "@/lib/delivery";
import {
  SERIES_PLATFORMS,
  SERIES_PLATFORM_PRESETS as presets,
} from "@/series/platforms";

export function DeliveryPanel({ post }: { post: PlannedPost }) {
  const [destination, select] = useState(post.platform);
  const [rights, confirm] = useState(false);
  const [checked, show] = useState<DeliveryReport>();
  const [account, choose] = useState("");
  const [disclose, setDisclose] = useState(false);
  const [approved, approve] = useState(false);
  const target = checked?.accounts?.find((a) => a.id === account);
  const request = useMutation({
    mutationFn: (action: DeliveryAction["action"]) =>
      apiPost<DeliveryReport>("/api/delivery", {
        action,
        id: post.id,
        revision: post.revision,
        destination,
        rights,
        evidence: checked?.evidence,
        ...(action === "schedule" ? {
          account: target, confirmSchedule: approved, discloseAI: disclose,
        } : {}),
      }),
    onSuccess: (report) => {
      show(report);
      approve(false);
      choose("");
    },
    onError: () => {
      show(undefined);
      approve(false);
      choose("");
    },
  });
  const busy = request.isPending;
  return (
    <details className="mt-3 grid gap-2">
      <summary className="cursor-pointer font-medium">Prepare delivery</summary>
      <label>
        Destination
        <NativeSelect
          disabled={busy}
          value={destination}
          onChange={(e) => {
            const platform = SERIES_PLATFORMS.find((p) => p === e.target.value);
            if (platform) {
              select(platform);
              show(undefined);
              confirm(false);
            }
          }}
        >
          {SERIES_PLATFORMS.map((p) => (
            <option key={p} value={p}>
              {presets[p].name}
            </option>
          ))}
        </NativeSelect>
      </label>
      <p>
        Check the selected render. Studio may prepare a local creator bundle for
        a Series cut.
      </p>
      <Button
        size="sm"
        disabled={busy}
        onClick={() => {
          show(undefined);
          confirm(false);
          request.mutate("check");
        }}
      >
        Check delivery
      </Button>
      {busy && <p role="status">Checking local files…</p>}
      {request.error && (
        <p role="alert">
          {request.error.message}{" "}
          <Link href={post.href} className="underline">
            Open cut
          </Link>
        </p>
      )}
      {checked && (
        <>
          <p>
            {checked.approved
              ? "Client approval verified"
              : "No verified approval"}{" "}
            · {post.cut?.slice(-8)}
          </p>
          <ul>
            {checked.notices.map((n, i) => (
              <li key={i} className="mb-2">
                <strong>{n.blocking ? "Fix first" : "Advice"}</strong> ·{" "}
                <Link
                  href={n.where === "Brand kit" ? "/brand-kits" : post.href}
                  className="underline"
                >
                  {n.where}
                </Link>{" "}
                · {n.message}
              </li>
            ))}
          </ul>
          <p className="text-xs">{checked.files.join(" · ")}</p>
          <details>
            <summary className="cursor-pointer">Posting copy</summary>
            <p className="whitespace-pre-wrap">{checked.copy}</p>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(checked.copy);
                  toast.success("Posting copy copied");
                } catch {
                  toast.error("Select the text above and copy it manually.");
                }
              }}
            >
              Copy text
            </Button>
          </details>
          {!checked.notices.some((n) => n.blocking) && (
            <>
              <label className="block">
                <input
                  type="checkbox"
                  checked={rights}
                  onChange={(e) => confirm(e.target.checked)}
                />{" "}
                I checked permission to use this media and the posting copy.
              </label>
              <Button
                size="sm"
                disabled={busy || !rights}
                onClick={() => request.mutate("package")}
              >
                Save local package
              </Button>
              {!post.posted && destination === post.platform && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy || !rights}
                  onClick={() => request.mutate("handoff")}
                >
                  Save scheduler copy
                </Button>
              )}
              <p className="text-xs">
                Includes a CSV schedule and a versioned JSON file. The scheduler
                copy stays in the local outbox. No service is contacted.
              </p>
              {checked.scheduled ? (
                <p role="status">
                  Postiz · {checked.scheduled.account} · {checked.scheduled.at} ·{" "}
                  {checked.scheduled.postId ? "Scheduled · " + checked.scheduled.postId :
                    "Pending confirmation. Check Postiz before planning another post."}
                  {" "}Manage any changes in Postiz.
                </p>
              ) : !post.posted && destination === post.platform && destination !== "tiktok" && (
                <details className="rounded border p-3">
                  <summary>Schedule with Postiz</summary>
                  {!checked.schedulerEnabled ? <p>Set POSTIZ_API_KEY in .env.local and restart Studio to enable this optional connection.</p> :
                    <fieldset disabled={busy} className="grid gap-2 pt-2">
                      <Button variant="outline" type="button" onClick={() => request.mutate("accounts")}>
                        Load connected accounts from Postiz
                      </Button>
                      {checked.accounts?.length === 0 && <p>No active account for this platform. Connect one in Postiz.</p>}
                      {!!checked.accounts?.length && <>
                        <label>Publishing account
                          <NativeSelect value={account} onChange={(e) => { choose(e.target.value); approve(false); }}>
                            <option value="">Select an account</option>
                            {checked.accounts.map((a) => <option key={a.id} value={a.id}>
                              {a.name} · {a.profile ?? a.identifier} · {a.id}
                            </option>)}
                          </NativeSelect>
                        </label>
                        <p>{post.title} · {post.channel} · {post.local} {post.zone}</p>
                        <p className="whitespace-pre-wrap">{checked.copy}</p>
                        {destination !== "linkedin" && <label>
                          <input type="checkbox" checked={disclose} onChange={(e) => { setDisclose(e.target.checked); approve(false); }} />
                          {" "}Disclose AI-generated content
                        </label>}
                        <label>
                          <input type="checkbox" checked={approved} disabled={!target || !rights} onChange={(e) => approve(e.target.checked)} />
                          {" "}I approve uploading this MP4 and copy to Postiz for public posting to {target?.profile || target?.name || "the selected account"} at the time above.
                        </label>
                        <Button type="button" disabled={!approved || !rights || !target} onClick={() => request.mutate("schedule")}>
                          Upload and schedule public post
                        </Button>
                      </>}
                    </fieldset>}
                </details>
              )}
              {checked.folder && (
                <p role="status">
                  Saved to <code className="break-all">{checked.folder}</code>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(checked.folder!);
                        toast.success("Folder path copied");
                      } catch {
                        toast.error("Select the path and copy it manually.");
                      }
                    }}
                  >
                    Copy folder path
                  </Button>
                </p>
              )}
            </>
          )}
        </>
      )}
    </details>
  );
}
