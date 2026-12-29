import { isPublicIpAddress } from "@/lib/public-address";
import { lookup } from "node:dns/promises";
import { isIP, type LookupFunction } from "node:net";
import http from "node:http";
import https from "node:https";
import { abortable } from "@/lib/deadline-fetch";

const MAX_SOURCE_BYTES = 1_000_000;
const MAX_FETCHED_SOURCE_CHARS = 50_000;
const MAX_REDIRECTS = 4;

type Address = { address: string; family: number };
type ResolveHost = (hostname: string) => Promise<Address[]>;
type FetchPage = (url: string, signal?: AbortSignal) => Promise<Response>;

export interface IngestedArticle {
  url: string;
  title?: string;
  text: string;
}

/** Retained export for article callers; literal policy is shared with media. */
export const isPublicAddress = isPublicIpAddress;

export async function defaultResolveHost(hostname: string): Promise<Address[]> {
  const result = await lookup(hostname, { all: true, verbatim: true });
  return result.map(({ address, family }) => ({ address, family }));
}

function requestedFamily(value: number | "IPv4" | "IPv6" | undefined) {
  if (value === 4 || value === "IPv4") return 4;
  if (value === 6 || value === "IPv6") return 6;
  return 0;
}

/**
 * Pin an outbound request to DNS answers that passed the public-address check.
 * Node 20+ may request every address for automatic IPv4/IPv6 selection, so the
 * callback must preserve the `options.all` result shape.
 */
export function createPublicLookup(resolveHost: ResolveHost): LookupFunction {
  return (hostname, options, callback) => {
    void resolveHost(hostname)
      .then((addresses) => {
        if (
          !addresses.length ||
          addresses.some(({ address }) => !isPublicAddress(address))
        ) {
          callback(
            new Error("Local and private network URLs are not allowed"),
            options.all ? [] : "",
            0,
          );
          return;
        }

        const family = requestedFamily(options.family);
        const eligible = family
          ? addresses.filter((address) => address.family === family)
          : addresses;
        if (!eligible.length) {
          callback(
            new Error("Public hostname has no address in the requested family"),
            options.all ? [] : "",
            0,
          );
          return;
        }

        if (options.all) {
          callback(null, eligible);
          return;
        }
        const selected = eligible[0]!;
        callback(null, selected.address, selected.family);
      })
      .catch((error: unknown) =>
        callback(
          error instanceof Error ? error : new Error("DNS lookup failed"),
          options.all ? [] : "",
          0,
        ),
      );
  };
}

/** Connect only through a DNS answer that passed the public-address check. */
async function requestPublicPage(
  value: string,
  resolveHost: ResolveHost,
  signal?: AbortSignal,
  site?: { accept: string; localHost?: string },
): Promise<Response> {
  const url = new URL(value);
  const transport = url.protocol === "https:" ? https : http;
  return new Promise<Response>((resolve, reject) => {
    const request = transport.request(
      url,
      {
        method: "GET",
        signal,
        headers: {
          Accept: site?.accept ?? "text/html,text/plain;q=0.9",
          ...(site?.localHost && { Host: site.localHost }),
          "Accept-Encoding": "identity",
          "User-Agent": site ? "Reel-Studio site-import" : "Reel-Studio/0.3 article-import",
        },
        lookup: createPublicLookup(resolveHost),
      },
      (incoming) => {
        const chunks: Buffer[] = [];
        let size = 0;
        incoming.on("data", (chunk: Buffer) => {
          size += chunk.byteLength;
          if (size > MAX_SOURCE_BYTES) {
            request.destroy(new Error(site ? "Page or resource exceeds 1 MB" : "Article is too large to import"));
            return;
          }
          chunks.push(chunk);
        });
        incoming.on("end", () => {
          const status = incoming.statusCode ?? 500;
          if (status < 200 || status > 599) {
            reject(new Error("Invalid HTTP response"));
            return;
          }
          const headers = new Headers();
          for (const [name, raw] of Object.entries(incoming.headers)) {
            for (const item of Array.isArray(raw) ? raw : raw ? [raw] : []) {
              headers.append(name, String(item));
            }
          }
          resolve(
            new Response([204, 205, 304].includes(status) ? null : Buffer.concat(chunks), {
              status,
              headers,
            }),
          );
        });
        incoming.on("error", reject);
      },
    );
    request.setTimeout(10_000, () =>
      request.destroy(new Error("Article request timed out")),
    );
    request.on("error", reject);
    request.end();
  });
}

/** A single GET. Only the explicitly typed initial page may use loopback.
 * Supplying a hostname from the page can never enable that exception. */
export async function requestSiteResource(
  url: URL, accept: string, signal: AbortSignal, typedLocalUrl?: string,
): Promise<Response> {
  if (typedLocalUrl && new URL(typedLocalUrl).href === url.href &&
      /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(typedLocalUrl) &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
      !url.username && !url.password && !url.search && !url.hash) {
    const direct = new URL(url.href);
    if (direct.hostname === "localhost") direct.hostname = "127.0.0.1";
    return requestPublicPage(direct.href, defaultResolveHost, signal, { accept, localHost: url.host });
  }
  await assertPublicArticleUrl(url.href, defaultResolveHost, signal);
  return requestPublicPage(url.href, defaultResolveHost, signal, { accept });
}

export async function assertPublicArticleUrl(
  value: string,
  resolveHost: ResolveHost = defaultResolveHost,
  signal?: AbortSignal,
): Promise<URL> {
  signal?.throwIfAborted();
  const url = new URL(value);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Article URLs must use HTTP or HTTPS");
  }
  if (url.username || url.password) {
    throw new Error("Article URLs cannot contain credentials");
  }
  if (url.port && url.port !== "80" && url.port !== "443") {
    throw new Error("Article URLs must use a standard web port");
  }
  const hostname = url.hostname
    .toLowerCase()
    .replace(/^\[|\]$/g, "")
    .replace(/\.$/, "");
  if (
    !hostname ||
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local")
  ) {
    throw new Error("Local and private network URLs are not allowed");
  }

  const literalFamily = isIP(hostname);
  const addresses = literalFamily
    ? [{ address: hostname, family: literalFamily }]
    : await abortable(resolveHost(hostname), signal);
  if (
    !addresses.length ||
    addresses.some(({ address }) => !isPublicAddress(address))
  ) {
    throw new Error("Local and private network URLs are not allowed");
  }
  return url;
}

function decodeEntities(text: string): string {
  const named: Record<string, string> = {
    amp: "&",
    apos: "'",
    gt: ">",
    lt: "<",
    nbsp: " ",
    quot: '"',
  };
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === "#") {
      const hex = entity[1]?.toLowerCase() === "x";
      const code = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return named[entity.toLowerCase()] ?? match;
  });
}

function removeRepeatedSuffix(text: string): string {
  const anchorLength = 512;
  if (text.length < anchorLength * 2) return text;

  const anchorStart = text.length - anchorLength;
  const earlierAnchorStart = text.lastIndexOf(
    text.slice(anchorStart),
    anchorStart - anchorLength,
  );
  if (earlierAnchorStart < 0) return text;

  const repetitionDistance = anchorStart - earlierAnchorStart;
  if (repetitionDistance < anchorLength) return text;

  let repeatedSuffixStart = anchorStart;
  while (
    repeatedSuffixStart > repetitionDistance &&
    text[repeatedSuffixStart - 1] ===
      text[repeatedSuffixStart - repetitionDistance - 1]
  ) {
    repeatedSuffixStart -= 1;
  }

  return text.slice(0, repeatedSuffixStart).trim();
}

function cleanXArticleText(text: string): string {
  const lines = text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  // X article pages render the useful body after the author's standalone
  // handle. Everything before it is title/navigation chrome.
  const handleIndex = lines.findIndex((line) =>
    /^@[A-Za-z0-9_]{1,30}$/.test(line),
  );
  const start = handleIndex >= 0 ? handleIndex + 1 : 0;
  const end = lines.findIndex(
    (line, index) =>
      index >= start &&
      (/^Log in or sign up for X$/i.test(line) ||
        /^Relevant people$/i.test(line) ||
        /^\d{1,2}:\d{2}\s*[AP]M\s*·.+·\s*[\d,.]+$/i.test(line)),
  );
  const article = lines
    .slice(start, end >= 0 ? end : undefined)
    // X can concatenate an image caption with the opening word of adjacent
    // article copy (for example, "… Jev Jev is …"). That fragment is page
    // presentation text, not authored narration.
    .filter((line) => !/\b([A-Za-z][\w'-]*)\s+\1\b/i.test(line));
  return article.join("\n").trim();
}

function cleanExtractedText(text: string, url: URL): string {
  const hostname = url.hostname.toLowerCase().replace(/^www\./, "");
  if (hostname === "x.com" || hostname === "twitter.com") {
    const cleaned = cleanXArticleText(text);
    if (cleaned.length >= 20) return cleaned;
  }
  return text;
}

function isGitHubRepositoryRoot(url: URL): boolean {
  const hostname = url.hostname.toLowerCase().replace(/^www\./, "");
  const segments = url.pathname.split("/").filter(Boolean);
  return hostname === "github.com" && segments.length === 2;
}

function selectGitHubOverviewHtml(readme: string): string {
  const headings = Array.from(readme.matchAll(/<h2\b[^>]*>[\s\S]*?<\/h2>/gi));
  if (!headings.length) return readme;

  const selected = [readme.slice(0, headings[0]!.index)];
  const usefulHeading =
    /\b(?:about|benefits?|capabilities|example outputs?|features?|from .+ to .+|highlights?|how it works|local vs|overview|use cases?|video engines?|what you get|who is this for|why)\b/i;
  for (const [index, heading] of headings.entries()) {
    const title = htmlToText(heading[0]).text;
    if (!usefulHeading.test(title)) continue;
    const start = heading.index;
    const end = headings[index + 1]?.index ?? readme.length;
    selected.push(readme.slice(start, end));
  }

  return selected.length > 1 ? selected.join("\n") : readme;
}

function moveGitHubCallToActionLast(text: string): string {
  const lines = text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((line) => (line.match(/·/g)?.length ?? 0) < 2);
  const callsToAction = lines.filter((line) =>
    /\bstar (?:this|the) (?:repo|repository)\b/i.test(line),
  );
  if (!callsToAction.length) return text;
  return [
    ...lines.filter((line) => !callsToAction.includes(line)),
    ...callsToAction,
  ].join("\n");
}

/**
 * GitHub repository pages contain global navigation, file tables and footer
 * copy around the README. Feed only the rendered README to the planner so a
 * repository URL describes the project instead of GitHub itself.
 */
function extractGitHubReadme(html: string, url: URL): string | undefined {
  if (!isGitHubRepositoryRoot(url)) return undefined;
  const article = html.match(
    /<article\b[^>]*class=(?:"[^"]*\bmarkdown-body\b[^"]*"|'[^']*\bmarkdown-body\b[^']*')[^>]*>([\s\S]*?)<\/article>/i,
  )?.[1];
  if (!article) return undefined;
  const text = moveGitHubCallToActionLast(
    htmlToText(selectGitHubOverviewHtml(article)).text,
  );
  return text.length >= 20 ? text : undefined;
}

function htmlToText(html: string): { title?: string; text: string } {
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch?.[1]
    ? decodeEntities(titleMatch[1].replace(/<[^>]+>/g, " "))
        .replace(/\s+/g, " ")
        .trim()
    : undefined;
  const text = removeRepeatedSuffix(
    decodeEntities(
      html
        .replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, " ")
        .replace(
          /<(script|style|noscript|svg|canvas)\b[^>]*>[\s\S]*?<\/\1>/gi,
          " ",
        )
        .replace(/<br\s*\/?\s*>/gi, "\n")
        .replace(
          /<\/(p|div|article|section|main|h[1-6]|li|blockquote)>/gi,
          "\n",
        )
        .replace(/<[^>]+>/g, " "),
    )
      .replace(/[\t\r ]+/g, " ")
      .replace(/ *\n */g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
  );
  return { title, text };
}

async function readBoundedBody(
  response: Response,
  signal?: AbortSignal,
): Promise<string> {
  const declared = Number(response.headers.get("content-length") ?? "0");
  if (declared > MAX_SOURCE_BYTES) {
    void response.body?.cancel().catch(() => {});
    throw new Error("Article is too large to import");
  }
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  let complete = false;
  try {
    while (true) {
      const { done, value } = await abortable(reader.read(), signal);
      if (done) {
        complete = true;
        break;
      }
      size += value.byteLength;
      if (size > MAX_SOURCE_BYTES) {
        await reader.cancel();
        throw new Error("Article is too large to import");
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return new TextDecoder().decode(bytes);
  } finally {
    if (complete) reader.releaseLock();
    else void reader.cancel().catch(() => {});
  }
}

/** Fetch public article text with bounded redirects and response size. */
export async function ingestPublicArticle(
  input: string,
  dependencies: {
    resolveHost?: ResolveHost;
    fetchPage?: FetchPage;
    signal?: AbortSignal;
  } = {},
): Promise<IngestedArticle> {
  const resolveHost = dependencies.resolveHost ?? defaultResolveHost;
  const fetchPage =
    dependencies.fetchPage ??
    ((url, signal) => requestPublicPage(url, resolveHost, signal));
  const signal = dependencies.signal;

  let current = await assertPublicArticleUrl(input, resolveHost, signal);
  for (let redirect = 0; redirect <= MAX_REDIRECTS; redirect += 1) {
    signal?.throwIfAborted();
    const pendingPage = fetchPage(current.href, signal);
    void pendingPage.then(
      (response) => {
        if (signal?.aborted) void response.body?.cancel().catch(() => {});
      },
      () => {},
    );
    const response = await abortable(pendingPage, signal);
    if (response.status >= 300 && response.status < 400) {
      void response.body?.cancel().catch(() => {});
      const location = response.headers.get("location");
      if (!location || redirect === MAX_REDIRECTS) {
        throw new Error("Article redirected too many times");
      }
      current = await assertPublicArticleUrl(
        new URL(location, current).href,
        resolveHost,
        signal,
      );
      continue;
    }
    if (!response.ok) {
      void response.body?.cancel().catch(() => {});
      throw new Error(`Article could not be fetched (HTTP ${response.status})`);
    }
    const contentType =
      response.headers.get("content-type")?.toLowerCase() ?? "";
    if (
      !contentType.includes("text/html") &&
      !contentType.includes("text/plain")
    ) {
      void response.body?.cancel().catch(() => {});
      throw new Error("URL must return an HTML article or plain text");
    }
    const body = await readBoundedBody(response, signal);
    const extracted = contentType.includes("text/html")
      ? htmlToText(body)
      : { text: body.trim(), title: undefined };
    const focusedText = contentType.includes("text/html")
      ? extractGitHubReadme(body, current)
      : undefined;
    const cleanedText = cleanExtractedText(
      focusedText ?? extracted.text,
      current,
    );
    if (cleanedText.length < 20) {
      throw new Error("The page did not contain enough readable text");
    }
    if (cleanedText.length > MAX_FETCHED_SOURCE_CHARS) {
      throw new Error(
        `Article contains more than ${MAX_FETCHED_SOURCE_CHARS.toLocaleString()} readable characters; paste the section you want to produce`,
      );
    }
    return {
      url: current.href,
      title: extracted.title?.slice(0, 160),
      text: cleanedText,
    };
  }
  throw new Error("Article redirected too many times");
}
