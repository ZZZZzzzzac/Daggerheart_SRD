import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const source = JSON.parse(readFileSync(0, "utf8"));
const css = readFileSync(new URL("./pdf.css", import.meta.url), "utf8");

async function typeset({ chapters, site, version, license }) {
  function element(tag, className, text = "") {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  }

  // Move a heading and all its siblings up to the next peer into one printable block.
  function groupFrom(start, boundary, className) {
    const block = element("section", className);
    start.before(block);
    block.append(start);
    while (block.nextElementSibling && !block.nextElementSibling.matches(boundary)) {
      block.append(block.nextElementSibling);
    }
    return block;
  }

  function arrangeClasses(chapter) {
    const extra = "#section-martialartist-martial-stances, #section-beastform-options, #section-ranger-companion";
    for (const title of chapter.querySelectorAll(":scope > h1")) {
      const sheet = groupFrom(title, "h1, " + extra, "class-sheet");
      const stats = sheet.querySelector(":scope > p:has(br)");
      if (stats) {
        stats.classList.add("class-stats");
        for (const br of stats.querySelectorAll("br")) br.replaceWith("　");
      }
      const prompts = "h4[data-anchor*='background-questions'], h4[data-anchor*='connections']";
      for (const heading of sheet.querySelectorAll("h3, " + prompts)) {
        groupFrom(heading, "h3, " + prompts, heading.matches("h3") ? "subclass" : "prompt");
      }
      for (const kind of ["subclass", "prompt"]) {
        const blocks = sheet.querySelectorAll("." + kind);
        if (blocks.length !== 2 || blocks[0].nextElementSibling !== blocks[1]) continue;
        const pair = element("div", "pair");
        if (kind === "subclass") {
          const [left, right] = [...blocks].map(block => block.textContent.length);
          const share = Math.max(38, Math.min(62, Math.round(100 * left / (left + right))));
          pair.style.gridTemplateColumns = share + "fr " + (100 - share) + "fr";
        }
        blocks[0].before(pair);
        pair.append(...blocks);
      }
    }
    for (const heading of chapter.querySelectorAll(":scope > h4")) {
      groupFrom(heading, "h1,h2,h3,h4,.class-sheet", "entry");
    }
  }

  document.title = "匕首之心 · " + version.toUpperCase();
  const cover = element("section", "cover");
  const toc = element("nav", "toc");
  cover.append(element("b", "edition", "DAGGERHEART   /   " + version.toUpperCase()),
    element("h1", "", "匕首之心"), element("h2", "", "系统参考文档　·　中文目录"), toc,
    element("p", "source", site), element("small", "", license));
  document.body.append(cover);
  const destinations = new Map(chapters.map(({ path }, i) => [new URL(path + "/", site).pathname, "chapter-" + i]));
  for (const [i, { path, title, group, html }] of chapters.entries()) {
    const chapter = element("section", "chapter");
    chapter.id = "chapter-" + i;
    chapter.dataset.path = path;
    const link = element("a", "", title);
    link.href = "#" + chapter.id;
    if (group && group !== chapters[i - 1]?.group) toc.append(element("b", "", group));
    if (!group) link.className = "standalone";
    toc.append(link);

    chapter.innerHTML = html;
    for (const details of chapter.querySelectorAll("details")) details.open = true;
    for (const anchor of chapter.querySelectorAll("a[href]")) {
      const href = anchor.getAttribute("href");
      if (href.startsWith("#")) {
        anchor.replaceWith(...anchor.childNodes);
        continue;
      }
      const url = new URL(href, site);
      const destination = destinations.get(url.pathname);
      anchor.href = destination && !url.hash ? "#" + destination : url.href;
    }
    if (path === "core-resources/classes") {
      arrangeClasses(chapter);
    } else if (path === "campaign-frames/feasts") {
      // The two d20 tables are read together, each with its own introductory question.
      const first = chapter.querySelector("#section-quick-ingredient-generator + p + p");
      if (first?.matches(":has(+ .table-scroll + p + .table-scroll + h3)")) {
        groupFrom(first, "h3", "ingredient-tables");
      }
    } else if (path.startsWith("core-resources/")) {
      const level = path.endsWith("/domains") ? "h4" : "h3";
      for (const heading of chapter.querySelectorAll(":scope > " + level)) {
        groupFrom(heading, "h1,h2,h3," + level, "entry");
      }
    }
    const first = chapter.firstElementChild;
    if (first?.matches("h1,h2,h3") && first.textContent.trim() === title) first.remove();
    chapter.prepend(element("h1", "chapter-title", title));
    document.body.append(chapter);
  }

  await document.fonts.ready;
  // Measure at the same width as the A4 print area. Keep a little room for rounding.
  const ruler = element("div", "");
  ruler.style.height = "265mm";
  document.body.append(ruler);
  const limit = ruler.getBoundingClientRect().height;
  ruler.remove();
  // Keep a short table with its heading. Full-page catalogs can break between rows.
  for (const table of document.querySelectorAll("table")) {
    if (table.getBoundingClientRect().height <= limit * .9) {
      table.parentElement.classList.add("whole-table");
    }
  }
  for (const block of document.querySelectorAll(".class-sheet, .stat-card")) {
    for (let zoom = 98; zoom >= 80 && block.getBoundingClientRect().height > limit; zoom -= 2) {
      block.style.zoom = zoom + "%";
    }
    if (block.getBoundingClientRect().height > limit) {
      block.classList.add("long");
      console.warn("超长条目按小节分页", block.querySelector("h1,h3,h4")?.textContent);
    }
  }
}

const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || "chrome" });
try {
  const page = await browser.newPage();
  page.on("console", message => {
    if (message.type() === "warning") console.warn(message.text());
  });
  await page.emulateMedia({ media: "print" });
  await page.setContent('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><body></body></html>');
  await page.addStyleTag({ content: css });
  await page.evaluate(typeset, source);
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true, outline: true, tagged: true });
  process.stdout.write(pdf);
} finally {
  await browser.close();
}
