import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";


test("contents, search, language, and theme work in a real browser", async ({ page }) => {
  await page.goto("/SRD/core-mechanics/");
  await expect(page.locator(".tree-page.current")).toHaveAttribute("open", "");

  const firstHeading = page.locator(".tree-page.current .tree-headings .level-2 a").first();
  const anchor = await firstHeading.getAttribute("data-anchor");
  await firstHeading.click();
  await expect(page).toHaveURL(new RegExp(`#${anchor}$`));
  await expect(page.locator(`.lang-zh #${anchor}`)).toBeVisible();
  await expect(firstHeading).toHaveClass(/active/);

  await page.locator("#search-button").click();
  await page.locator("#search-input").fill("动作掷骰");
  await expect(page.locator("#search-results .search-result").first()).toBeVisible();
  const searchResult = page.locator("#search-results .search-result a").first();
  const resultHref = await searchResult.getAttribute("href");
  expect(resultHref).toMatch(/#[a-z0-9-]+$/);
  await searchResult.click();
  await expect(page).toHaveURL(new RegExp(resultHref.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$"));
  await expect(page.locator("#search-dialog")).not.toHaveAttribute("open", "");

  await page.locator("#language-button").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator(".srd-language.lang-en")).toBeVisible();
  await expect(page.locator(".srd-language.lang-zh")).toBeHidden();

  const originalTheme = await page.locator("html").getAttribute("data-theme");
  await page.locator("#theme-button").click();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", originalTheme);
});


test("mobile contents drawer opens and closes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/SRD/introduction/");

  await page.locator("#menu-button").click();
  await expect(page.locator("body")).toHaveClass(/sidebar-open/);
  await expect(page.locator("#site-sidebar")).toBeVisible();

  await page.locator("#sidebar-backdrop").click({ position: { x: 380, y: 400 } });
  await expect(page.locator("body")).not.toHaveClass(/sidebar-open/);
});


test("equipment table renders adjacent bold spans and Chinese punctuation", async ({ page }) => {
  await page.goto("/SRD/core-mechanics/equipment/primary-weapons/");

  const swift = page.locator("td", { hasText: "迅捷 Quick：" }).first();
  await expect(swift).not.toContainText("**");
  await expect(swift.locator("strong")).toContainText(["标记 1 压力点"]);

  const cumbersome = page.locator("td", { hasText: "笨重 Cumbersome：灵巧" }).first();
  await expect(cumbersome).not.toContainText("**");
  await expect(cumbersome).toContainText("−1");

  const brutal = page.locator("td", { hasText: "残暴 Brutal：" }).first();
  await expect(brutal).not.toContainText("**");
  await expect(brutal).toContainText("伤害骰");
});


test("equipment table keeps short leading-column values on one line", async ({ page }) => {
  await page.goto("/SRD/core-mechanics/equipment/primary-weapons/");

  const lineCount = async (locator) => locator.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return new Set(
      [...range.getClientRects()].filter((rect) => rect.width > 0).map((rect) => Math.round(rect.top)),
    ).size;
  });

  const row = page.locator("tr", { hasText: "传奇阔剑" }).first();
  expect(await lineCount(page.locator('th[data-column="trait"] .equipment-sort-button > span').first())).toBe(1);
  expect(await lineCount(page.locator('th[data-column="burden"] .equipment-sort-button > span').first())).toBe(1);
  for (const column of ['tier','type','trait','range','damage','burden']) {
    expect(await lineCount(row.locator(`td[data-column="${column}"]`))).toBe(1);
  }

  await page.goto("/SRD/core-mechanics/equipment/armor/");
  const armorRow = page.locator("tr", { hasText: "传奇填充布甲" }).first();
  const thresholdCell = armorRow.locator('td[data-column="thresholds"]');
  expect(await lineCount(thresholdCell)).toBe(1);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(await page.locator('.equipment-scroll').first().evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
});


async function downloadFormat(page, selector, filename) {
  const menu = page.locator("#download-menu");
  await menu.locator("summary").click();
  const link = menu.locator(selector);
  await expect(link).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
  expect(download.suggestedFilename()).toBe(filename);
  await expect(link).toBeHidden();
  return readFile(await download.path());
}

test("download menu offers the whole-site Markdown archive", async ({ page }) => {
  await page.goto("/SRD/introduction/");
  const body = await downloadFormat(page, "#markdown-export", "daggerheart-srd-md.zip");
  expect(body.subarray(0, 2).toString()).toBe("PK");
  expect(body.length).toBeGreaterThan(100_000);
  // zip 中央目录里的文件名不压缩，能直接验证中英文章节都在包内。
  const entries = [
    "Daggerheart-SRD-MD/README.md",
    "zh/complete.md",
    "en/complete.md",
    "zh/chapters/01-introduction.md",
    "zh/chapters/37-appendix.md",
  ];
  for (const entry of entries) {
    expect(body.includes(Buffer.from(entry))).toBe(true);
  }
});


test("download menu offers the Chinese CHM", async ({ page }) => {
  await page.goto("/SRD/introduction/");
  const body = await downloadFormat(page, "#chm-download", "daggerheart-srd-zh-cn.chm");
  expect(body.subarray(0, 4).toString()).toBe("ITSF");
  expect(body.length).toBeGreaterThan(100_000);
});

test("PDF export downloads the Chinese reference book", async ({ page }) => {
  await page.goto("/SRD/core-resources/classes/");
  const bytes = await downloadFormat(page, "#pdf-export", "daggerheart-srd-zh-cn.pdf");
  expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
  expect(bytes.subarray(-16).toString().trim()).toMatch(/%%EOF$/);
});

test("download menu supports keyboard and outside dismissal", async ({ page }) => {
  await page.goto("/SRD/introduction/");
  const toggle = page.locator("#download-menu summary");
  const options = page.locator(".download-options");
  await expect(options).toBeHidden();
  await toggle.press("Enter");
  await expect(options.locator("a")).toHaveText(["MD 双语 ZIP", "CHM 中文", "PDF 中文 A4"], { useInnerText: true });
  await page.keyboard.press("Tab");
  await expect(page.locator("#markdown-export")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(options).toBeHidden();
  await expect(toggle).toBeFocused();
  await toggle.click();
  await page.locator(".article-header h1").click();
  await expect(options).toBeHidden();
});

test("mobile download menu fits the viewport in both languages", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/SRD/introduction/");
  const toggle = page.locator("#download-menu summary");
  for (const label of ["下载", "Download"]) {
    await expect(toggle).toHaveText(label, { useInnerText: true });
    await toggle.click();
    await expect(page.locator(".download-options")).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const tops = await page.locator("#menu-button, #download-menu, #theme-button").evaluateAll(
      elements => elements.map(item => item.getBoundingClientRect().top),
    );
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(8);
    await page.locator("#language-button").click();
    await expect(page.locator(".download-options")).toBeHidden();
  }
});
