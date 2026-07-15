import { chromium } from "playwright";

const browser = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
const page = await browser.newPage();
const errors = [];
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(msg.text());
});
page.on("pageerror", (err) => errors.push(String(err)));

await page.goto("http://localhost:3000", { waitUntil: "networkidle" });
await page.waitForSelector("text=Nestly");
await page.screenshot({ path: "/tmp/nestly-1-initial.png" });

const chip = page.locator("button", { hasText: "modern condo in North Loop" });
await chip.click();

await page.waitForSelector("text=Showing:", { timeout: 15000 });
await page.waitForSelector("text=match", { timeout: 15000 });
await page.screenshot({ path: "/tmp/nestly-2-results.png", fullPage: true });

const cardCount = await page.locator("p", { hasText: "Perfect for" }).count().catch(() => 0);
const filterStripText = await page.locator("text=Showing:").locator("..").innerText().catch(() => "");
const matchLineText = await page.locator("text=match").first().locator("..").innerText().catch(() => "");

console.log("FILTER_STRIP:", filterStripText);
console.log("MATCH_LINE:", matchLineText);
console.log("CONSOLE_ERRORS:", JSON.stringify(errors));

await browser.close();
