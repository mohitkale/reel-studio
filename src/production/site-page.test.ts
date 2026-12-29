import { describe, expect, it, vi } from "vitest";
import { landingUrl, readSitePage } from "./site-page";

const start = "https://product.test/";
const signal = new AbortController().signal;
const dns = async (host: string) => [
  { address: host === "private.test" ? "10.0.0.3" : "93.184.216.34", family: 4 },
];
const html = () => new Response("<h1>Product</h1>", { headers: { "content-type": "text/html" } });

describe("authorized website capture", () => {
  it.each(["file:///tmp/page", "https://name:pass@product.test", start + "?token=123", start + "#private"])(
    "rejects sensitive or non-web addresses (%s)", address => {
      expect(() => landingUrl(address)).toThrow();
    },
  );

  it.each(["http://127.0.0.1/", "http://[::1]/", "http://169.254.169.254/", "http://private.test/"])(
    "rejects private redirect %s before a second request", async location => {
      const get = vi.fn(async () => Response.redirect(location));
      await expect(readSitePage(start, signal, location, get, dns)).rejects.toThrow(/private|Loopback/);
      expect(get).toHaveBeenCalledTimes(1);
    },
  );

  it("accepts only a user-entered literal local page, without resource or redirect exceptions", async () => {
    const local = "http://localhost:3000/launch";
    const get = vi.fn(async () => html());
    await expect(readSitePage(local, signal, undefined, get, dns)).rejects.toThrow(/Loopback/);
    await expect(readSitePage(local, signal, start, get, dns)).rejects.toThrow(/Loopback/);
    expect(get).not.toHaveBeenCalled();
    const page = await readSitePage(local, signal, local, get, dns);
    expect(await page.asset("/admin", "image")).toBeUndefined();
    expect(get).toHaveBeenCalledTimes(1);
    await expect(readSitePage(local, signal, local, async () => Response.redirect(start), dns))
      .rejects.toThrow(/redirect/);
  });

  it("bounds redirects and refuses private pictures, remote scripts and form traffic", async () => {
    const loop = vi.fn(async () => Response.redirect(start));
    await expect(readSitePage(start, signal, undefined, loop, dns)).rejects.toThrow(/redirect/);
    expect(loop).toHaveBeenCalledTimes(5);
    const get = vi.fn(async () => html());
    const page = await readSitePage(start, signal, undefined, get, dns);
    for (const [url, kind] of [
      ["http://private.test/avatar.png", "image"], ["http://127.0.0.1/", "image"],
      ["https://extern.test/lib.js", "script"], ["/pay", "xhr"], ["/go", "document"],
    ] as const) expect(await page.asset(url, kind)).toBeUndefined();
    expect(get).toHaveBeenCalledTimes(1);
  });
});
