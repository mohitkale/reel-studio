import { expect, it, vi } from "vitest";
import { captureSite } from "@/production/site-capture";
import { rememberSite } from "@/library/site-captures";
import { siteAction, sitePromoAction } from "./site-promo";
import { authorize } from "./auth";

vi.mock("@/production/site-capture", () => ({ captureSite: vi.fn() }));
vi.mock("@/library/site-captures", () => ({ rememberSite: vi.fn() }));
vi.mock("./auth", () => ({
  authorize: vi.fn(() => "mcp"),
  requireWeb: () => { throw new Error("Studio only"); },
}));

it("requires permission, denies agent loopback and keeps pictures out of MCP responses", async () => {
  const input = { action: "sitePromo", url: "https://product.test/", permission: true } as const;
  const req = new Request("http://localhost");
  expect(siteAction.safeParse({ ...input, permission: false }).success).toBe(false);
  const local = "http://127.0.0.1:3000/";
  await expect(sitePromoAction(req, { ...input, url: local, typedLocalUrl: local })).rejects.toThrow("Studio only");
  expect(captureSite).not.toHaveBeenCalled();
  const snapshot = {
    site: { url: input.url, name: "Orchard", headline: "What is for dinner?",
      features: ["Plan tomorrow.", "Save leftovers."], colors: [] },
    images: { desktop: "data:image/jpeg;base64,/9j/AA==", phone: "data:image/jpeg;base64,/9j/AQ==" },
  };
  vi.mocked(captureSite).mockResolvedValue(snapshot);
  vi.mocked(rememberSite).mockResolvedValue("c".repeat(64));
  const result = await sitePromoAction(req, input);
  expect(result.storyboard.pack.sitePromo.captureId).toBe("c".repeat(64));
  expect(JSON.stringify(result)).not.toContain("data:image");
  vi.mocked(authorize).mockReturnValueOnce("web");
  expect((await sitePromoAction(req, input)).images).toEqual(snapshot.images);
});
