// @vitest-environment node
import { it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { productionJobView } from "@/library/production-job-view";
import { productionBatchView } from "@/library/production-batch-view";
import { emptyClientWork } from "@/lib/client-work";
import { matchesJob, matchesBatch, QueueIdentity } from "./queue-context";

vi.mock("@/library/production-revision", () => ({}));
const submitted = (id: string, state: string) => ({
  id,
  kind: "video",
  state,
  priority: 0,
  attempt: 1,
  cancelRequested: false,
  error: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  startedAt: null,
  finishedAt: null,
  steps: [],
  outputs: [],
  inputSnapshot: JSON.stringify({
    renderId: id,
    snapshot: {
      script: {
        projectId: id,
        name: "Spring update",
        width: 1080,
        height: 1920,
      },
    },
  }),
  productionRevision: {
    id: "rev-" + id,
    projectId: id,
    scriptId: id,
    revisionHash: "hash",
    source: "editor",
    createdAt: new Date(),
  },
});
const work = {
  ...emptyClientWork,
  clients: [
    { id: "a", name: "Red" },
    { id: "b", name: "Blue" },
  ],
  campaigns: ["a", "b"].map((id) => ({
    id: "spring-" + id,
    clientId: id,
    name: "Spring",
    brandKitId: null,
    due: "2027-01-30",
    assetIds: [],
  })),
  links: { "video:a": "spring-a", "video:b": "spring-b" },
};
it("filters same-title work by stable client and campaign IDs including mixed batch outcomes", () => {
  const a = submitted("a", "succeeded"),
    b = submitted("b", "failed");
  const view = productionJobView(a);
  expect(view.queue).toMatchObject({
    title: "Spring update",
    format: "portrait",
    thumbnail: "/api/renders/a/poster",
  });
  expect(renderToStaticMarkup(<QueueIdentity job={view} />)).toContain(
    "/results/a",
  );
  const filter = {
    work,
    client: "a",
    campaign: "spring-a",
    status: "succeeded",
  };
  expect(matchesJob(filter, view)).toBe(true);
  expect(matchesJob({ ...filter, campaign: "spring-b" }, view)).toBe(false);
  expect(matchesJob({ ...filter, client: "b" }, view)).toBe(false);
  const batch = productionBatchView({
    id: "mix",
    idempotencyKey: "mix",
    priority: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    items: [a, b].map((job, rowIndex) => ({
      id: job.id,
      job,
      rowIndex,
      variantIndex: 0,
      label: null,
      orientation: null,
      validationError: null,
    })),
  });
  expect(batch.state).toBe("partial_failure");
  expect(matchesBatch(filter, batch)).toBe(true);
  expect(
    matchesBatch(
      { ...filter, client: "b", campaign: "", status: "failed" },
      batch,
    ),
  ).toBe(true);
  expect(matchesBatch({ ...filter, status: "canceled" }, batch)).toBe(false);
  expect(batch.succeededItems).toBe(1);
});
it("uses the submitted Series mark and frame or a useful diagnostic fallback for an older job", () => {
  const legacy = {
    ...submitted("older-id", "succeeded"),
    inputSnapshot: "{}",
    productionRevision: null,
  };
  const html = renderToStaticMarkup(
    <QueueIdentity job={productionJobView(legacy)} />,
  );
  expect(html).toContain("video production");
  expect(html).toContain("No due date");
  expect(html).toContain("older-id");
  const series = productionJobView({
    ...legacy,
    kind: "series_episode",
    inputSnapshot: JSON.stringify({
      episodeId: "ep_abcdef0123",
      episode: { episode: { mark: "July dispatch", aspect: "1:1" } },
    }),
    steps: [
      {
        key: "render_export",
        state: "succeeded",
        progress: 1,
        error: null,
        detailJson: JSON.stringify({ thumbnail: "renders\\july-v1.png" }),
      },
    ],
  });
  expect(series.queue).toMatchObject({
    key: "episode:ep_abcdef0123",
    title: "July dispatch",
    format: "1:1",
    thumbnail: "/media/series/ep_abcdef0123/renders/july-v1.png",
  });
});
