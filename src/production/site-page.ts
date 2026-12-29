import { assertPublicArticleUrl, defaultResolveHost, requestSiteResource } from "./source-ingestion";

export function landingUrl(raw: string) {
  const url = new URL(raw);
  if (!/^https?:$/.test(url.protocol) || url.username || url.password ||
    url.search || url.hash || url.href.length > 512 || url.href.includes("@"))
    throw new Error("Enter a public HTTP(S) landing page without credentials, query or fragment.");
  return url;
}

export function isLoopback(url: URL) {
  return ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}

export type Resource = { body: Buffer; type: string };
export type SitePage = {
  url: URL; document: Resource;
  asset: (address: string, kind: string) => Promise<Resource | undefined>;
};

export async function readSitePage(
  input: string,
  signal: AbortSignal,
  typedLocalUrl?: string,
  transport = requestSiteResource,
  resolve = defaultResolveHost,
): Promise<SitePage> {
  let url = landingUrl(input);
  let document: Resource;
  for (let hop = 0; ; hop++) {
    const local = isLoopback(url);
    if (local) {
      if (hop || typedLocalUrl !== input || !/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(input))
        throw new Error("Loopback is allowed only for the exact address entered by the owner.");
    } else await assertPublicArticleUrl(url.href, resolve, signal);
    const response = await transport(url, "text/html", signal, local ? input : undefined);
    if (response.status >= 300 && response.status < 400) {
      const next = response.headers.get("location");
      if (local || !next || hop >= 4) throw new Error("Refused landing page redirect.");
      url = landingUrl(new URL(next, url).href);
      continue;
    }
    if (!response.ok || !response.body || !/^text\/html\b/i.test(response.headers.get("content-type") ?? ""))
      throw new Error("Use a public HTML page that does not require signing in.");
    document = { body: Buffer.from(await response.arrayBuffer()), type: "text/html" };
    break;
  }

  const cache = new Map<string, Promise<Resource | undefined>>();
  let bytes = 0;
  const asset = async (address: string, kind: string) => {
    // Page scripts cannot turn Chrome into an authenticated client, reach a
    // private server, open another document or follow a resource redirect.
    if (isLoopback(url) || signal.aborted || address.length > 2048) return;
    const target = new URL(address, url);
    if (target.origin !== url.origin && kind !== "image" && kind !== "font") return;
    const types: Record<string, RegExp> = {
      script: /^(application|text)\/(x-)?(java|ecma)script$/,
      stylesheet: /^text\/css$/,
      image: /^image\/(png|jpe?g|webp|gif|avif|x-icon|vnd\.microsoft\.icon|svg\+xml)$/,
      font: /^font\/(woff2?|ttf|otf)$/,
    };
    const allowed = types[kind];
    if (!allowed) return;
    const key = kind + ":" + target.href;
    if (cache.has(key)) return cache.get(key);
    if (cache.size >= 48 || bytes >= 8_000_000) return;
    const pending = (async () => {
      await assertPublicArticleUrl(target.href, resolve, signal);
      const result = await transport(target, "*/*", signal);
      const type = result.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
      if (!result.ok || !type || !allowed.test(type)) return;
      const body = Buffer.from(await result.arrayBuffer());
      bytes += body.length;
      if (bytes <= 8_000_000) return { body, type };
    })().catch(() => undefined);
    cache.set(key, pending);
    return pending;
  };
  return { url, document, asset };
}
