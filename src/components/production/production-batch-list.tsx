"use client";

import {
  ArchiveRestore,
  Download,
  Layers3,
  ShieldCheck,
  StopCircle,
} from "lucide-react";
import { QueryError } from "@/components/ui/query-error";
import { toast } from "sonner";

import {
  useApproveProductionBatch,
  useCancelProductionBatch,
  useProductionBatches,
  useRetryProductionBatch,
} from "@/hooks/production-batches";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { matchesBatch, QueueIdentity, useQueue } from "./queue-context";

export function ProductionBatchList() {
  const query = useProductionBatches();
  const queue = useQueue();
  const approve = useApproveProductionBatch();
  const cancel = useCancelProductionBatch();
  const retry = useRetryProductionBatch();

  if (query.isLoading) return <Skeleton className="h-24 rounded-xl" />;
  if (query.isError && !query.data)
    return (
      <QueryError
        title="Could not load production queue"
        error={query.error}
        retry={query.refetch}
      />
    );
  if (!query.data?.batches.length) return null;
  const batches = query.data.batches.filter((batch) =>
    matchesBatch(queue, batch),
  );

  return (
    <section className="space-y-3">
      {query.isError && (
        <QueryError
          title="Queue refresh failed; showing saved status"
          error={query.error}
          retry={query.refetch}
        />
      )}
      <div>
        <h2 className="text-sm font-semibold">Production batches</h2>
        <p className="text-muted-foreground text-xs">
          Each row is reflowed independently for its requested portrait, square
          and landscape variants. Completed items stay available if another item
          fails.
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {batches.map((batch) => (
          <Card key={batch.id}>
            <CardContent className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Layers3 className="text-muted-foreground size-4" />
                  <div>
                    <p className="text-sm font-medium">
                      {batch.totalItems} production variants
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {batch.succeededItems} complete
                      {batch.failedItems
                        ? ` · ${batch.failedItems} failed`
                        : ""}
                    </p>
                  </div>
                </div>
                <Badge
                  variant={
                    ["failed", "partial_failure"].includes(batch.state)
                      ? "destructive"
                      : "outline"
                  }
                >
                  {batch.state === "awaiting_approval"
                    ? "Awaiting render start"
                    : batch.state.replaceAll("_", " ")}
                </Badge>
              </div>

              <div className="bg-muted h-1.5 overflow-hidden rounded-full">
                <div
                  className="bg-primary h-full transition-all"
                  style={{ width: `${Math.round(batch.progress * 100)}%` }}
                />
              </div>

              <details className="text-muted-foreground text-xs break-all">
                <summary className="cursor-pointer">Batch details</summary>
                {batch.id}
              </details>
              <div className="space-y-2">
                {batch.items.map((item) => (
                  <div key={item.id} className="space-y-1 border-t pt-2">
                    <Badge variant="secondary">
                      {item.label ?? `Row ${item.rowIndex + 1}`}
                      {item.orientation ? ` · ${item.orientation}` : ""}
                      {" · "}
                      {item.state === "awaiting_approval"
                        ? "Awaiting render start"
                        : item.state.replaceAll("_", " ")}
                    </Badge>
                    {item.job && (
                      <QueueIdentity job={item.job} format={item.orientation} />
                    )}
                    {item.error && (
                      <p className="text-destructive text-xs">{item.error}</p>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                {batch.state === "awaiting_approval" ? (
                  <Button
                    size="sm"
                    disabled={approve.isPending}
                    onClick={() =>
                      approve.mutate(batch.id, {
                        onSuccess: () =>
                          toast.success("Batch queued for rendering"),
                        onError: (error) => toast.error(error.message),
                      })
                    }
                  >
                    <ShieldCheck className="size-3.5" /> Start rendering all
                  </Button>
                ) : null}
                {["queued", "running", "awaiting_approval"].includes(
                  batch.state,
                ) ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={cancel.isPending}
                    onClick={() =>
                      cancel.mutate(batch.id, {
                        onError: (error) => toast.error(error.message),
                      })
                    }
                  >
                    <StopCircle className="size-3.5" /> Cancel batch
                  </Button>
                ) : null}
                {["failed", "partial_failure", "canceled"].includes(
                  batch.state,
                ) ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={retry.isPending}
                    onClick={() =>
                      retry.mutate(batch.id, {
                        onError: (error) => toast.error(error.message),
                      })
                    }
                  >
                    <ArchiveRestore className="size-3.5" /> Retry incomplete
                  </Button>
                ) : null}
                {batch.succeededItems ? (
                  <Button size="sm" variant="outline" asChild>
                    <a href={batch.bundleUrl} download>
                      <Download className="size-3.5" /> Download bundle
                    </a>
                  </Button>
                ) : null}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
