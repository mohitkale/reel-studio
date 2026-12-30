import { beforeEach, expect, it, vi } from "vitest";

import { upsertProductionJobStep } from "./repositories/production-jobs";

const db = vi.hoisted(() => ({
  transaction: vi.fn(),
  findFirst: vi.fn(),
  upsert: vi.fn(),
}));

vi.mock("./db", () => ({ prisma: { $transaction: db.transaction } }));

const busy = Object.assign(new Error("Operation has timed out"), {
  code: "P1008",
});
const input = { state: "running", progress: 0, leaseOwner: "worker" };
const record = () => upsertProductionJobStep("job", "validate", input);

beforeEach(() => {
  vi.resetAllMocks();
  db.transaction.mockImplementation((write) =>
    write({
      productionJob: { findFirst: db.findFirst },
      productionJobStep: { upsert: db.upsert },
    }),
  );
  db.findFirst.mockResolvedValue({
    cancelRequested: false,
    leaseExpiresAt: new Date(Date.now() + 30_000),
  });
});

it("rechecks the lease and persists the same checkpoint after a write conflict", async () => {
  db.upsert.mockRejectedValueOnce(busy).mockResolvedValueOnce({ id: "step" });
  await expect(record()).resolves.toEqual({ id: "step" });
  expect(db.transaction).toHaveBeenCalledTimes(2);
  expect(db.findFirst).toHaveBeenCalledTimes(2);
  expect(db.findFirst).toHaveBeenLastCalledWith(
    expect.objectContaining({
      where: { id: "job", state: "running", leaseOwner: "worker" },
    }),
  );
  expect(db.upsert).toHaveBeenCalledTimes(2);
  expect(db.upsert.mock.calls[1]).toEqual(db.upsert.mock.calls[0]);
});

it.each([
  null,
  { cancelRequested: true, leaseExpiresAt: new Date(Date.now() + 60_000) },
  { cancelRequested: false, leaseExpiresAt: new Date(0) },
])("stops when the job loses a valid lease before retry (%j)", async (lost) => {
  db.findFirst
    .mockResolvedValueOnce({
      cancelRequested: false,
      leaseExpiresAt: new Date(Date.now() + 30_000),
    })
    .mockResolvedValueOnce(lost);
  db.upsert.mockRejectedValueOnce(busy);
  await expect(record()).rejects.toThrow("Production lease lost");
  expect(db.upsert).toHaveBeenCalledTimes(1);
});

it("propagates repeated contention after one retry", async () => {
  db.upsert.mockRejectedValue(busy);
  await expect(record()).rejects.toBe(busy);
  expect(db.transaction).toHaveBeenCalledTimes(2);
});

it("never replays an unrelated failure, a progress tick or an unleased write", async () => {
  const other = new Error("constraint failed");
  db.upsert.mockRejectedValueOnce(other).mockRejectedValue(busy);
  await expect(record()).rejects.toBe(other);
  await expect(
    upsertProductionJobStep("job", "render_export", {
      ...input,
      progressUpdate: true,
    }),
  ).rejects.toBe(busy);
  await expect(
    upsertProductionJobStep("job", "validate", { state: "failed", progress: 0 }),
  ).rejects.toBe(busy);
  expect(db.transaction).toHaveBeenCalledTimes(3);
});
