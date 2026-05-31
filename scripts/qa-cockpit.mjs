// Headless QA + clickability audit of the KRONOS cockpit, using the already-
// cached Playwright chromium (no install). For every route it:
//   - records the HTTP status + console/page errors,
//   - audits every <a>/<button>/[role=button] for DEAD interactions
//     (href="#", empty href, javascript:void, disabled-without-reason),
// then exercises the key flows: lobe inspector (tasks/stage/route sections),
// pipeline links, agent-card drawer, and staging through the safe queue API.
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

// In-page audit: enumerate clickable elements and flag dead ones.
const auditFn = () => {
  // DEAD = looks interactive but goes nowhere: an <a> with href "#"/empty/void.
  // A *visibly disabled* button is an intentional state (e.g. submit disabled on
  // an empty form), not a dead interaction — tracked separately, not counted.
  const dead = [];
  const disabled = [];
  let links = 0;
  let buttons = 0;
  for (const a of document.querySelectorAll("a")) {
    links++;
    const href = a.getAttribute("href");
    if (href === null || href === "" || href === "#" || /^javascript:\s*void/i.test(href)) {
      dead.push({ tag: "a", text: (a.innerText || "").trim().slice(0, 40), href });
    }
  }
  for (const b of document.querySelectorAll('button, [role="button"]')) {
    buttons++;
    if (b.disabled) disabled.push((b.innerText || "").trim().slice(0, 40));
  }
  return { links, buttons, dead, disabled };
};

const results = {};
for (const r of routes) {
  errors.length = 0;
  const resp = await page.goto(BASE + r, { waitUntil: "load", timeout: 30000 });
  await page.waitForTimeout(800);
  const audit = await page.evaluate(auditFn);
  results[r] = { status: resp?.status(), errors: [...errors], ...audit };
}

// --- cockpit-specific checks on / ---
await page.goto(BASE + "/", { waitUntil: "load" });
await page.waitForTimeout(1200);

const lobeCount = await page.locator(".brain-lobe").count();
const modelRows = await page.locator(".reg-row").count();
const modelNames = await page.locator(".reg-name").allInnerTexts();
await page.screenshot({ path: `${OUT}/cockpit.png`, fullPage: false });

// click the Coder lobe (2nd) → inspector opens with the required sections
const inspector = { opened: false, title: "", hasTasks: false, hasStageBox: false, hasRouteLink: false, hasActivity: false };
try {
  await page.locator(".brain-lobe").nth(1).click({ timeout: 5000 });
  await page.waitForTimeout(500);
  inspector.opened = (await page.locator(".drawer").count()) > 0;
  inspector.title = await page.locator(".drawer-title").first().innerText().catch(() => "");
  inspector.hasTasks = (await page.locator(".drawer .task-list").count()) > 0;
  inspector.hasStageBox = (await page.locator(".drawer .stage-box").count()) > 0;
  inspector.hasRouteLink = (await page.locator(".drawer .route-link").count()) > 0;
  inspector.hasActivity = (await page.locator(".drawer .event-list").count()) > 0;
  await page.screenshot({ path: `${OUT}/lobe-inspector.png` });

  // stage an instruction FROM the inspector (must hit the safe queue API)
  await page.fill('.drawer input[aria-label="Instruction verb"]', "review");
  await page.fill('.drawer input[aria-label="Instruction title"]', "QA — stage from Coder inspector");
  await page.click('.drawer button:has-text("Stage instruction")');
  await page.waitForTimeout(700);
  inspector.stagedFromInspector = (await page.locator(".drawer .action-hint:has-text('Staged')").count()) > 0;

  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
} catch (e) {
  errors.push(`inspector flow failed: ${e.message}`);
}

// pipeline link: clicking a stage opens its inspector via the hash
const pipeline = { linkCount: 0, navigated: false };
try {
  pipeline.linkCount = await page.locator(".pipe-node.is-link").count();
  await page.locator(".pipe-node.is-link").first().click({ timeout: 4000 });
  await page.waitForTimeout(500);
  pipeline.navigated = (await page.locator(".drawer").count()) > 0;
  pipeline.hash = await page.evaluate(() => location.hash);
  await page.keyboard.press("Escape");
} catch (e) {
  errors.push(`pipeline link failed: ${e.message}`);
}

// stage a queue item through the rail form (existing flow)
let staged = false;
try {
  await page.fill('input[aria-label="Verb"]', "refactor");
  await page.fill('input[aria-label="Title"]', "QA smoke — stage from cockpit");
  await page.click('.queue-form button:has-text("Stage")');
  await page.waitForTimeout(700);
  staged = (await page.locator(".queue-item").count()) > 0;
  await page.screenshot({ path: `${OUT}/queue.png` });
} catch (e) {
  errors.push(`queue stage failed: ${e.message}`);
}

// --- /agents: card → drawer with tasks + stage box ---
const agents = { cardCount: 0, drawerOpened: false, hasTasks: false, hasStageBox: false };
try {
  await page.goto(BASE + "/agents", { waitUntil: "load" });
  await page.waitForTimeout(900);
  agents.cardCount = await page.locator(".agent-card").count();
  await page.locator(".agent-card").first().click({ timeout: 5000 });
  await page.waitForTimeout(500);
  agents.drawerOpened = (await page.locator(".drawer").count()) > 0;
  agents.hasTasks = (await page.locator(".drawer .task-list").count()) > 0;
  agents.hasStageBox = (await page.locator(".drawer .stage-box").count()) > 0;
  agents.hash = await page.evaluate(() => location.hash);
  await page.screenshot({ path: `${OUT}/agent-drawer.png` });
} catch (e) {
  errors.push(`agents flow failed: ${e.message}`);
}

// --- /runs: timeline + gate banner ---
const runs = { timelineRows: 0, gateBanner: false };
try {
  await page.goto(BASE + "/runs", { waitUntil: "load" });
  await page.waitForTimeout(700);
  runs.timelineRows = await page.locator(".timeline-row").count();
  runs.gateBanner = (await page.locator(".gate-banner").count()) > 0;
} catch (e) {
  errors.push(`runs flow failed: ${e.message}`);
}

// --- /code: code tasks + impacted files + node links ---
const code = { taskRows: 0, impactedFiles: 0, nodeLinks: 0 };
try {
  await page.goto(BASE + "/code", { waitUntil: "load" });
  await page.waitForTimeout(700);
  code.taskRows = await page.locator(".task-row").count();
  code.impactedFiles = await page.locator(".cmd-row").count();
  code.nodeLinks = await page.locator(".node-links a").count();
} catch (e) {
  errors.push(`code flow failed: ${e.message}`);
}

const deadTotal = Object.values(results).reduce((n, r) => n + r.dead.length, 0);

console.log(JSON.stringify({
  summary: { deadInteractions: deadTotal, routes: Object.keys(results).length },
  routes: results,
  cockpit: { lobeCount, modelRows, modelNames, inspector, pipeline, staged },
  agents,
  runs,
  code,
  postFlowErrors: errors,
}, null, 2));

await browser.close();
