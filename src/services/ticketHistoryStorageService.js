import { supabase } from "../lib/supabaseClient";

const API_BASE_URL = String(import.meta.env.VITE_TICKET_HISTORY_API_URL || "")
  .trim()
  .replace(/\/+$/, "");

export function isTicketHistoryStorageEnabled() {
  return Boolean(API_BASE_URL);
}

export function requireTicketHistoryStorage() {
  if (!API_BASE_URL) {
    throw new Error("ยังไม่ได้ตั้งค่า Cloudflare R2 สำหรับเก็บประวัติ กรุณาตั้งค่า VITE_TICKET_HISTORY_API_URL");
  }
  return API_BASE_URL;
}

async function getAccessToken() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  const token = data?.session?.access_token;
  if (!token) throw new Error("ไม่พบ session สำหรับอัปโหลดไฟล์");
  return token;
}

async function workerRequest(path, options = {}) {
  requireTicketHistoryStorage();

  const token = await getAccessToken();
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload?.error || `Ticket History API error (${response.status})`);
  }
  return payload;
}

export async function uploadTicketHistoryFile({ ticketId, kind = "general", file }) {
  const formData = new FormData();
  formData.append("ticketId", String(ticketId));
  formData.append("kind", kind);
  formData.append("file", file);

  const result = await workerRequest("/upload", {
    method: "POST",
    body: formData,
  });

  if (!result.permanentUrl) {
    throw new Error("Worker เวอร์ชันนี้ยังไม่รองรับ permanentUrl กรุณา Deploy worker.js เวอร์ชันล่าสุด");
  }

  return {
    ...result,
    publicUrl: result.permanentUrl,
  };
}

export async function archiveTicketHistory({ ticketId, record }) {
  const result = await workerRequest("/archive", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ticketId, record }),
  });

  if (!result.objectKey || !result.archivedAt) {
    throw new Error("Cloudflare R2 ไม่ได้ยืนยันตำแหน่งไฟล์ประวัติ");
  }
  return result;
}

export async function uploadITWorkEvidenceFile({ recordKey, file }) {
  const result = await uploadR2File({
    scope: R2_FILE_SCOPES.IT_WORK_RECORDS,
    recordKey,
    kind: "evidence",
    file,
  });

  if (!result.permanentUrl || !result.objectKey) {
    throw new Error("Worker เวอร์ชันนี้ยังไม่รองรับ IT Work Evidence กรุณา Deploy worker.js เวอร์ชันล่าสุด");
  }

  return result;
}

export async function deleteITWorkEvidenceFiles(objectKeys = []) {
  const normalizedKeys = [...new Set(
    (Array.isArray(objectKeys) ? objectKeys : [])
      .map((value) => String(value || "").trim())
      .filter(Boolean),
  )];

  if (normalizedKeys.length === 0) return { deleted: 0 };

  return deleteR2Files(normalizedKeys);
}

export const R2_FILE_SCOPES = Object.freeze({
  CHAT_FILES: "chat-files",
  NOTE_ATTACHMENTS: "note-attachments",
  NOTEBOOK_PROOFS: "notebook-proofs",
  PICKUP_EQUIPMENT: "pickup-equipment",
  ID_CARDS: "id-cards",
  PROFILE_AVATARS: "profile-avatars",
  EMPLOYEE_PHOTOS: "employee-photos",
  STOCK_FILES: "stock-files",
  IT_ASSETS: "it-assets",
  ASSET_AUDITS: "asset-audits",
  ASSET_MOVES: "asset-moves",
  IT_WORK_RECORDS: "it-work-records",
});

const MANAGED_R2_PREFIXES = Object.values(R2_FILE_SCOPES).map((scope) => `${scope}/`);

export function isManagedR2ObjectKey(value) {
  const key = String(value || "").trim();
  return MANAGED_R2_PREFIXES.some((prefix) => key.startsWith(prefix));
}

export function getR2ObjectKeyFromUrl(value) {
  try {
    const key = new URL(String(value || "")).searchParams.get("key") || "";
    return isManagedR2ObjectKey(key) ? key : "";
  } catch {
    return "";
  }
}

export async function uploadManagedR2File({ scope, recordKey, kind = "general", file }) {
  return uploadR2File({ scope, recordKey, kind, file });
}

export async function uploadR2File({ scope, recordKey, kind = "general", file }) {
  const formData = new FormData();
  formData.append("scope", String(scope || ""));
  formData.append("recordKey", String(recordKey || "draft"));
  formData.append("kind", String(kind || "general"));
  formData.append("file", file);

  const result = await workerRequest("/files/upload", {
    method: "POST",
    body: formData,
  });

  if (!result.permanentUrl || !result.objectKey) {
    throw new Error("Worker เวอร์ชันนี้ยังไม่รองรับ R2 file upload กรุณา Deploy worker.js เวอร์ชันล่าสุด");
  }
  return result;
}

export async function deleteManagedR2Files(objectKeys = []) {
  return deleteR2Files(objectKeys);
}

export async function deleteR2Files(objectKeys = []) {
  const normalizedKeys = [...new Set(
    (Array.isArray(objectKeys) ? objectKeys : [])
      .map((value) => String(value || "").trim())
      .filter(isManagedR2ObjectKey),
  )];

  if (normalizedKeys.length === 0) return { deleted: 0 };
  return workerRequest("/files", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ objectKeys: normalizedKeys }),
  });
}
