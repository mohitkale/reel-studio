/** Draw each 1200 x 630 link preview from locally committed film posters. */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const images = [
  { file: "og", title: "Make your<br>story <em>move.</em>", text: "Cartoons, shorts and podcasts.<br>Free, open source and local.", posters: ["they-need-the-box", "special-delivery"] },
  { file: "og-showcase", title: "See what you<br>can <em>make.</em>", text: "Play a cartoon, a dance<br>or a short film.", posters: ["special-delivery", "one-more-turn"] },
  { file: "og-gallery", title: "Give it your<br><em>own spin.</em>", text: "Remix a film or try a line<br>in your browser.", posters: ["extra-foam-cast", "what-did-i-miss"] },
  { file: "og-mcp", title: "Start with a<br><em>sentence.</em>", text: "Write with your AI agent.<br>Make the film locally.", posters: ["double-coffee", "special-delivery"] },
];

function imagePage({ title, text, posters }: typeof images[number]) {
  const frames = posters.map(name => {
    const file = path.resolve("site/assets", name + ".webp");
    return `<img src="data:image/webp;base64,${readFileSync(file).toString("base64")}">`;
  });
  return `<!doctype html><meta charset="utf-8"><style>
body{margin:0;width:1200px;height:630px;background:#211932;color:#fff8e7;font-family:"Helvetica Neue",Helvetica,Arial,sans-serif;overflow:hidden}
main{position:absolute;top:84px;left:62px}
h1{font:bold 82px/1.04 Georgia,serif;letter-spacing:-4px;margin:51px 0 32px}
em{color:#ffda61}
p{font-size:29px;line-height:1.35;margin:0;color:#ffe5ee}
b{font-size:37px;letter-spacing:-1px}
span{color:#83eed9;margin-right:10px}
img{position:absolute;top:52px;right:96px;width:474px;border:9px solid #ffdf76;border-radius:26px;box-shadow:0 16px 32px #140b2655;transform:rotate(-6deg)}
img+img{top:296px;right:46px;transform:rotate(5deg);border-color:#98efdb}
</style>
<main><b><span>✦</span>Reel Studio</b><h1>${title}</h1><p>${text}</p></main>
${frames.join("")}`;
}

async function main(): Promise<void> {
  const browser = await chromium.launch({channel: process.env.E2E_BROWSER ?? "chrome"});
  try {
    const page = await browser.newPage({viewport: {width: 1200, height: 630}});
    for (const image of images) {
      await page.setContent(imagePage(image));
      writeFileSync(path.resolve("site/assets", image.file + ".png"), await page.screenshot());
    }
  } finally {
    await browser.close();
  }
}
main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
