// Headless QA of the KRONOS cockpit using the already-cached Playwright
// chromium (no install). Loads each route, records console errors, exercises a
// lobe click + queue stage, and screenshots the cockpit.
import pw from "/Users/parthsingh/.npm/_npx/9833c18b2d85bc59/node_modules/playwright-core/index.js";
const { chromium } = pw;

const EXEC =
  "/Users/parthsingh/Library/Caches/ms-playwright/chromium-1223/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const BASE = process.env.BASE ?? "http://127.0.0.1:3007";
const OUT = "docs/kronos";

const routes = ["/", "/agents", "/memory", "/runs", "/code", "/observer", "/settings", "/system"];

const browser = await chromium.launch({ executablePath: EXEC, headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
const errors = [];
page.on("console", (m) => {
  if (m.type() === "error") errors.push(`[console] ${m.text()}`);
});
page.on("pageerror", (e) => errors.push(`[pageerror] ${e.message}`));

const results = {};
for (const r of routes) {
  errors.length = 0;
  const resp = await page.goto(BASE + r, { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForTimeout(800);
  results[r] = { status: resp?.status(), errors: [...errors] };
}

// --- cockpit-specific checks on / ---
await page.goto(BASE + "/", { waitUntil: "networkidle" });
await page.waitForTimeout(1200);

const lobeCount = await page.locator(".brain-lobe").count();
const modelRows = await page.locator(".reg-row").count();
const modelNames = await page.locator(".reg-name").allInnerTexts();
await page.screenshot({ path: `${OUT}/cockpit.png`, fullPage: false });

// click the Coder lobe (2nd) → inspector opens
let drawerOpened = false;
let drawerTitle = "";
try {
  await page.locator(".brain-lobe").nth(1).click({ timeout: 5000 });
  await page.waitForTimeout(500);
  drawerOpened = (await page.locator(".drawer").count()) > 0;
  drawerTitle = await page.locator(".drawer-title").first().innerText().catch(() => "");
  await page.screenshot({ path: `${OUT}/lobe-inspector.png` });
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
} catch (e) {
  errors.push(`lobe click failed: ${e.message}`);
}

// stage a queue item through the form
let staged = false;
try {
  await page.fill('input[aria-label="Verb"]', "refactor");
  await page.fill('input[aria-label="Title"]', "QA smoke — stage from cockpit");
  await page.click('button:has-text("Stage")');
  await page.waitForTimeout(700);
  staged = (await page.locator(".queue-item").count()) > 0;
  await page.screenshot({ path: `${OUT}/queue.png` });
} catch (e) {
  errors.push(`queue stage failed: ${e.message}`);
}

console.log(JSON.stringify({
  routes: results,
  cockpit: { lobeCount, modelRows, modelNames, drawerOpened, drawerTitle, staged, postClickErrors: errors },
}, null, 2));

await browser.close();
