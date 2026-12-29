/**
 * `npm run site:og`: draws `site/assets/og.png` (1200 x 630), the picture that
 * shows when a link to the website is shared. It uses the two live Storytime posters. The result is committed.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { chromium } from "@playwright/test";

const posters = ["they-need-the-box", "special-delivery"].map((name) => {
  const file = path.resolve("site/assets", `${name}.webp`);
  return `data:image/webp;base64,${readFileSync(file).toString("base64")}`;
});

const html = `<!doctype html><meta charset="utf-8"><style>
body{margin:0;width:1200px;height:630px;background:radial-gradient(ellipse at 90% 45%,#603b8c,transparent 58%),#261939;color:#fff8e7;font-family:"Helvetica Neue",Helvetica,Arial,sans-serif;overflow:hidden}
.t{position:absolute;top:90px;left:68px}
h1{font: bold 91px/1.02 Georgia,serif;letter-spacing:-4px;margin:48px 0 30px}
em{color:#ffda61}
p{font-size:29px;line-height:1.35;margin:0;color:#ffe5ee}
.b{font-weight:800;font-size:37px;letter-spacing:-1px}
.b span{display:inline-block;color:#83eed9;margin-right:10px}
.v img{position:absolute;top:54px;right:116px;width:474px;border:9px solid #ffdf76;border-radius:26px;box-shadow:0 16px 32px #140b2655;transform:rotate(-6deg)}
.v img+img{top:296px;right:46px;transform:rotate(5deg);border-color:#98efdb}
</style>
<div class="t"><div class="b"><span>✦</span>Reel Studio</div><h1>Make your<br>story <em>move.</em></h1><p>Cartoons, shorts and podcasts.<br>Free, open source and local.</p></div>
<div class="v">${posters.map((src) => `<img src="${src}" alt="">`).join("")}</div>`;

async function main(): Promise<void> {
  const browser = await chromium.launch({
    channel: process.env.E2E_BROWSER ?? "chrome",
  });
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
  });
  await page.setContent(html);
  writeFileSync(
    path.resolve("site/assets/og.png"),
    await page.screenshot({ type: "png" }),
  );
  await browser.close();
  console.log("Wrote site/assets/og.png");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
