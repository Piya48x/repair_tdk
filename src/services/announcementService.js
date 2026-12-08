import { supabase } from "../lib/supabaseClient";
import {
  safeAnnouncementLink,
  validateAnnouncement,
} from "../lib/announcementUtils";

const BUCKET = "it-announcements";
export const ANNOUNCEMENT_ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm";
const MEDIA_TYPES = new Set(ANNOUNCEMENT_ACCEPT.split(","));
export function announcementError(error) {
  const code = String(error?.code || "");
  if (
    ["42P01", "PGRST205", "PGRST202"].includes(code) ||
    /bucket not found/i.test(error?.message || "")
  )
    return "กรุณารัน database/20261208_it_announcements.sql บน Supabase ก่อนใช้งานศูนย์ประกาศ";
  if (code === "42501") return "ไม่มีสิทธิ์ดำเนินการนี้ หรือประกาศไม่พร้อมแสดง";
  if (code === "40001" || code === "PGRST116")
    return "ประกาศถูกแก้ไขระหว่างใช้งาน กรุณาโหลดข้อมูลล่าสุดแล้วลองอีกครั้ง";
  return error?.message || "ไม่สามารถเชื่อมต่อศูนย์ประกาศได้ กรุณาลองใหม่";
}
export async function withAnnouncementMedia(rows) {
  return Promise.all(
    rows.map(async (row) => {
      if (!row.media_path) return { ...row, media_url: "" };
      const { data } = await supabase.storage
        .from(BUCKET)
        .createSignedUrl(row.media_path, 3600);
      return { ...row, media_url: data?.signedUrl || "" };
    }),
  );
}
export async function loadAnnouncements({ admin = false } = {}) {
  let query = supabase
    .from("it_announcements")
    .select("*")
    .order("starts_at", { ascending: false });
  if (!admin) query = query.eq("status", "published");
  const { data, error } = await query;
  if (error) throw error;
  return withAnnouncementMedia(data || []);
}
export async function loadAnnouncementReceipts(userId) {
  let query = supabase.from("it_announcement_receipts").select("*");
  if (userId) query = query.eq("user_id", userId);
  query = query.order("seen_at", { ascending: false });
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}
export async function loadAnnouncementStats() {
  const { data, error } = await supabase.rpc("get_it_announcement_stats");
  if (error) throw error;
  return data || [];
}
export async function recordAnnouncement(item, acknowledge = false) {
  const { data, error } = await supabase.rpc("record_it_announcement", {
    _id: item.id,
    _version: item.version,
    _ack: acknowledge,
  });
  if (error) throw error;
  return data;
}
export async function saveAnnouncement(form, file) {
  const validation = validateAnnouncement(form);
  if (validation) throw new Error(validation);
  const id = form.id || crypto.randomUUID();
  let uploadedPath = "";
  try {
    let mediaPath = form.media_path || null;
    let mediaType = mediaPath ? form.media_type : null;
    if (file) {
      if (!MEDIA_TYPES.has(file.type))
        throw new Error("รองรับ JPG, PNG, WebP, GIF, MP4 และ WebM");
      if (file.size > (file.type.startsWith("video/") ? 50 : 10) * 1024 * 1024)
        throw new Error("รูปภาพต้องไม่เกิน 10 MB และวิดีโอต้องไม่เกิน 50 MB");
      const extension =
        file.name
          .split(".")
          .pop()
          ?.toLowerCase()
          .replace(/[^a-z0-9]/g, "") || "media";
      uploadedPath = `${id}/${crypto.randomUUID()}.${extension}`;
      const { error } = await supabase.storage
        .from(BUCKET)
        .upload(uploadedPath, file, { contentType: file.type, upsert: false });
      if (error) throw error;
      mediaPath = uploadedPath;
      mediaType = file.type.startsWith("video/") ? "video" : "image";
    }
    const payload = {
      title: form.title.trim(),
      body: form.body || "",
      status: form.status,
      priority: form.priority,
      target_roles: form.target_roles || [],
      requires_ack: Boolean(form.requires_ack),
      starts_at: new Date(form.starts_at).toISOString(),
      ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : null,
      action_label: (form.action_label || "").trim(),
      action_url: safeAnnouncementLink(form.action_url),
      media_path: mediaPath,
      media_type: mediaType,
    };
    let query = form.id
      ? supabase
          .from("it_announcements")
          .update(payload)
          .eq("id", id)
          .eq("version", form.version)
      : supabase.from("it_announcements").insert({ ...payload, id });
    const { data, error } = await query.select().single();
    if (error) throw error;
    return data;
  } catch (error) {
    if (uploadedPath)
      await supabase.storage
        .from(BUCKET)
        .remove([uploadedPath])
        .catch(() => undefined);
    throw error;
  }
}
export async function archiveAnnouncement(id) {
  const { error } = await supabase
    .from("it_announcements")
    .update({ status: "archived" })
    .eq("id", id);
  if (error) throw error;
}

// A database trigger records cleanup work in the same transaction as deletion.
// Failed Storage requests remain retryable after the announcement is gone.
export async function cleanupDeletedAnnouncementMedia(announcementId) {
  let query = supabase
    .from("it_announcement_media_cleanup")
    .select("announcement_id,media_path", { count: "exact" })
    .order("created_at", { ascending: true })
    .limit(20);
  if (announcementId) query = query.eq("announcement_id", announcementId);
  const { data: jobs, count, error } = await query;
  if (error) throw error;
  let cleaned = 0;
  for (const job of jobs || []) {
    try {
      const paths = new Set(job.media_path ? [job.media_path] : []);
      const storage = supabase.storage.from(BUCKET);
      // Uploads use UUID/filename. Collect all pages before removing anything
      // so deletion cannot shift the offsets and skip older uploads.
      for (let offset = 0; ; offset += 100) {
        const { data: files, error: listError } = await storage.list(
          job.announcement_id,
          { limit: 100, offset, sortBy: { column: "name", order: "asc" } },
        );
        if (listError) throw listError;
        for (const file of files || []) {
          if (!file.id) throw new Error("Unexpected announcement media folder");
          paths.add(`${job.announcement_id}/${file.name}`);
        }
        if (!files || files.length < 100) break;
      }
      const candidates = [...paths];
      for (let offset = 0; offset < candidates.length; offset += 50) {
        const batch = candidates.slice(offset, offset + 50);
        // Preserve media that another announcement still references.
        const { data: references, error: referenceError } = await supabase
          .from("it_announcements")
          .select("media_path")
          .in("media_path", batch);
        if (referenceError) throw referenceError;
        const shared = new Set((references || []).map((row) => row.media_path));
        const unused = batch.filter((path) => !shared.has(path));
        if (unused.length) {
          const { error: removeError } = await storage.remove(unused);
          if (removeError) throw removeError;
        }
      }
      const { error: finishError } = await supabase
        .from("it_announcement_media_cleanup")
        .delete()
        .eq("announcement_id", job.announcement_id)
        .select("announcement_id")
        .single();
      if (finishError) throw finishError;
      cleaned++;
    } catch {
      // Leave the durable job intact so a later refresh/retry can finish it.
    }
  }
  return { pending: (count ?? jobs?.length ?? 0) - cleaned, cleaned };
}

export async function deleteAnnouncement(item) {
  const { error } = await supabase
    .from("it_announcements")
    .delete()
    .eq("id", item.id)
    .eq("version", item.version)
    .select("id")
    .single();
  if (error) throw error;
  try {
    return await cleanupDeletedAnnouncementMedia(item.id);
  } catch {
    return { pending: 1, cleaned: 0 };
  }
}
