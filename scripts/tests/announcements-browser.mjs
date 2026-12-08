// Isolated UI smoke test: fake Supabase, temporary local HTTP server, fresh Chrome profile.
// Requires REPAIR_QA_NODE_MODULES (playwright), REPAIR_QA_CSS (built app CSS),
// and REPAIR_QA_BROWSER (installed Chrome/Chromium executable). No live writes.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile, mkdir } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const localRequire = createRequire(path.join(root, "package.json"));
const qaRequire = createRequire(
  path.join(process.env.REPAIR_QA_NODE_MODULES, "..", "package.json"),
);
const { build } = localRequire("esbuild");
const { chromium } = qaRequire("playwright");
const id = "10000000-0000-4000-8000-000000000001";
const userId = "00000000-0000-4000-8000-000000000002";
const fixture = {
  id,
  version: 1,
  title: "แจ้งปรับปรุงระบบเครือข่าย",
  body: "ระบบเครือข่ายจะปิดปรับปรุงชั่วคราว\nกรุณาบันทึกงานก่อนเวลาที่กำหนด ติดต่อทีม IT หากต้องการความช่วยเหลือ",
  status: "published",
  priority: "important",
  target_roles: [],
  requires_ack: true,
  starts_at: new Date(Date.now() - 3600000).toISOString(),
  ends_at: null,
  media_path: null,
  media_type: null,
  action_label: "อ่านคู่มือ",
  action_url: "/dashboard",
};
const entry = `
import React,{useState} from 'react'; import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {LanguageProvider} from './src/i18n/LanguageProvider.jsx';
import AnnouncementModal from './src/components/announcements/AnnouncementModal.jsx';
import AnnouncementCenter from './src/components/announcements/AnnouncementCenter.jsx';
import AnnouncementsPage from './src/pages/it-dashboard/pages/AnnouncementsPage.jsx';
function Test() { const [closed,close]=useState(false); const screen=new URLSearchParams(location.search).get('screen');
return <LanguageProvider>{screen==='admin'?<AnnouncementsPage theme="light"/>:screen==='global'?<MemoryRouter initialEntries={['/dashboard']}><AnnouncementCenter/></MemoryRouter>:closed?<p>Closed</p>:<AnnouncementModal item={{...${JSON.stringify(fixture)},requires_ack:screen==='required'}} onClose={()=>close(true)} onAcknowledge={()=>close(true)}/>}</LanguageProvider>; }
createRoot(document.getElementById('root')).render(<Test/>);`;
const bundle = await build({
  stdin: { contents: entry, loader: "jsx", resolveDir: root },
  bundle: true,
  write: false,
  format: "iife",
  platform: "browser",
  define: {
    "process.env.NODE_ENV": '"development"',
    "import.meta.env": JSON.stringify({
      VITE_SUPABASE_URL: "https://announcement-qa.invalid",
      VITE_SUPABASE_ANON_KEY: "test-anon-key",
    }),
  },
});
const css = await readFile(process.env.REPAIR_QA_CSS);
const server = createServer((request, response) => {
  if (request.url === "/bundle.js") {
    response.setHeader("Content-Type", "text/javascript");
    response.end(bundle.outputFiles[0].contents);
  } else if (request.url === "/style.css") {
    response.setHeader("Content-Type", "text/css");
    response.end(css);
  } else {
    response.setHeader("Content-Type", "text/html; charset=utf-8");
    response.end(
      '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><div id="root"></div><script src="/bundle.js"></script>',
    );
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const baseUrl = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({
  executablePath: process.env.REPAIR_QA_BROWSER,
  headless: true,
});
const screenshots = path.join(
  os.tmpdir(),
  `repair-announcements-screens-${Date.now()}`,
);
await mkdir(screenshots);
let receipts = [];
let isAdmin = true;
let rows = [fixture];
let mutations = 0;
let cleanupJobs = [];
let mediaFiles = new Set();
let storageDeletes = 0;
let rejectDelete = false;
let cleanupUnavailable = false;
const errors = [];
const context = await browser.newContext();
await context.addInitScript(() => localStorage.setItem("app_language", "th"));
await context.route("https://announcement-qa.invalid/**", async (route) => {
  const url = new URL(route.request().url());
  const method = route.request().method();
  if (method === "OPTIONS")
    return route.fulfill({
      status: 204,
      headers: {
        "access-control-allow-origin": "*",
        "access-control-allow-headers": "*",
        "access-control-allow-methods": "*",
      },
    });
  let result;
  if (url.pathname.includes("rpc/is_it_announcement_admin")) result = isAdmin;
  else if (url.pathname.includes("rpc/get_it_announcement_stats")) result = [];
  else if (url.pathname.includes("rpc/record_it_announcement")) {
    const payload = route.request().postDataJSON();
    const existing = receipts.find(
      (row) =>
        row.announcement_id === payload._id && row.version === payload._version,
    );
    result = {
      announcement_id: payload._id,
      user_id: userId,
      version: payload._version,
      seen_at: existing?.seen_at || new Date().toISOString(),
      acknowledged_at:
        existing?.acknowledged_at ||
        (payload._ack ? new Date().toISOString() : null),
    };
    receipts = [
      ...receipts.filter(
        (row) =>
          !(
            row.announcement_id === payload._id &&
            row.version === payload._version
          ),
      ),
      result,
    ];
  } else if (url.pathname.endsWith("/it_announcement_media_cleanup")) {
    if (method === "DELETE") {
      const announcementId = url.searchParams
        .get("announcement_id")
        ?.replace(/^eq\./, "");
      cleanupJobs = cleanupJobs.filter(
        (job) => job.announcement_id !== announcementId,
      );
      result = { announcement_id: announcementId };
    } else {
      const announcementId = url.searchParams
        .get("announcement_id")
        ?.replace(/^eq\./, "");
      result = cleanupJobs.filter(
        (job) => !announcementId || job.announcement_id === announcementId,
      );
    }
  } else if (url.pathname.endsWith("/object/list/it-announcements")) {
    const { prefix, offset = 0, limit = 100 } = route.request().postDataJSON();
    result = [...mediaFiles]
      .filter((file) => file.startsWith(`${prefix}/`))
      .slice(offset, offset + limit)
      .map((file) => ({ id: file, name: file.slice(prefix.length + 1) }));
  } else if (
    url.pathname.endsWith("/object/it-announcements") &&
    method === "DELETE"
  ) {
    if (cleanupUnavailable)
      return route.fulfill({
        status: 503,
        contentType: "application/json",
        headers: { "access-control-allow-origin": "*" },
        body: JSON.stringify({ message: "Storage unavailable" }),
      });
    const { prefixes } = route.request().postDataJSON();
    storageDeletes++;
    prefixes.forEach((file) => mediaFiles.delete(file));
    result = prefixes.map((name) => ({ name }));
  } else if (url.pathname.endsWith("/it_announcements")) {
    if (method === "POST" || method === "PATCH") {
      mutations++;
      result = { ...fixture, ...route.request().postDataJSON() };
      rows = [result];
    } else if (method === "DELETE") {
      if (rejectDelete)
        return route.fulfill({
          status: 406,
          contentType: "application/json",
          headers: { "access-control-allow-origin": "*" },
          body: JSON.stringify({
            code: "PGRST116",
            message: "Announcement changed",
          }),
        });
      const announcementId = url.searchParams.get("id")?.replace(/^eq\./, "");
      const deleted = rows.find((row) => row.id === announcementId);
      assert.ok(deleted);
      cleanupJobs.push({
        announcement_id: deleted.id,
        media_path: deleted.media_path,
      });
      rows = rows.filter((row) => row.id !== announcementId);
      receipts = receipts.filter(
        (row) => row.announcement_id !== announcementId,
      );
      mutations++;
      result = { id: announcementId };
    } else result = rows;
  } else if (url.pathname.endsWith("/it_announcement_receipts"))
    result = receipts;
  else if (url.pathname.endsWith("/profiles"))
    result = { role: "user", is_active: true };
  else if (url.pathname.endsWith("/user"))
    result = { id: userId, role: "authenticated", email: "qa@example.invalid" };
  else result = {};
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    headers: {
      "access-control-allow-origin": "*",
      "access-control-expose-headers": "*",
    },
    body: JSON.stringify(result),
  });
});
const page = await context.newPage();
page.on("pageerror", (error) => errors.push(error.message));
try {
  for (const viewport of [
    { width: 1440, height: 1000 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto(`${baseUrl}/?screen=required`);
    await page.getByRole("dialog").waitFor();
    assert.equal(
      await page
        .getByRole("button", { name: "ปิดประกาศ", exact: true })
        .isDisabled(),
      true,
    );
    await page.keyboard.press("Escape");
    assert.equal(await page.getByRole("dialog").count(), 1);
    const bounds = await page.getByRole("dialog").boundingBox();
    assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= viewport.width + 1);
    assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= viewport.height + 1);
    await page.screenshot({
      path: path.join(screenshots, `reader-${viewport.width}.png`),
    });
    await page
      .getByRole("button", { name: "รับทราบประกาศ", exact: true })
      .click();
    await page.getByText("Closed", { exact: true }).waitFor();
  }
  await page.goto(`${baseUrl}/?screen=normal`);
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await page.getByText("Closed", { exact: true }).waitFor();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${baseUrl}/?screen=admin`);
  await page
    .getByRole("button", { name: "สร้างประกาศ", exact: true })
    .waitFor();
  await page.getByRole("button", { name: "สร้างประกาศ", exact: true }).click();
  await page.getByRole("dialog").waitFor();
  await page
    .getByRole("button", { name: "ดูตัวอย่าง", exact: true })
    .last()
    .click();
  await page
    .getByRole("alert")
    .filter({ hasText: "กรุณาระบุหัวข้อ" })
    .waitFor();
  assert.equal(mutations, 0);
  await page
    .getByRole("textbox", { name: "หัวข้อประกาศ *", exact: true })
    .fill("แจ้งปรับปรุงอุปกรณ์ IT");
  await page
    .getByRole("textbox", { name: "ข้อความประกาศ", exact: true })
    .fill("ประกาศทดสอบการแสดงผลสำหรับทุกบทบาท");
  await page
    .getByRole("radio", { name: "เลือกเฉพาะบทบาท", exact: true })
    .check();
  assert.equal(await page.getByRole("checkbox").count(), 8);
  await page.getByRole("checkbox", { name: "Security", exact: true }).check();
  await page
    .getByRole("button", { name: "ดูตัวอย่าง", exact: true })
    .last()
    .click();
  await page.getByText("ตัวอย่าง • ยังไม่เผยแพร่").waitFor();
  assert.equal(mutations, 0);
  await page.getByLabel("ปิดประกาศ", { exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(screenshots, "editor-mobile.png") });
  const editor = await page.getByRole("dialog").boundingBox();
  assert.ok(editor.x + editor.width <= 391);
  assert.ok(editor.y + editor.height <= 845);
  await page
    .getByRole("button", { name: "เก็บเป็นฉบับร่าง", exact: true })
    .click();
  await page.getByRole("dialog").waitFor({ state: "detached" });
  assert.equal(mutations, 1);
  // Cancelling never deletes anything; version conflicts leave the dialog open.
  rows = [{ ...fixture, media_path: `${id}/current.mp4`, media_type: "video" }];
  mediaFiles = new Set([
    `${id}/current.mp4`,
    `${id}/old-video.mp4`,
    "unrelated/keep.png",
  ]);
  await page.reload();
  await page.getByRole("button", { name: "ลบถาวร", exact: true }).click();
  await page
    .getByRole("heading", { name: "ลบประกาศนี้ถาวร?", exact: true })
    .waitFor();
  await page.getByRole("button", { name: "ยกเลิก", exact: true }).click();
  assert.equal(mutations, 1);
  assert.equal(storageDeletes, 0);
  await page.getByRole("button", { name: "ลบถาวร", exact: true }).click();
  await page
    .getByRole("heading", { name: "ลบประกาศนี้ถาวร?", exact: true })
    .waitFor();
  await page.waitForTimeout(300);
  const confirmation = await page.getByRole("dialog").boundingBox();
  assert.ok(confirmation.x >= 0 && confirmation.x + confirmation.width <= 391);
  assert.ok(confirmation.y >= 0 && confirmation.y + confirmation.height <= 845);
  await page.screenshot({
    path: path.join(screenshots, "delete-confirm-mobile.png"),
  });
  rejectDelete = true;
  await page.getByRole("button", { name: "ยืนยันลบถาวร", exact: true }).click();
  await page.getByRole("alert").filter({ hasText: "ประกาศถูกแก้ไข" }).waitFor();
  assert.equal(mutations, 1);
  assert.equal(storageDeletes, 0);
  assert.equal(rows.length, 1);
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "detached" });
  rejectDelete = false;
  cleanupUnavailable = true;
  await page.getByRole("button", { name: "ลบถาวร", exact: true }).click();
  await page.getByRole("button", { name: "ยืนยันลบถาวร", exact: true }).click();
  await page.getByRole("dialog").waitFor({ state: "detached" });
  await page
    .getByRole("button", { name: "ลองล้างไฟล์อีกครั้ง", exact: true })
    .waitFor();
  assert.equal(mutations, 2);
  assert.equal(rows.length, 0);
  assert.equal(cleanupJobs.length, 1);
  await page.waitForFunction(() =>
    [...document.querySelectorAll("button")].some(
      (button) =>
        button.textContent.includes("ลองล้างไฟล์อีกครั้ง") && !button.disabled,
    ),
  );
  cleanupUnavailable = false;
  await page
    .getByRole("button", { name: "ลองล้างไฟล์อีกครั้ง", exact: true })
    .click();
  await page
    .getByRole("status")
    .filter({ hasText: "ยังมีไฟล์ของประกาศ" })
    .waitFor({ state: "detached" });
  assert.equal(cleanupJobs.length, 0);
  assert.deepEqual([...mediaFiles], ["unrelated/keep.png"]);
  isAdmin = false;
  await page.goto(`${baseUrl}/?screen=admin`);
  await page
    .getByText(
      "เฉพาะบัญชี Admin และ IT Support เท่านั้นที่สร้างและเผยแพร่ประกาศได้",
    )
    .waitFor();
  assert.equal(
    await page
      .getByRole("button", { name: "สร้างประกาศ", exact: true })
      .count(),
    0,
  );
  assert.equal(
    await page.getByRole("button", { name: "ลบถาวร", exact: true }).count(),
    0,
  );
  // Authenticated global reader: acknowledgement survives a reload and a version change reopens it.
  rows = [fixture];
  receipts = [];
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const jwt = [
    { alg: "HS256", typ: "JWT" },
    { sub: userId, role: "authenticated", exp },
    "signature",
  ]
    .map((part, index) =>
      index === 2
        ? part
        : Buffer.from(JSON.stringify(part)).toString("base64url"),
    )
    .join(".");
  await context.addInitScript(
    ({ jwt, userId, exp }) =>
      localStorage.setItem(
        "sb-announcement-qa-auth-token",
        JSON.stringify({
          access_token: jwt,
          refresh_token: "qa-refresh",
          expires_at: exp,
          expires_in: 3600,
          token_type: "bearer",
          user: {
            id: userId,
            role: "authenticated",
            email: "qa@example.invalid",
          },
        }),
      ),
    { jwt, userId, exp },
  );
  await page.goto(`${baseUrl}/?screen=global`);
  await page
    .getByRole("button", { name: "รับทราบประกาศ", exact: true })
    .waitFor();
  await page
    .getByRole("button", { name: "รับทราบประกาศ", exact: true })
    .click();
  await page.getByRole("dialog").waitFor({ state: "detached" });
  assert.ok(receipts[0].acknowledged_at);
  await page.reload();
  await page.getByRole("button", { name: /ประกาศ IT/ }).waitFor();
  await page.waitForTimeout(400);
  assert.equal(await page.getByRole("dialog").count(), 0);
  rows = [{ ...fixture, version: 2, title: "ประกาศฉบับปรับปรุง" }];
  await page.reload();
  await page
    .getByRole("heading", { name: "ประกาศฉบับปรับปรุง", exact: true })
    .waitFor();
  rows = [];
  await page.evaluate(() =>
    window.dispatchEvent(new Event("tdk:announcements-updated")),
  );
  await page.getByRole("dialog").waitFor({ state: "detached" });
  assert.deepEqual(errors, []);
  console.log(
    "PASS: desktop/mobile modal, required ack, editor preview/draft, delete cancel/conflict/confirm, file cleanup retry, Admin guard, read-once/version/deleted popup",
  );
  console.log(`Screenshots: ${screenshots}`);
} finally {
  await browser.close();
  server.close();
}
