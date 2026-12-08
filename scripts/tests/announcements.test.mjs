import test from "node:test";
import assert from "node:assert/strict";
import {
  ANNOUNCEMENT_ROLES,
  isAnnouncementActive,
  receiptKey,
  safeAnnouncementLink,
  shouldShowAnnouncement,
  sortAnnouncements,
  validateAnnouncement,
} from "../../src/lib/announcementUtils.js";

const base = {
  id: "a",
  version: 1,
  status: "published",
  priority: "normal",
  title: "IT update",
  starts_at: "2026-12-08T01:00:00Z",
  ends_at: "2026-12-09T01:00:00Z",
  target_roles: [],
};
test("schedule bounds exclude drafts, future posts and expired announcements", () => {
  const now = Date.parse("2026-12-08T05:00:00Z");
  assert.equal(isAnnouncementActive(base, now), true);
  for (const patch of [
    { status: "draft" },
    { status: "archived" },
    { starts_at: "2026-12-09T01:00:00Z" },
    { ends_at: "2026-12-08T05:00:00Z" },
  ])
    assert.equal(isAnnouncementActive({ ...base, ...patch }, now), false);
  assert.equal(isAnnouncementActive({ ...base, ends_at: null }, now), true);
});
test("receipt keys are versioned; important acknowledgements cannot be replaced by seen receipts", () => {
  assert.equal(receiptKey(base), "a:1");
  assert.equal(receiptKey({ announcement_id: "a", version: 2 }), "a:2");
  assert.equal(shouldShowAnnouncement(base, { seen_at: "now" }), false);
  assert.equal(
    shouldShowAnnouncement({ ...base, requires_ack: true }, { seen_at: "now" }),
    true,
  );
  assert.equal(
    shouldShowAnnouncement(
      { ...base, requires_ack: true },
      { seen_at: "now", acknowledged_at: "now" },
    ),
    false,
  );
});
test("urgent announcements appear first and all seven application roles are selectable", () => {
  assert.deepEqual(
    sortAnnouncements([
      { ...base, id: "normal" },
      { ...base, id: "important", priority: "important" },
      { ...base, id: "urgent", priority: "urgent" },
    ]).map((row) => row.id),
    ["urgent", "important", "normal"],
  );
  assert.deepEqual(ANNOUNCEMENT_ROLES.map((role) => role.value).sort(), [
    "admin",
    "auditor",
    "executive",
    "it_manager",
    "it_support",
    "security",
    "user",
  ]);
});
test("announcement actions reject script, protocol-relative, credential and control-character links", () => {
  for (const url of [
    "javascript:alert(1)",
    "data:text/html,test",
    "//evil.example",
    "/\\evil.example",
    "https://user:pass@example.com",
    "/\n/evil.example",
  ])
    assert.equal(safeAnnouncementLink(url), "");
  assert.equal(safeAnnouncementLink("/dashboard?tab=1"), "/dashboard?tab=1");
  assert.equal(
    safeAnnouncementLink("https://example.com/it"),
    "https://example.com/it",
  );
});
test("editor validates required content and chronological dates before publishing", () => {
  assert.equal(validateAnnouncement(base), "");
  assert.ok(validateAnnouncement({ ...base, title: " " }));
  assert.ok(validateAnnouncement({ ...base, ends_at: base.starts_at }));
  assert.ok(
    validateAnnouncement({
      ...base,
      action_url: "https://example.com",
      action_label: "",
    }),
  );
});
