import { chromium } from "/workspaces/FluixIDE/node_modules/playwright/index.mjs";

const BASE = "http://localhost:3000";
const OUT = "/workspaces/FluixIDE/.smoke";
const failures = [];
const check = (name, condition, detail = "") => {
  if (condition) {
    console.log(`PASS ${name}${detail ? ` — ${detail}` : ""}`);
  } else {
    failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
    console.log(`FAIL ${name}${detail ? ` — ${detail}` : ""}`);
  }
};

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  colorScheme: "dark",
});
const page = await context.newPage();
const errors = [];
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(`[console] ${msg.text()}`);
});
page.on("pageerror", (err) => errors.push(`[pageerror] ${err.message}`));

try {
  // ---------------------------------------------------------------- dashboard
  await page.goto(BASE, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "New project" }).first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/01-dashboard-mobile.png`, fullPage: true });

  check("dashboard title", (await page.title()).length > 0, await page.title());
  const hero = (await page.locator("h1").first().textContent())?.trim();
  check("dashboard heading renders", Boolean(hero), hero);

  // ------------------------------------------------------------ create project
  await page.getByRole("button", { name: "New project" }).first().click();
  await page.locator("#project-name").waitFor();
  await page.locator("#project-name").fill("Smoke Test");
  await page.screenshot({ path: `${OUT}/02-new-project-dialog.png` });
  await page.getByRole("button", { name: "Create project" }).click();
  await page.waitForURL("**/workspace/**", { timeout: 20000 });
  await page.getByText("Smoke Test").first().waitFor({ timeout: 20000 });

  // ------------------------------------------------------- mobile: files view
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/03-workspace-mobile-files.png` });
  check("workspace url", /\/workspace\//.test(page.url()), page.url());
  check("file tree shows index.html", (await page.getByText("index.html").count()) > 0);

  // tap a file to open it, which switches to code view
  await page.getByText("index.html").first().click();

  // -------------------------------------------------------- mobile: code view
  await page.getByRole("tab", { name: "Code" }).click();
  await page.locator(".cm-editor").first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${OUT}/04-workspace-mobile-code.png` });

  await page.locator(".cm-content").first().click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type("\n<p>smoke test edit</p>");
  await page.waitForTimeout(150);
  const after = await page.locator(".cm-content").first().innerText();
  check("editor accepts typing", after.includes("smoke test edit"));

  // auto-save indicator
  await page.waitForTimeout(2000);
  const saved = await page.getByText("Saved", { exact: true }).count();
  check("autosave reaches saved state", saved > 0);

  // ---------------------------------------------------------- mobile: AI chat
  await page.getByRole("tab", { name: "AI" }).click();
  const input = page.getByLabel("Message the AI assistant");
  await input.waitFor({ timeout: 10000 });
  await input.fill("Add a footer note to this page");
  await page.screenshot({ path: `${OUT}/05-workspace-mobile-ai-empty.png` });
  await page.getByRole("button", { name: "Send message" }).click();

  const stop = page.getByRole("button", { name: "Stop response" });
  await stop.waitFor({ timeout: 15000 });
  await page.screenshot({ path: `${OUT}/06-workspace-mobile-ai-streaming.png` });
  await stop.waitFor({ state: "detached", timeout: 30000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/07-workspace-mobile-ai-response.png` });

  const acceptButtons = page.getByRole("button", { name: "Accept", exact: true });
  const acceptCount = await acceptButtons.count();
  check("AI response includes reviewable diff", acceptCount > 0, `${acceptCount} diff(s)`);

  if (acceptCount > 0) {
    await acceptButtons.first().click();
    await page.getByText("Changes applied").first().waitFor({ timeout: 10000 });
    check("diff acceptance applies edit", true);
    await page.screenshot({ path: `${OUT}/08-workspace-mobile-ai-accepted.png` });
  }

  // --------------------------------------------------------- mobile: run view
  await page.getByRole("tab", { name: "Run" }).click();
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${OUT}/09-workspace-mobile-run.png` });
  const previewFrame = page.frameLocator('iframe[title="Fluixide live preview"]');
  check("preview iframe mounted", (await page.locator("iframe").count()) > 0);
  const frameHeading = previewFrame.locator("h1");
  await frameHeading.waitFor({ timeout: 10000 });
  check("preview renders the HTML template", /Hello, Fluixide/.test(await frameHeading.innerText()));

  await previewFrame.locator("#tap").click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/10-workspace-mobile-run-console.png` });
  const bodyText = await page.locator("body").innerText();
  check("console panel present", /Console/i.test(bodyText));
  check(
    "preview console captures logs",
    /Tapped 1/.test(bodyText),
    bodyText.replace(/\n/g, " ").slice(0, 160),
  );

  // ------------------------------------------------------------- desktop shell
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/11-workspace-desktop.png` });

  check(
    "desktop sidebar rail visible",
    (await page.getByRole("tablist", { name: "Workspace panels" }).count()) > 0,
  );
  check(
    "desktop AI panel toggle visible",
    (await page.getByRole("button", { name: "Toggle AI assistant panel" }).count()) > 0,
  );

  // reopen AI panel on desktop and send a second message
  const desktopInput = page.getByLabel("Message the AI assistant");
  if ((await desktopInput.count()) === 0) {
    await page.getByRole("button", { name: "Toggle AI assistant panel" }).click();
  }
  await desktopInput.waitFor({ timeout: 10000 });
  await desktopInput.fill("Explain the project structure briefly");
  await page.getByRole("button", { name: "Send message" }).click();
  const stop2 = page.getByRole("button", { name: "Stop response" });
  await stop2.waitFor({ timeout: 15000 });
  await stop2.waitFor({ state: "detached", timeout: 30000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/12-workspace-desktop-ai.png` });

  // settings panel on desktop
  await page.getByRole("tab", { name: "Settings" }).first().click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/13-workspace-desktop-settings.png` });
  check("settings panel opens", (await page.getByText("AI model").count()) > 0);

  // dashboard has the created project
  await page.goto(BASE, { waitUntil: "domcontentloaded" });
  await page.getByText("Smoke Test").first().waitFor({ timeout: 15000 });
  await page.screenshot({ path: `${OUT}/14-dashboard-desktop.png`, fullPage: true });
} catch (error) {
  failures.push(`EXCEPTION ${error instanceof Error ? error.message : String(error)}`);
  console.log(error);
  await page.screenshot({ path: `${OUT}/99-failure.png`, fullPage: true }).catch(() => {});
}

const realErrors = errors.filter(
  (line) => !line.includes("favicon") && !line.includes("Download the React DevTools"),
);
console.log("\n--- browser errors ---");
console.log(realErrors.length ? realErrors.join("\n") : "(none)");
console.log("\n--- failures ---");
console.log(failures.length ? failures.join("\n") : "(none)");

await browser.close();
process.exit(failures.length > 0 || realErrors.length > 0 ? 1 : 0);
