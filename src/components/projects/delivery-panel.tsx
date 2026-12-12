"use client";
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
  const request = useMutation({
    mutationFn: (action: DeliveryAction["action"]) =>
      apiPost<DeliveryReport>("/api/delivery", {
        action,
        id: post.id,
        revision: post.revision,
        destination,
        rights,
        evidence: checked?.evidence,
      }),
    onSuccess: (report) => show(report),
    onError: () => show(undefined),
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
              {checked.folder && (
                <p role="status">
                  Saved to <code className="break-all">{checked.folder}</code>
                </p>
              )}
            </>
          )}
        </>
      )}
    </details>
  );
}
