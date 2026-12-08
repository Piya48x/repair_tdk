export const ANNOUNCEMENT_ROLES = [
  { value: "user", label: "พนักงาน" },
  { value: "it_support", label: "IT Support" },
  { value: "it_manager", label: "IT Manager" },
  { value: "executive", label: "ผู้บริหาร" },
  { value: "admin", label: "Admin" },
  { value: "auditor", label: "Auditor" },
  { value: "security", label: "Security" },
];
export const ANNOUNCEMENT_PRIORITIES = {
  normal: "ข่าวสาร IT",
  important: "ประกาศสำคัญ",
  urgent: "เร่งด่วน",
};
export const receiptKey = (item) =>
  `${item.announcement_id || item.id}:${item.version}`;
export function isAnnouncementActive(item, now = Date.now()) {
  return (
    item.status === "published" &&
    new Date(item.starts_at).getTime() <= now &&
    (!item.ends_at || new Date(item.ends_at).getTime() > now)
  );
}
export function shouldShowAnnouncement(item, receipt) {
  return item.requires_ack ? !receipt?.acknowledged_at : !receipt?.seen_at;
}
export function sortAnnouncements(items) {
  const rank = { urgent: 3, important: 2, normal: 1 };
  return [...items].sort(
    (a, b) =>
      rank[b.priority] - rank[a.priority] ||
      new Date(b.starts_at) - new Date(a.starts_at),
  );
}
export function safeAnnouncementLink(value) {
  const url = String(value || "").trim();
  if (!url || /[\s\\\u0000-\u001f\u007f]/.test(url)) return "";
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  try {
    const parsed = new URL(url);
    return ["https:", "http:"].includes(parsed.protocol) &&
      !parsed.username &&
      !parsed.password
      ? parsed.href
      : "";
  } catch {
    return "";
  }
}
export function validateAnnouncement(form) {
  if (!form.title?.trim()) return "กรุณาระบุหัวข้อประกาศ";
  if (form.title.trim().length > 160)
    return "หัวข้อประกาศยาวได้ไม่เกิน 160 ตัวอักษร";
  if ((form.body || "").length > 12000)
    return "ข้อความยาวได้ไม่เกิน 12,000 ตัวอักษร";
  if (form.action_url && !safeAnnouncementLink(form.action_url))
    return "ลิงก์ต้องเป็น http(s) หรือเส้นทางภายในระบบ เช่น /dashboard";
  if (form.action_url && !form.action_label?.trim())
    return "กรุณาระบุข้อความบนปุ่มลิงก์";
  if (!form.starts_at || !Number.isFinite(new Date(form.starts_at).getTime()))
    return "กรุณาระบุวันเริ่มประกาศ";
  if (
    form.ends_at &&
    (!Number.isFinite(new Date(form.ends_at).getTime()) ||
      new Date(form.ends_at) <= new Date(form.starts_at))
  )
    return "วันสิ้นสุดต้องอยู่หลังวันเริ่มประกาศ";
  return "";
}
export function toLocalDateTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}T${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}
