import { z } from "zod";
import { siteFacts, type SiteFacts } from "@/series/site-promo";
import { siteRect, subject, type Tour } from "@/series/site-tour";

// Omit instructions and contact details both from the DOM image and from
// metadata. Filtering is defense in depth. Page strings never drive actions.
export const excludedCopy = /(?:ignore|disregard|override|forget|follow|reveal|repeat|obey)\b.{0,90}\b(?:instructions?|above|prior|previous|commands?|rules?|prompt|secrets?|system)|\b(?:system prompt|developer message|assistant:|chatgpt|as an ai|ai agent|language model|you are now|execute (?:this|the)|run (?:this|the) command|output only|api[_ -]?key|password|signed in as|log out|sign out)\b|[\w.+-]+@[\w.-]+\.\w+|(?:\+?\d[\s().-]*){8,}|\p{Cf}/iu;

const text = z.string().max(1000);
export const extractedPage = z.object({
  area: z.object({
    width: z.number().int().positive().max(1600),
    height: z.number().int().positive().max(2000),
    accent: z.string().max(80).optional(),
    items: z.array(z.object({ kind: subject, text: text, rect: siteRect })).max(32),
  }).optional(),
  name: text, headline: text, description: text, button: text,
  candidates: z.array(text).max(80), colors: z.array(text).max(5),
  logos: z.array(z.string().max(100_000)).max(3), share: z.string().max(2048),
});
export type ExtractedPage = z.infer<typeof extractedPage>;

export function matchViews(desktop: ExtractedPage, phone: ExtractedPage): Tour | undefined {
  if (!desktop.area || !phone.area) return;
  const targets: Tour["targets"] = [];
  for (const [view, area] of [["desktop", desktop.area], ["phone", phone.area]] as const) {
    for (const { text, kind, rect } of area.items) {
      if (excludedCopy.test(text) || text.length > 120) continue;
      const existing = targets.find(t => t.text === text && t.kind === kind);
      if (existing) existing[view] ??= rect;
      else if (targets.length < 32) targets.push({ kind, text, [view]: rect });
    }
  }
  if (!targets.length) return;
  const rgb = desktop.area.accent?.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
  return {
    phone: phone.area.height / phone.area.width, desktop: desktop.area.height / desktop.area.width,
    accent: rgb && Math.max(...rgb.slice(1).map(Number)) - Math.min(...rgb.slice(1).map(Number)) > 45
      ? "#" + rgb.slice(1).map(n => Number(n).toString(16).padStart(2, "0")).join("") : undefined,
    targets,
  };
}

export function collectFacts(page: ExtractedPage, url: URL): SiteFacts {
  const clean = (value: string) => {
    const line = value.replace(/\s+/g, " ").trim();
    return line && !excludedCopy.test(line) ? line : undefined;
  };
  const name = clean(page.name) ?? url.hostname;
  const headline = clean(page.headline);
  const button = clean(page.button);
  const first = (value?: string) => value?.match(/^.*?[.!?](?=\s|$)|^.+$/u)?.[0];
  const description = first(clean(page.description));
  const seen = new Set([name, headline, button, description]);
  const features: string[] = [];
  for (const candidate of page.candidates) {
    const sentence = first(clean(candidate));
    if (!sentence || seen.has(sentence) || sentence.length < 4 ||
      /^(?:log in|sign in|privacy|cookies?|terms|menu|copyright|accept all)\b/i.test(sentence) ||
      /^(?:features|key features|how it works|what we do|benefits|learn more|why us|pricing|faq)[.!?]?$/i.test(sentence)) continue;
    seen.add(sentence);
    features.push(sentence);
    if (features.length === 6) break;
  }
  const colors = new Set<string>();
  for (const value of page.colors) {
    const rgb = value.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
    const color = rgb ? "#" + rgb.slice(1).map(n => Number(n).toString(16).padStart(2, "0")).join("") : value;
    if (/^#[0-9a-f]{6}$/i.test(color)) colors.add(color.toLowerCase());
  }
  return siteFacts.parse({ url: url.href, name, headline, description, button, features, colors: [...colors].slice(0, 4) });
}

// Fixed program evaluated in a separate Chrome world. No page string is
// interpolated as executable code. Leave cookie choices and forms untouched.
export const inspectDocument = String.raw`(() => {
  const excluded = ${excludedCopy.toString()};
  const q = selector => document.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const meta = name => q('meta[name="'+name+'"],meta[property="'+name+'"]')?.content || "";
  const bounded = s => s && s.length <= 1000 ? s.trim() : "";
  const hide = el => el.style.setProperty("visibility","hidden","important");
  if (!document.body || q('input[type=password], [autocomplete="current-password"]') ||
      /\b(sign out|log out|signed in as)\b/i.test(document.body.innerText))
    throw Error("Private or login page");
  const style = document.createElement("style");
  style.textContent = "*,*::after,*::before{animation:none!important;transition:none!important;caret-color:transparent!important} input,textarea,select,[contenteditable],iframe,video,canvas,dialog,[role=dialog],[data-private],[class*=avatar i],[class*=testimonial i],[class*=profile i], [href^='mailto:'],[href^='tel:']{opacity:0!important}";
  document.head.appendChild(style);
  const nodes = all("body *");
  if (nodes.length > 18000) throw Error("Page too complex");
  for (const el of nodes) {
    if (el.matches("script,style,template,noscript")) continue;
    // Suppress the overlay for capture only. Never click a choice, change
    // browser storage or infer consent. Keep ordinary privacy articles.
    if (el.matches("div,section,aside,form,banner,[role=region],[role=alertdialog]")) {
      const label = [el.id, el.className, el.getAttribute("aria-label")].join(" ");
      const tagged = /(?:cookie|consent|analytics|tracking)[-_\s]*(?:notice|choice|banner|popup|dialog|prompt|consent|preferences|bar)|onetrust-banner|cookiebot/i.test(label);
      if (tagged || /^(fixed|sticky)$/.test(getComputedStyle(el).position)) {
        const copy = el.innerText || "";
        if (copy.length < 2500 && (tagged || (/(cookie|consent|tracking|analytics)/i.test(copy) &&
          el.querySelector("button,[role=button]")))) {
          el.style.setProperty("opacity","0","important");
          el.setAttribute("data-private","");
        }
      }
    }
    if ([...el.childNodes].some(n => n.nodeType === 3 && excluded.test(n.data)) ||
        excluded.test(el.getAttribute("alt") || "")) hide(el);
  }
  const visible = el => el && el.getClientRects().length &&
    !el.closest("nav,footer,aside,form,dialog,[role=dialog],[aria-hidden=true],[data-private],[class*=cookie i]") &&
    el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
  const words = el => visible(el) ? bounded(el.innerText || "") : "";
  const first = selector => all(selector).find(el => words(el));
  const title = first("h1,[role=heading][aria-level='1']");
  const btn = first("a[class*=cta i],button[class*=cta i],main a[role=button],main button") ||
    first("main a[href]") || first("button,a[href]");
  const description = meta("description") || meta("og:description") || words(first("main p,article p")) || words(first("p"));
  const siteName = meta("og:site_name") || meta("application-name") || document.title.split(/\s+[|–—-]\s+/)[0];
  const vector = q("header svg[class*=logo i],svg[aria-label*=logo i]");
  const logos = [q("header img[alt*=logo i],img[class*=logo i],img[alt*=logo i]")?.src,
    vector && "data:image/svg+xml,"+encodeURIComponent(new XMLSerializer().serializeToString(vector)),
    q("link[rel~=icon]")?.href, q("link[rel=apple-touch-icon]")?.href].filter(v => v && v.length <= 100000).slice(0,3);
  const colors = [meta("theme-color"),btn && getComputedStyle(btn).backgroundColor,
    title && getComputedStyle(title).color,getComputedStyle(document.body).backgroundColor].filter(Boolean);
  const region = q("main") || document.body;
  const candidates = [...region.querySelectorAll("h2,h3,h4,li,p,[data-feature]")].map(words).filter(Boolean).slice(0,80);
  // Mobile Chrome can use a much larger layout viewport on pages without
  // a viewport meta tag. Bound the capture and its coordinates together.
  const width = Math.min(innerWidth, 1600);
  const height = Math.min(2000, Math.max(innerHeight, Math.min(document.documentElement.scrollHeight, width < 700 ? 1680 : 1440)));
  const items = [];
  const put = (kind, el, raw) => {
    if (!el || !el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) ||
      el.closest("form,dialog,aside,footer,[data-private],[aria-hidden=true]")) return;
    const text = (raw || "").replace(/\s+/g," ").trim();
    const box = el.getBoundingClientRect();
    if (text.length < 2 || text.length > 120 || excluded.test(text) || !box.width || !box.height ||
      box.x < -1 || box.y < -1 || box.right > width + 1 || box.bottom > height + 1 ||
      items.some(t => t.kind === kind && t.text === text) || items.length >= 32) return;
    const rect = [box.x/width,box.y/height,box.width/width,box.height/height]
      .map(v => Math.max(0,Math.min(1,Number(v.toFixed(5)))));
    items.push({kind,text,rect});
  };
  put("heading",title,words(title));
  const example = region.querySelector("figure:has(img),[data-comparison]");
  if (example) {
    for (const img of example.querySelectorAll("img")) {
      const panel = img.parentElement;
      const label = panel.innerText.trim();
      if (/^(before|original)\b/i.test(label)) put("before",panel,label);
      if (/^(after|result)\b/i.test(label)) put("after",panel,label);
    }
    const caption = example.querySelector("figcaption");
    if (caption) {
      for (const child of caption.childNodes) {
        if (child.nodeType === 3) {
          for (const sentence of child.data.split(/(?<=[.!?])\s+/)) put("detail",caption,sentence);
        } else if (child.nodeType === 1 && child.matches("span,strong,b")) put("result",child,child.innerText);
      }
    }
  }
  for (const control of [...region.querySelectorAll("a[href],button")].slice(0,18)) {
    if (control.closest("figure,form")) continue;
    const rows = control.innerText.split(/\n+/).map(s=>s.trim()).filter(Boolean);
    const leaves = [...control.querySelectorAll("span:not(:has(span)),strong")].map(e=>e.innerText?.trim()).filter(Boolean);
    if (leaves.length >= 2 || rows.length >= 2) {
      const labels = leaves.length >= 2 ? leaves : rows;
      put("tool",control,labels[0]);
      if (/\b(limit|problem|without|under|over|need|too|stuck)\b/i.test(labels[1])) put("problem",control,labels[1]);
    } else if (rows[0]) {
      put(/^(browse|try|start|get|open|see|explore|download|join|sign up)\b/i.test(rows[0]) ? "action" : "tool",control,rows[0]);
    }
  }
  for (const el of region.querySelectorAll("li,[data-feature],h2,h3,p")) {
    if (!el.querySelector("a,button")) put("feature",el,words(el));
  }
  const emphasis = title?.querySelector("em,strong,mark,span");
  const accent = emphasis ? getComputedStyle(emphasis).color : btn && getComputedStyle(btn).backgroundColor;
  return {name:bounded(siteName),headline:words(title),description:bounded(description),
    button:words(btn),candidates,colors,logos,area:{width,height,items,accent},share:meta("og:image")||meta("twitter:image")||""};
})()`;
