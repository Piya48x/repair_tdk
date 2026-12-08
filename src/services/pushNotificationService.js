import { supabase } from "../lib/supabaseClient";

const PUSH_ENABLED_KEY = "tdk:push-notifications-enabled";
const VAPID_PUBLIC_KEY = String(import.meta.env.VITE_VAPID_PUBLIC_KEY || "").trim();

function urlBase64ToUint8Array(value) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map((character) => character.charCodeAt(0)));
}

function serializeSubscription(subscription) {
  const json = subscription.toJSON();
  return {
    endpoint: json.endpoint || subscription.endpoint,
    expirationTime: json.expirationTime || null,
    p256dh: json.keys?.p256dh || "",
    auth: json.keys?.auth || "",
  };
}

function rememberPushState(enabled) {
  try {
    localStorage.setItem(PUSH_ENABLED_KEY, enabled ? "1" : "0");
  } catch {
    // Storage can be unavailable in private browsing modes.
  }
}

export function hasRegisteredPushNotifications() {
  try {
    return localStorage.getItem(PUSH_ENABLED_KEY) === "1";
  } catch {
    return false;
  }
}

export function getPushCapability() {
  const supported =
    typeof window !== "undefined" &&
    window.isSecureContext &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window;

  return {
    supported,
    permission: supported ? Notification.permission : "unsupported",
    configured: Boolean(VAPID_PUBLIC_KEY),
  };
}

async function getRegistration() {
  await navigator.serviceWorker.register("/push-sw.js");
  return navigator.serviceWorker.ready;
}

async function saveSubscription(subscription, userId) {
  if (!subscription || !userId) return;
  const serialized = serializeSubscription(subscription);
  const { error } = await supabase.rpc("register_push_subscription", {
    _endpoint: serialized.endpoint,
    _p256dh: serialized.p256dh,
    _auth: serialized.auth,
    _expiration_time: serialized.expirationTime,
    _user_agent: navigator.userAgent,
    _device_name: navigator.platform || "Web browser",
  });
  if (error) throw error;
  rememberPushState(true);
}

export async function getPushNotificationStatus(userId, { sync = true } = {}) {
  const capability = getPushCapability();
  if (!capability.supported) return { ...capability, enabled: false };
  if (capability.permission !== "granted") {
    rememberPushState(false);
    return { ...capability, enabled: false };
  }

  const registration = await getRegistration();
  const subscription = await registration.pushManager.getSubscription();
  if (subscription && sync && userId) await saveSubscription(subscription, userId);
  rememberPushState(Boolean(subscription));
  return { ...capability, enabled: Boolean(subscription), subscription };
}

export async function enablePushNotifications(userId) {
  const capability = getPushCapability();
  if (!capability.supported) {
    throw new Error("เบราว์เซอร์หรือการเชื่อมต่อนี้ยังไม่รองรับ Push Notification");
  }
  if (!capability.configured) {
    throw new Error("ยังไม่ได้ตั้งค่า VITE_VAPID_PUBLIC_KEY สำหรับระบบ Push");
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    rememberPushState(false);
    throw new Error("ไม่ได้รับอนุญาตให้ส่งการแจ้งเตือน กรุณาเปิดสิทธิ์ Notification ในการตั้งค่าเบราว์เซอร์");
  }

  const registration = await getRegistration();
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    });
  }

  await saveSubscription(subscription, userId);
  return subscription;
}

export async function disablePushNotifications() {
  const capability = getPushCapability();
  if (!capability.supported) return;

  const registration = await getRegistration();
  const subscription = await registration.pushManager.getSubscription();
  if (subscription) {
    const { error } = await supabase.rpc("unregister_push_subscription", {
      _endpoint: subscription.endpoint,
    });
    if (error) throw error;
    await subscription.unsubscribe();
  }
  rememberPushState(false);
}
