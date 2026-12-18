const { chromium } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const ROOT = path.resolve(__dirname, "..");
const PAGE_URL = pathToFileURL(path.join(ROOT, "index.html")).href;
const OUT_DIR = path.join(ROOT, "docs");

async function openPage(browser, options) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  await page.goto(PAGE_URL);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(700);
  return { context, page };
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({
    channel: process.env.PW_CHANNEL || "chrome",
    headless: true,
  });

  try {
    const desktopLight = await openPage(browser, {
      viewport: { width: 1440, height: 1000 },
      colorScheme: "light",
    });
    await desktopLight.page.screenshot({ path: path.join(OUT_DIR, "preview-light.png") });
    await desktopLight.context.close();

    const desktopDark = await openPage(browser, {
      viewport: { width: 1440, height: 1000 },
      colorScheme: "dark",
    });
    await desktopDark.page.screenshot({ path: path.join(OUT_DIR, "preview-dark.png") });
    await desktopDark.context.close();

    const mobile = await openPage(browser, {
      viewport: { width: 390, height: 844 },
      colorScheme: "light",
      deviceScaleFactor: 2,
    });
    await mobile.page.screenshot({ path: path.join(OUT_DIR, "preview-mobile.png"), fullPage: true });
    await mobile.page.getByRole("button", { name: "Save contact" }).click();
    await mobile.page.waitForTimeout(300);
    await mobile.page.mouse.move(4, 4);
    await mobile.page.screenshot({ path: path.join(OUT_DIR, "preview-contact.png") });
    await mobile.context.close();
  } finally {
    await browser.close();
  }

  console.log(`Saved preview images to ${OUT_DIR}`);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
