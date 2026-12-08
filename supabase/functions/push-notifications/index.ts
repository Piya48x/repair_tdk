import { createClient } from "npm:@supabase/supabase-js@2.93.3";
import webpush from "npm:web-push@3.6.7";

type DatabaseWebhookPayload = {
  type?: "INSERT" | "UPDATE" | "DELETE";
  table?: string;
  schema?: string;
  record?: Record<string, unknown> | null;
  old_record?: Record<string, unknown> | null;
};

type PushPayload = {
  title: string;
  body: string;
  type: string;
  url: string;
  tag: string;
  roomId?: string;
  ticketId?: string;
  renotify?: boolean;
  requireInteraction?: boolean;
  badgeCount?: number;
};

type PushPreference = "chat_messages" | "ticket_messages" | "ticket_updates" | "new_tickets";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const WEBHOOK_SECRET = Deno.env.get("WEBHOOK_SECRET") || "";
const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY") || "";
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY") || "";
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") || "mailto:it@tdk.local";

if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
}

const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function uniqueUserIds(values: unknown[]) {
  return [...new Set(values.map((value) => String(value || "").trim()).filter(Boolean))];
}

function cleanText(value: unknown, fallback = "") {
  return String(value || "").replace(/\s+/g, " ").trim() || fallback;
}

function messagePreview(record: Record<string, unknown>, showPreview: boolean) {
  if (!showPreview) return "แตะเพื่อเปิดอ่านข้อความ";
  const message = cleanText(record.message);
  if (message) return message.slice(0, 140);
  if (record.type === "image" || record.image_url) return "ส่งรูปภาพ";
  if (record.type === "file" || record.file_url) return cleanText(record.file_name, "ส่งไฟล์แนบ").slice(0, 140);
  return "มีข้อความใหม่";
}

async function profileName(userId: string) {
  if (!userId) return "ผู้ใช้งาน";
  const { data } = await admin.from("profiles").select("*").eq("id", userId).maybeSingle();
  return cleanText(
    data?.full_name || data?.employee_code || data?.email,
    "ผู้ใช้งาน",
  );
}

async function sendToUsers(
  userIds: string[],
  preference: PushPreference,
  payloadFactory: (subscription: Record<string, unknown>) => PushPayload,
) {
  const recipients = uniqueUserIds(userIds);
  if (!recipients.length) return { sent: 0, failed: 0 };

  const { data: subscriptions, error } = await admin
    .from("push_subscriptions")
    .select("id,user_id,endpoint,p256dh,auth,show_preview")
    .in("user_id", recipients)
    .eq("enabled", true)
    .eq(preference, true);
  if (error) throw error;

  let sent = 0;
  let failed = 0;
  await Promise.all((subscriptions || []).map(async (subscription) => {
    try {
      await webpush.sendNotification(
        {
          endpoint: String(subscription.endpoint),
          keys: {
            p256dh: String(subscription.p256dh),
            auth: String(subscription.auth),
          },
        },
        JSON.stringify(payloadFactory(subscription)),
        { TTL: 300, urgency: "high" },
      );
      sent += 1;
      await admin
        .from("push_subscriptions")
        .update({ last_used_at: new Date().toISOString() })
        .eq("id", subscription.id);
    } catch (error) {
      failed += 1;
      const statusCode = Number((error as { statusCode?: number })?.statusCode || 0);
      if (statusCode === 404 || statusCode === 410) {
        await admin.from("push_subscriptions").delete().eq("id", subscription.id);
      } else {
        console.error("Web Push delivery failed", { statusCode, subscriptionId: subscription.id });
      }
    }
  }));

  return { sent, failed };
}

async function chatRecipients(record: Record<string, unknown>) {
  const roomId = String(record.room_id || "");
  const senderId = String(record.sender_id || "");
  const { data: room } = await admin
    .from("chat_rooms")
    .select("id,user1_id,user2_id,room_type,room_name")
    .eq("id", roomId)
    .maybeSingle();
  if (!room) return { roomId, senderId, roomName: "", recipientIds: [] as string[] };

  let memberIds = uniqueUserIds([room.user1_id, room.user2_id]);
  if (String(room.room_type || "").toLowerCase() === "group") {
    const { data: members } = await admin
      .from("chat_room_members")
      .select("user_id")
      .eq("room_id", roomId);
    memberIds = uniqueUserIds([...memberIds, ...(members || []).map((item) => item.user_id)]);
  }

  return {
    roomId,
    senderId,
    roomName: cleanText(room.room_name),
    recipientIds: memberIds.filter((id) => id !== senderId),
  };
}

async function ticketRecord(ticketId: unknown) {
  const id = String(ticketId || "");
  if (!id) return null;
  const { data } = await admin.from("tickets").select("*").eq("id", id).maybeSingle();
  return data;
}

async function creatorIdFromTicket(ticket: Record<string, unknown> | null) {
  const directId = cleanText(ticket?.creator_id);
  if (directId) return directId;
  const reporterEmail = cleanText(ticket?.reporter_email).toLowerCase();
  if (!reporterEmail) return "";
  const { data } = await admin.from("profiles").select("id").ilike("email", reporterEmail).maybeSingle();
  return cleanText(data?.id);
}

async function handleChatMessage(record: Record<string, unknown>) {
  const { roomId, senderId, roomName, recipientIds } = await chatRecipients(record);
  if (!recipientIds.length) return { sent: 0, failed: 0 };
  const senderName = await profileName(senderId);

  return sendToUsers(recipientIds, "chat_messages", (subscription) => ({
    title: roomName ? `${roomName} · ${senderName}` : `ข้อความใหม่จาก ${senderName}`,
    body: messagePreview(record, Boolean(subscription.show_preview)),
    type: "chat_message",
    roomId,
    url: `/dashboard?pushChatRoom=${encodeURIComponent(roomId)}`,
    tag: `chat-room-${roomId}`,
    renotify: true,
  }));
}

async function handleTicketMessage(record: Record<string, unknown>) {
  const ticket = await ticketRecord(record.ticket_id);
  if (!ticket) return { sent: 0, failed: 0 };
  const senderId = cleanText(record.sender_id);
  const creatorId = await creatorIdFromTicket(ticket);
  const assignedId = cleanText(ticket.assigned_to);
  const senderName = cleanText(record.sender_name) || await profileName(senderId);
  const ticketId = String(ticket.id || record.ticket_id || "");
  const ticketNo = cleanText(ticket.ticket_no, `Ticket #${ticketId}`);
  const results = [];

  if (creatorId && creatorId !== senderId) {
    results.push(await sendToUsers([creatorId], "ticket_messages", (subscription) => ({
      title: `ข้อความใหม่ใน ${ticketNo}`,
      body: `${senderName}: ${messagePreview(record, Boolean(subscription.show_preview))}`,
      type: "ticket_message",
      ticketId,
      url: `/dashboard/ticket-history?pushTicketId=${encodeURIComponent(ticketId)}`,
      tag: `ticket-chat-${ticketId}`,
      renotify: true,
    })));
  }

  if (assignedId && assignedId !== senderId && assignedId !== creatorId) {
    results.push(await sendToUsers([assignedId], "ticket_messages", (subscription) => ({
      title: `ข้อความใหม่ใน ${ticketNo}`,
      body: `${senderName}: ${messagePreview(record, Boolean(subscription.show_preview))}`,
      type: "ticket_message",
      ticketId,
      url: `/admin-dashboard?pushTicketId=${encodeURIComponent(ticketId)}`,
      tag: `ticket-chat-${ticketId}`,
      renotify: true,
    })));
  }

  return results.reduce((total, item) => ({ sent: total.sent + item.sent, failed: total.failed + item.failed }), { sent: 0, failed: 0 });
}

function ticketStatusLabel(status: unknown) {
  const normalized = cleanText(status).toUpperCase();
  if (normalized === "NEW") return "งานใหม่";
  if (normalized === "IN_PROGRESS") return "กำลังดำเนินการ";
  if (["CLOSED", "COMPLETED"].includes(normalized)) return "ดำเนินการเสร็จแล้ว";
  if (normalized === "REJECTED") return "ไม่อนุมัติ";
  return normalized || "มีการอัปเดต";
}

async function handleNewTicket(record: Record<string, unknown>) {
  const { data: supportProfiles } = await admin
    .from("profiles")
    .select("id,role")
    .in("role", ["it_support", "it_manager", "admin"]);
  const recipientIds = uniqueUserIds((supportProfiles || []).map((profile) => profile.id));
  const ticketId = String(record.id || "");
  const ticketNo = cleanText(record.ticket_no, `Ticket #${ticketId}`);

  return sendToUsers(recipientIds, "new_tickets", (subscription) => ({
    title: `มีงานแจ้งซ่อมใหม่ · ${ticketNo}`,
    body: Boolean(subscription.show_preview)
      ? cleanText(record.title, "แตะเพื่อดูรายละเอียด").slice(0, 140)
      : "แตะเพื่อเปิดดูรายละเอียดงาน",
    type: "new_ticket",
    ticketId,
    url: `/admin-dashboard?pushTicketId=${encodeURIComponent(ticketId)}`,
    tag: `new-ticket-${ticketId}`,
    renotify: true,
    requireInteraction: cleanText(record.priority).toLowerCase() === "critical",
  }));
}

async function handleTicketUpdate(record: Record<string, unknown>, oldRecord: Record<string, unknown>) {
  const statusChanged = cleanText(record.status) !== cleanText(oldRecord.status);
  const assigneeChanged = cleanText(record.assigned_to) !== cleanText(oldRecord.assigned_to);
  const priorityChanged = cleanText(record.priority) !== cleanText(oldRecord.priority);
  if (!statusChanged && !assigneeChanged && !priorityChanged) return { sent: 0, failed: 0 };

  const creatorId = await creatorIdFromTicket(record);
  const assignedId = cleanText(record.assigned_to);
  const ticketId = String(record.id || "");
  const ticketNo = cleanText(record.ticket_no, `Ticket #${ticketId}`);
  const body = statusChanged
    ? `สถานะ: ${ticketStatusLabel(record.status)}`
    : assigneeChanged
      ? "มีการมอบหมายผู้รับผิดชอบ"
      : `ปรับความสำคัญเป็น ${cleanText(record.priority)}`;
  const results = [];

  if (creatorId) {
    results.push(await sendToUsers([creatorId], "ticket_updates", () => ({
      title: `${ticketNo} มีการอัปเดต`,
      body,
      type: "ticket_update",
      ticketId,
      url: `/dashboard/ticket-history?pushTicketId=${encodeURIComponent(ticketId)}`,
      tag: `ticket-update-${ticketId}`,
      renotify: true,
    })));
  }

  if (assignedId && assignedId !== creatorId) {
    results.push(await sendToUsers([assignedId], "ticket_updates", () => ({
      title: `${ticketNo} มีการอัปเดต`,
      body,
      type: "ticket_update",
      ticketId,
      url: `/admin-dashboard?pushTicketId=${encodeURIComponent(ticketId)}`,
      tag: `ticket-update-${ticketId}`,
      renotify: true,
    })));
  }

  return results.reduce((total, item) => ({ sent: total.sent + item.sent, failed: total.failed + item.failed }), { sent: 0, failed: 0 });
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !WEBHOOK_SECRET) {
    return Response.json({ error: "Push function is not configured" }, { status: 503 });
  }

  const suppliedSecret = request.headers.get("x-webhook-secret") || "";
  if (suppliedSecret !== WEBHOOK_SECRET) return new Response("Unauthorized", { status: 401 });

  try {
    const payload = await request.json() as DatabaseWebhookPayload;
    const table = cleanText(payload.table);
    const eventType = cleanText(payload.type).toUpperCase();
    const record = payload.record || {};
    const oldRecord = payload.old_record || {};
    let result = { sent: 0, failed: 0 };

    if (table === "chat_messages" && eventType === "INSERT") {
      result = await handleChatMessage(record);
    } else if (table === "ticket_messages" && eventType === "INSERT") {
      result = await handleTicketMessage(record);
    } else if (table === "tickets" && eventType === "INSERT") {
      result = await handleNewTicket(record);
    } else if (table === "tickets" && eventType === "UPDATE") {
      result = await handleTicketUpdate(record, oldRecord);
    }

    return Response.json({ ok: true, table, eventType, ...result });
  } catch (error) {
    console.error("Push webhook failed", error);
    return Response.json({ error: "Push webhook failed" }, { status: 500 });
  }
});
