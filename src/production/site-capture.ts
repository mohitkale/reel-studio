import { existsSync } from "node:fs";
import puppeteer, { type HTTPRequest, type Page } from "puppeteer";
import sharp from "sharp";
import { siteSnapshot, type SiteSnapshot } from "@/series/site-promo";
import { readSitePage, type SitePage } from "./site-page";
import { collectFacts, extractedPage, inspectDocument, matchViews, type ExtractedPage } from "./site-extract";

// Chrome stays offline. Only intercepted GETs can be fulfilled, with bytes
// from the bounded Node reader. No profile, credentials, cookies or POSTs.
const policy = [
  "default-src 'none'", "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'", "font-src http: https: data:",
  "img-src http: https: data:", "form-action 'none'", "base-uri 'none'",
  "worker-src 'none'", "frame-src 'none'", "connect-src 'none'",
  "sandbox allow-scripts allow-same-origin",
].join("; ");

async function jpeg(bytes: Uint8Array, width: number) {
  const image = sharp(bytes, { limitInputPixels: 12_000_000, pages: 1 })
    .flatten({ background: "#ffffff" });
  for (const quality of [82, 65, 45]) {
    const data = await image.clone().resize({ width, height: width * 5, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality, mozjpeg: true }).toBuffer();
    if (data.length < 134_000) return "data:image/jpeg;base64," + data.toString("base64");
    width = Math.round(width * 0.8);
  }
  throw new Error("The screenshot is too complex. Choose a simpler landing page.");
}

async function illustration(tab: Page, page: SitePage, addresses: string[], width: number) {
  for (const address of addresses) {
    if (!address) continue;
    try {
      const inline = /^data:image\/(?:png|jpeg|webp|svg\+xml|x-icon)[;,]/i.test(address);
      const asset = inline ? undefined : await page.asset(address, "image");
      if (!asset && !inline) continue;
      const src = asset ? "data:" + asset.type + ";base64," + asset.body.toString("base64") : address;
      // Decode even vector logos as inert images in an empty offline tab.
      // Only bounded raster pixels ever leave the browser.
      const result = await tab.evaluate(async (url, size) => {
        const img = new Image();
        img.src = url;
        await img.decode();
        const w = img.naturalWidth, h = img.naturalHeight;
        if (!w || !h || w * h > 12_000_000) return;
        const scale = Math.min(size / w, size / h);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL("image/jpeg", 0.86);
      }, src, width);
      if (result && result.length < 180_000) return result;
    } catch { /* Optional artwork. Try the next icon. */ }
  }
}

export async function inspectSite(page: SitePage, signal: AbortSignal): Promise<SiteSnapshot> {
  signal.throwIfAborted();
  const executablePath = process.env.REEL_VERIFY_CHROME || await puppeteer.executablePath().catch(() => "");
  const browser = await puppeteer.launch({
    ...(existsSync(executablePath) ? { executablePath } : { channel: "chrome" as const }),
    headless: true, pipe: true, timeout: 12_000, protocolTimeout: 12_000,
    args: [
      "--disable-background-networking", "--disable-quic", "--disable-extensions",
      "--proxy-server=http://offline.invalid:9", "--proxy-bypass-list=<-loopback>",
      "--host-resolver-rules=MAP * ~NOTFOUND", "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
    ],
  });
  const stop = () => { void browser.close().catch(() => {}); };
  signal.addEventListener("abort", stop, { once: true });
  try {
    async function view(phone: boolean) {
      signal.throwIfAborted();
      const context = await browser.createBrowserContext();
      try {
        const tab = await context.newPage();
        await tab.setViewport(phone
          ? { width: 390, height: 834, isMobile: true, hasTouch: true }
          : { width: 1366, height: 800 });
        await tab.setBypassServiceWorker(true);
        await tab.setOfflineMode(true);
        await tab.setRequestInterception(true);
        let first = true;
        async function serve(req: HTTPRequest) {
          if (req.method() !== "GET" || req.frame() !== tab.mainFrame()) return req.abort();
          if (req.isNavigationRequest()) {
            if (!first || req.url() !== page.url.href) return req.abort();
            first = false;
            return req.respond({
              status: 200, body: page.document.body, contentType: "text/html; charset=utf-8",
              headers: { "content-security-policy": policy, "referrer-policy": "no-referrer" },
            });
          }
          const asset = await page.asset(req.url(), req.resourceType());
          if (!asset) return req.abort();
          return req.respond({ status: 200, body: asset.body, contentType: asset.type });
        }
        tab.on("request", req => {
          void serve(req).catch(() => req.abort().catch(() => {}));
        });
        await tab.goto(page.url.href, { waitUntil: "load", timeout: 10_000 });
        await tab.waitForSelector("h1", { visible: true, timeout: 1500 }).catch(() => {});
        await new Promise(resolve => setTimeout(resolve, 300));
        if (tab.url() !== page.url.href) throw new Error("Page navigation was blocked.");
        const client = await tab.createCDPSession();
        const { frameTree } = await client.send("Page.getFrameTree");
        const world = await client.send("Page.createIsolatedWorld", { frameId: frameTree.frame.id });
        const data = await client.send("Runtime.evaluate", {
          expression: inspectDocument, contextId: world.executionContextId, returnByValue: true,
        });
        if (data.exceptionDetails) throw new Error("Choose a public product page without account controls or private content.");
        const facts = extractedPage.parse(data.result.value);
        await tab.setJavaScriptEnabled(false);
        const area = facts.area!;
        const screenshot = await tab.screenshot({
          type: "jpeg", quality: 92, captureBeyondViewport: true,
          clip: { x: 0, y: 0, width: area.width, height: area.height },
        });
        return { facts, picture: await jpeg(screenshot, phone ? 390 : 1366) };
      } finally {
        await context.close();
      }
    }
    const desktop = await view(false);
    const phone = await view(true);
    const source: ExtractedPage = desktop.facts.headline ? desktop.facts : phone.facts;
    const site = { ...collectFacts(source, page.url), tour: matchViews(desktop.facts, phone.facts) };
    const art = await browser.newPage();
    await art.setOfflineMode(true);
    const logo = await illustration(art, page, source.logos, 192);
    const share = await illustration(art, page, [source.share], 900);
    signal.throwIfAborted();
    return siteSnapshot.parse({ site, images: { desktop: desktop.picture, phone: phone.picture, logo, share } });
  } finally {
    signal.removeEventListener("abort", stop);
    await browser.close();
  }
}

export async function captureSite(input: string, typedLocalUrl?: string, cancel?: AbortSignal) {
  const signal = AbortSignal.any([AbortSignal.timeout(32_000), ...(cancel ? [cancel] : [])]);
  return inspectSite(await readSitePage(input, signal, typedLocalUrl), signal);
}
