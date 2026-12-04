import { chromium } from "@playwright/test";
import fs from "node:fs";

const phase = process.argv[2] === "after" ? "after" : "before";
const base = process.env.LINKR_URL ?? "http://localhost:8080/";
const sizes = [
  ["desktop", 1920, 1080],
  ["laptop", 1440, 900],
  ["tablet", 768, 1024],
  ["mobile", 390, 844],
  ["small", 320, 568],
];

const dir = `qa/${phase}`;
fs.mkdirSync(dir, { recursive: true });

const browser = await chromium.launch();
for (const [name, width, height] of sizes) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(base, { waitUntil: "networkidle" });
  await page.screenshot({ path: `${dir}/${name}.png`, fullPage: true });
  await page.close();
}
await browser.close();
console.log(`saved ${phase} screenshots to ${dir}`);
