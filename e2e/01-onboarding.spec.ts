import { expect, test, type APIRequestContext } from "@playwright/test";

import type { ClientWork } from "../src/lib/client-work";
import type { PlanView } from "../src/lib/post-plan";
import type { DeliveryReport } from "../src/lib/delivery";
import type { ReviewState } from "../src/lib/cut-review";
import { makeSilentWav } from "../src/lib/wav";
import { downloadMp4, expectPlayableVideo } from "./helpers";

// Journey 1: a clean install, first-run setup, and a playable first video with no AI.
test("onboarding ends on a playable video with no key", async ({ page }) => {
  const started = Date.now();
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: /Set up Reel Studio.*step 1 of 3/,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Use my script", exact: true }).click();
  const start = page.getByRole("dialog", { name: "Use my script" });
  await expect(start.getByLabel("Episode title")).toHaveValue("");
  await expect(start.getByLabel("Use a blank line between scenes")).toHaveValue("");
  await page.keyboard.press("Escape");
  await expect(start).toHaveCount(0);
  await page.getByLabel("Local example").selectOption("0");
  await page
    .getByLabel("Opening line", { exact: true })
    .fill("How do headphones quiet a noisy train?");
  await page.getByRole("button", { name: "Play preview", exact: true }).click();
  const player = page.getByRole("region", {
    name: "Captioned storyboard preview",
  });
  await expect(player).toContainText("How do headphones quiet a noisy train?");
  await expect(
    player.getByRole("button", { name: "Pause preview" }),
  ).toBeVisible();
  console.log(
    "Local opening to personalized storyboard preview (ms)",
    Date.now() - started,
  );
  await expect(player).toContainText("Microphones listen first");
  // Simulate an empty model cache and the confirmed download. Only this step
  // uses the fixture, so the later sample export reads the real local status.
  let cached = false;
  await page.route("**/api/voice-model", (route) => {
    if (route.request().method() === "POST") {
      expect(route.request().postDataJSON()).toEqual({ confirm: true });
      cached = true;
      return route.fulfill({
        status: 202,
        json: { job: { state: "downloading" } },
      });
    }
    return route.fulfill({
      json: {
        cached,
        approxBytes: 92_000_000,
        job: { state: cached ? "done" : "idle" },
      },
    });
  });
  await page.route("**/api/voice-preview", (route) =>
    route.fulfill({ json: { audioUrl: "/media/setup-sample.wav" } }),
  );
  await page.route("**/media/setup-sample.wav", (route) =>
    route.fulfill({ contentType: "audio/wav", body: makeSilentWav(0.1) }),
  );
  await page.getByRole("button", { name: "Continue", exact: true }).click();

  await expect(
    page.getByRole("heading", { name: /step 2 of 3/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Download the voice" }).click();
  const sample = page.waitForRequest("**/api/voice-preview");
  const wav = page.waitForResponse("**/media/setup-sample.wav");
  await page.getByRole("button", { name: "Play sample of Emma" }).click();
  expect((await sample).postDataJSON()).toEqual({
    providerId: "kokoro-server",
    voiceId: "bf_emma",
  });
  expect((await wav).ok()).toBe(true);
  await page.unroute("**/api/voice-model");
  await page.unroute("**/api/voice-preview");
  await page.unroute("**/media/setup-sample.wav");
  await page
    .getByRole("button", { name: /Continue \(or skip the voice\)/ })
    .click();

  await expect(
    page.getByRole("heading", { name: /step 3 of 3/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("radio", { name: /I'll paste it myself/ }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: /Finish and make a sample video/ })
    .click();

  await page.waitForURL(/\/results\//);
  await expectPlayableVideo(page);
  await downloadMp4(page);
  await test.step("hand off that same MP4 without posting or rendering again", async () => {
    await verifyHandoff(
      page.request,
      new URL(page.url()).pathname.split("/").at(-1)!,
    );
  });

  // Setup shows once.
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Set up Reel Studio/ }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "What do you want to make?" }),
  ).toBeVisible();
});

/** Two same-name campaigns, one real export. Changing clients invalidates the
 * old approval, and importing an old link never grants a new one. */
async function verifyHandoff(request: APIRequestContext, job: string) {
  async function api<T>(path: string, data?: unknown): Promise<T> {
    const response =
      data === undefined
        ? await request.get("/api/" + path)
        : await request.post("/api/" + path, { data });
    expect(
      response.ok(),
      path + " · " + (response.ok() ? "" : await response.text()),
    ).toBeTruthy();
    return response.json();
  }
  const original = await api<ClientWork>("client-work");
  const source = (await api<PlanView>("post-plan")).works.find((w) =>
    w.title.includes("noisy train"),
  );
  expect(source).toBeTruthy();
  const key = source!.key;
  const clients = ["North", "South"].map((id) => ({ id, name: id }));
  const campaigns = clients.map((c) => ({
    id: c.id,
    name: "Weekly tips",
    clientId: c.id,
    assetIds: [],
    brandKitId: null,
    due: null,
  }));
  const cut = "video:" + job;
  const reviewURL = "cut-review?cut=" + encodeURIComponent(cut);
  let work = original;
  try {
    for (const client of clients) {
      work = await api<ClientWork>("client-work", {
        ...work,
        clients,
        campaigns,
        links: { [key]: client.id },
      });
      const view = await api<PlanView>(
        "post-plan?key=" + encodeURIComponent(key),
      );
      const current = view.works.find((w) => w.key === key)!;
      const target = view.cuts.find((c) => c.cut === cut);
      expect(target?.approved).toBe(false);
      const before = await api<ReviewState>(reviewURL);
      expect(before.status).toBe("pending");
      const { fingerprint, brandKitId, campaignId, revision } = before;
      expect(campaignId).toBe(client.id);
      const approved = await api<ReviewState>("cut-review", {
        cut,
        fingerprint,
        brandKitId,
        campaignId,
        revision,
        entry: {
          action: "approved",
          author: "Fixture " + client.id,
          confirmed: true,
        },
      });
      expect(approved.status).toBe("approved");
      const plan = await api<{ id: string; revision: number }>("post-plan", {
        action: "plan",
        key,
        revision: current.revision,
        cut,
        fingerprint,
        campaign: client.id,
        platform: "youtube",
        channel: "Studio",
        zone: client.id === "North" ? "Asia/Kolkata" : "UTC",
        local: "2027-05-10T09:00",
      });
      const selected = {
        id: plan.id,
        revision: plan.revision,
        destination: "youtube",
      };
      const preflight = await api<DeliveryReport>("delivery", {
        ...selected,
        action: "check",
      });
      expect(preflight.notices.filter((n) => n.blocking)).toEqual([]);
      expect(preflight.approved).toBe(true);
      const delivery = await api<DeliveryReport>("delivery", {
        ...selected,
        action: "handoff",
        rights: true,
        evidence: preflight.evidence,
      });
      expect(delivery.files).toEqual(
        expect.arrayContaining([
          "video.mp4",
          "post.v1.json",
          "schedule.csv",
          "manifest.json",
        ]),
      );
      expect(delivery.copy).toContain("noisy train");
      expect(delivery.folder).toMatch(/^media\/scheduler-outbox\//);
    }
  } finally {
    await api("client-work", { ...original, revision: work.revision });
  }
}
