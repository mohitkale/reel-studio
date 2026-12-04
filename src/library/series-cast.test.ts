// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ ok: vi.fn() }));
vi.mock("@/server/auth", () => ({
  authorize: auth.ok,
  authorizeRead: auth.ok,
}));
const planner = vi.hoisted(() => ({ start: vi.fn() }));
vi.mock("@/library/series-planner", () => ({ startSeriesPlan: planner.start }));

import {
  deleteSeriesCastMember,
  listSeriesCast,
  mergeCast,
  resolveSeriesCast,
  saveSeriesCastMember,
} from "./series-cast";
import { GET, POST } from "@/app/api/series-cast/route";
import { DELETE } from "@/app/api/series-cast/[id]/route";
import { POST as plan } from "@/app/api/series-episodes/plan/route";

let dir = "";
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "reel-cast-"));
  vi.spyOn(process, "cwd").mockReturnValue(dir);
  planner.start.mockResolvedValue({ ok: true });
});
afterEach(() => {
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

const bob = {
  id: "bob",
  name: "Bob",
  style: "round",
  color: "#ff9f43",
  voice: { voiceId: "am_michael", speed: 1 },
  notes: "Dry jokes.",
} as const;

it("saves characters once, replaces by id and removes them", async () => {
  expect(await listSeriesCast()).toEqual([]);
  await saveSeriesCastMember({ id: "zed", name: "Zed" });
  await saveSeriesCastMember(bob);
  await saveSeriesCastMember({ ...bob, notes: "Calm SRE." });
  const cast = await listSeriesCast();
  // sorted by name, one bob, with the new notes; defaults filled in
  expect(cast.map((c) => c.id)).toEqual(["bob", "zed"]);
  expect(cast[0]!.notes).toBe("Calm SRE.");
  expect(cast[1]!.style).toBe("classic");
  const file = path.join(dir, "media", "series", "cast.json");
  expect(JSON.parse(readFileSync(file, "utf8")).version).toBe(1);
  expect(await deleteSeriesCastMember("zed")).toBe(true);
  expect(await deleteSeriesCastMember("zed")).toBe(false);
  await expect(
    saveSeriesCastMember({ id: "Bad Id", name: "x" }),
  ).rejects.toThrow();
});

it("resolves library ids and merges them after the given cast", async () => {
  await saveSeriesCastMember(bob);
  const [b] = await resolveSeriesCast(["bob"]);
  expect(b).toMatchObject(bob);
  await expect(resolveSeriesCast(["nobody"])).rejects.toThrow(/nobody/);
  const ana = { id: "ana", name: "Ana", style: "classic" as const };
  expect(mergeCast([ana], [b!])).toEqual([ana, b]);
  // a character given in the cast wins over the library's copy
  expect(
    mergeCast([{ ...b!, name: "Robert" }], [b!])!.map((c) => c.name),
  ).toEqual(["Robert"]);
  expect(mergeCast(undefined, [])).toBeUndefined();
});

const req = (url: string, method: string, body?: unknown) =>
  new Request(`http://localhost${url}`, {
    method,
    headers: { "content-type": "application/json" },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

it("serves the library over REST and plans with castFrom", async () => {
  expect((await POST(req("/api/series-cast", "POST", bob))).status).toBe(201);
  expect(
    (await POST(req("/api/series-cast", "POST", { id: "x" }))).status,
  ).toBe(400);
  const list = await (await GET(req("/api/series-cast", "GET"))).json();
  expect(list.cast).toEqual([bob]);
  const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
  expect(
    (await DELETE(req("/api/series-cast/nobody", "DELETE"), ctx("nobody")))
      .status,
  ).toBe(404);

  const ana = { id: "ana", name: "Ana" };
  const r = await plan(
    req("/api/series-episodes/plan", "POST", {
      outline: "A skit",
      cast: [ana],
      castFrom: ["bob"],
    }),
  );
  expect(r.status).toBe(201);
  expect(planner.start).toHaveBeenLastCalledWith({
    outline: "A skit",
    cast: [expect.objectContaining({ id: "ana" }), bob],
  });
  const missing = await plan(
    req("/api/series-episodes/plan", "POST", {
      outline: "A",
      castFrom: ["zz"],
    }),
  );
  expect(missing.status).toBe(404);
  expect(
    (await DELETE(req("/api/series-cast/bob", "DELETE"), ctx("bob"))).status,
  ).toBe(200);
});
