const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const INDEX_PATH = path.resolve(__dirname, "..", "index.html");
const PAGE_URL = pathToFileURL(INDEX_PATH).href;
const EMAIL = "hello@narayan.example";
const THEME_KEY = "avefold-profile-theme";
const SKILLS = ["Frontend engineering", "Backend & APIs", "Test automation"];
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

test.use({ permissions: ["clipboard-read", "clipboard-write"] });

test.beforeEach(async ({ page }) => {
  page.runtimeErrors = [];
  page.httpRequests = [];
  page.on("pageerror", (error) => page.runtimeErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") {
      page.runtimeErrors.push(message.text());
    }
  });
  page.on("request", (request) => {
    if (/^https?:/i.test(request.url())) {
      page.httpRequests.push(request.url());
    }
  });
  await page.goto(PAGE_URL);
  await page.evaluate(() => document.fonts.ready);
});

test.afterEach(async ({ page }) => {
  expect(page.runtimeErrors).toEqual([]);
});

async function expectNoAxeViolations(page) {
  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  expect(results.violations).toEqual([]);
}

test("renders the profile, three skills, and embedded fonts from one offline file", async ({ page }) => {
  await expect(page).toHaveTitle("Narayan | Software Engineer");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Narayan");
  await expect(page.locator(".role")).toHaveText("Software Engineer");
  await expect(page.locator(".availability")).toContainText("Open to opportunities");
  await expect(page.locator(".skill h3")).toHaveText(SKILLS);
  await expect(page.locator(".skill")).toHaveCount(3);
  await expect(page.locator(".skill .tag-list li")).toHaveCount(9);
  await expect(page.getByRole("link", { name: /GitHub profile/ })).toHaveAttribute(
    "href",
    "https://github.com/Narayan201120"
  );

  const fonts = await page.evaluate(() => ({
    display: document.fonts.check('700 16px "Bricolage Grotesque"'),
    body: document.fonts.check('400 16px "Instrument Sans"'),
    loaded: [...document.fonts].filter((face) => face.status === "loaded").length,
  }));
  expect(fonts.display).toBe(true);
  expect(fonts.body).toBe(true);
  expect(fonts.loaded).toBeGreaterThanOrEqual(2);
  expect(page.httpRequests).toEqual([]);
});

test("toggles the theme, updates browser color metadata, and remembers the choice", async ({ page }) => {
  const root = page.locator("html");
  const toggle = page.getByRole("switch", { name: "Dark mode" });
  const panel = page.locator(".details-panel");

  await expect(root).toHaveAttribute("data-theme", "light");
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await expect(toggle).toHaveAttribute("title", "Switch to dark mode (T)");
  await expect(panel).toHaveCSS("background-color", "rgb(255, 255, 255)");

  await toggle.click();

  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await expect(toggle).toHaveAttribute("title", "Switch to light mode (T)");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#07111b");
  await expect.poll(() => panel.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(
    "rgb(15, 28, 41)"
  );
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), THEME_KEY)).toBe("dark");

  await page.reload();

  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await expect(panel).toHaveCSS("background-color", "rgb(15, 28, 41)");

  await page.locator("body").click({ position: { x: 5, y: 5 } });
  await page.keyboard.press("t");

  await expect(root).toHaveAttribute("data-theme", "light");
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#0c2b3c");
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), THEME_KEY)).toBe("light");
});

test("switches automatically when the OS theme changes, unless the visitor chose a theme", async ({ page }) => {
  const root = page.locator("html");

  await expect(root).toHaveAttribute("data-theme", "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("switch", { name: "Dark mode" })).toHaveAttribute("aria-checked", "true");

  await page.getByRole("switch", { name: "Dark mode" }).click();
  await expect(root).toHaveAttribute("data-theme", "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(root).toHaveAttribute("data-theme", "light");
});

test.describe("with a dark OS preference", () => {
  test.use({ colorScheme: "dark" });

  test("starts in dark mode on a first visit and keeps a manual light override after reload", async ({ page }) => {
    const root = page.locator("html");
    const toggle = page.getByRole("switch", { name: "Dark mode" });

    await expect(root).toHaveAttribute("data-theme", "dark");
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#07111b");
    await expect(page.locator(".details-panel")).toHaveCSS("background-color", "rgb(15, 28, 41)");

    await toggle.click();
    await expect(root).toHaveAttribute("data-theme", "light");
    await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), THEME_KEY)).toBe("light");

    await page.reload();
    await expect(root).toHaveAttribute("data-theme", "light");
    await expect(toggle).toHaveAttribute("aria-checked", "false");
  });
});

test("contact dialog manages focus, the T shortcut, Escape, and backdrop clicks", async ({ page }) => {
  const root = page.locator("html");
  const trigger = page.getByRole("button", { name: "Save contact" });
  const dialog = page.getByRole("dialog", { name: "Save my contact" });
  const downloadButton = page.getByRole("button", { name: "Download .vcf" });

  await trigger.focus();
  await page.keyboard.press("Enter");

  await expect(dialog).toBeVisible();
  await expect(downloadButton).toBeFocused();
  await expect(root).toHaveClass(/dialog-open/);
  await expect(page.locator("#contact-email")).toHaveText(EMAIL);
  await expect(page.locator("#contact-email")).toHaveAttribute("href", `mailto:${EMAIL}`);

  await page.keyboard.press("t");
  await expect(root).toHaveAttribute("data-theme", "light");

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(root).not.toHaveClass(/dialog-open/);

  await trigger.click();
  await expect(dialog).toBeVisible();
  await page.mouse.click(8, 8);
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  await trigger.click();
  await expect(dialog).toBeVisible();
  await page.getByRole("button", { name: "Close contact dialog" }).click();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("downloads a complete vCard for the profile", async ({ page }) => {
  await page.getByRole("button", { name: "Save contact" }).click();

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download .vcf" }).click(),
  ]);

  expect(download.suggestedFilename()).toBe("narayan-software-engineer.vcf");
  const stream = await download.createReadStream();
  expect(stream).not.toBeNull();
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }

  const expected = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    "N:;Narayan;;;",
    "FN:Narayan",
    "TITLE:Software Engineer",
    `EMAIL;TYPE=INTERNET:${EMAIL}`,
    "URL:https://github.com/Narayan201120",
    "NOTE:Frontend engineering, backend APIs, and test automation.",
    "END:VCARD",
    "",
  ].join("\r\n");

  expect(Buffer.concat(chunks).toString("utf8")).toBe(expected);
  await expect(page.locator("#contact-status")).toHaveText(
    "Contact file downloaded. Open it to add Narayan to your address book."
  );
});

test("copies the email from a local file and from an HTTP-served page", async ({ page }) => {
  await page.getByRole("button", { name: "Save contact" }).click();
  await page.getByRole("button", { name: "Copy email" }).click();
  await expect(page.locator("#contact-status")).toHaveText("Email copied to clipboard.");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(EMAIL);

  const server = http.createServer((request, response) => {
    if (request.url === "/" || request.url === "/index.html") {
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      response.end(fs.readFileSync(INDEX_PATH));
      return;
    }
    response.writeHead(404);
    response.end();
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  try {
    const { port } = server.address();
    await page.goto(`http://127.0.0.1:${port}/`);
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => navigator.clipboard.writeText("sentinel"));
    await page.getByRole("button", { name: "Save contact" }).click();
    await page.getByRole("button", { name: "Copy email" }).click();
    await expect(page.locator("#contact-status")).toHaveText("Email copied to clipboard.");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(EMAIL);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
});

test("stays within the viewport and keeps tap targets usable from desktop to small mobile", async ({ page }) => {
  const viewports = [
    { label: "desktop", width: 1440, height: 1000, stacked: false },
    { label: "compact desktop", width: 1024, height: 768, stacked: false },
    { label: "tablet", width: 768, height: 1024, stacked: true },
    { label: "mobile", width: 390, height: 844, stacked: true },
    { label: "small mobile", width: 320, height: 568, stacked: true },
  ];

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });

    const layout = await page.evaluate(() => {
      const toBox = (rect) => ({
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height,
      });
      const selectors = {
        card: ".profile-card",
        identity: ".identity-panel",
        details: ".details-panel",
      };
      const boxes = Object.fromEntries(
        Object.entries(selectors).map(([name, selector]) => [name, toBox(document.querySelector(selector).getBoundingClientRect())])
      );
      const controls = [...document.querySelectorAll(".theme-toggle, .identity-actions .btn")].map((element) => ({
        label: element.id || element.textContent.trim(),
        ...toBox(element.getBoundingClientRect()),
      }));
      const clipped = [
        ...document.querySelectorAll(
          ".profile-card h1, .profile-card h2, .profile-card h3, .profile-card p, .skill, .tag-list, .identity-actions"
        ),
      ]
        .filter((element) => element.scrollWidth > element.clientWidth + 1)
        .map((element) => element.className || element.tagName);

      return { viewportWidth: window.innerWidth, documentWidth: document.documentElement.scrollWidth, ...boxes, controls, clipped };
    });

    expect(layout.documentWidth, `${viewport.label}: horizontal overflow`).toBeLessThanOrEqual(layout.viewportWidth);
    expect(layout.card.left, `${viewport.label}: card left edge`).toBeGreaterThanOrEqual(0);
    expect(layout.card.right, `${viewport.label}: card right edge`).toBeLessThanOrEqual(viewport.width);
    expect(layout.clipped, `${viewport.label}: clipped text`).toEqual([]);

    if (viewport.stacked) {
      expect(layout.identity.bottom, `${viewport.label}: panels stacked`).toBeLessThanOrEqual(layout.details.top + 0.5);
    } else {
      expect(layout.identity.right, `${viewport.label}: panels side by side`).toBeLessThanOrEqual(layout.details.left + 0.5);
      expect(Math.abs(layout.identity.top - layout.details.top), `${viewport.label}: panel tops aligned`).toBeLessThan(1);
    }

    for (const control of layout.controls) {
      expect(control.left, `${viewport.label}: ${control.label} left edge`).toBeGreaterThanOrEqual(0);
      expect(control.right, `${viewport.label}: ${control.label} right edge`).toBeLessThanOrEqual(viewport.width);
      expect(control.width, `${viewport.label}: ${control.label} target width`).toBeGreaterThanOrEqual(44);
      expect(control.height, `${viewport.label}: ${control.label} target height`).toBeGreaterThanOrEqual(44);
    }
  }
});

test("passes automated accessibility checks across light, dark, mobile, and dialog states", async ({ page }) => {
  await expectNoAxeViolations(page);

  await page.getByRole("switch", { name: "Dark mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.waitForTimeout(350);
  await expectNoAxeViolations(page);

  await page.getByRole("button", { name: "Save contact" }).click();
  await expect(page.getByRole("dialog", { name: "Save my contact" })).toBeVisible();
  await page.waitForTimeout(300);
  await expectNoAxeViolations(page);

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Save my contact" })).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("switch", { name: "Dark mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.waitForTimeout(350);
  await expectNoAxeViolations(page);
});
