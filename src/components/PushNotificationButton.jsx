import React, { useEffect, useState } from "react";
import { Bell, BellOff, Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";
import { useScopedI18n } from "../i18n/useScopedI18n";
import {
  disablePushNotifications,
  enablePushNotifications,
  getPushCapability,
  getPushNotificationStatus,
} from "../services/pushNotificationService";

const PUSH_NOTIFICATION_TRANSLATIONS = {
  th: {
    enable: "เปิดแจ้งเตือนบนอุปกรณ์นี้",
    disable: "ปิดแจ้งเตือนบนอุปกรณ์นี้",
    enabled: "เปิดแจ้งเตือนบนอุปกรณ์นี้แล้ว",
    disabled: "ปิดแจ้งเตือนบนอุปกรณ์นี้แล้ว",
    unsupported: "อุปกรณ์หรือเบราว์เซอร์นี้ยังไม่รองรับ Push Notification",
    iosHint: "บน iPhone/iPad ให้เพิ่มเว็บลงหน้าจอโฮม แล้วเปิดจากไอคอนก่อนเปิดแจ้งเตือน",
    failed: "ตั้งค่าการแจ้งเตือนไม่สำเร็จ",
  },
  en: {
    enable: "Enable notifications on this device",
    disable: "Disable notifications on this device",
    enabled: "Notifications are enabled on this device",
    disabled: "Notifications are disabled on this device",
    unsupported: "Push notifications are not supported by this browser or device",
    iosHint: "On iPhone or iPad, add this site to the Home Screen and open it from the icon first.",
    failed: "Unable to update notification settings",
  },
  ko: {
    enable: "이 기기에서 알림 켜기",
    disable: "이 기기에서 알림 끄기",
    enabled: "이 기기에서 알림이 활성화되었습니다",
    disabled: "이 기기에서 알림이 비활성화되었습니다",
    unsupported: "이 브라우저 또는 기기는 푸시 알림을 지원하지 않습니다",
    iosHint: "iPhone/iPad에서는 홈 화면에 추가한 뒤 아이콘으로 앱을 열어 알림을 켜세요.",
    failed: "알림 설정을 변경할 수 없습니다",
  },
};

function isIosBrowserOutsideStandaloneMode() {
  if (typeof window === "undefined") return false;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const standalone = window.matchMedia?.("(display-mode: standalone)")?.matches || navigator.standalone === true;
  return ios && !standalone;
}

export default function PushNotificationButton({ userId, compact = false }) {
  const { tt } = useScopedI18n(PUSH_NOTIFICATION_TRANSLATIONS);
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const capability = getPushCapability();

  useEffect(() => {
    let active = true;
    if (!userId || !capability.supported) {
      setLoading(false);
      return undefined;
    }

    getPushNotificationStatus(userId)
      .then((status) => {
        if (active) setEnabled(Boolean(status.enabled));
      })
      .catch(() => {
        if (active) setEnabled(false);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const handleSubscriptionChange = (event) => {
      if (event.data?.type !== "TDK_PUSH_SUBSCRIPTION_CHANGED") return;
      getPushNotificationStatus(userId).then((status) => {
        if (active) setEnabled(Boolean(status.enabled));
      }).catch(() => undefined);
    };
    navigator.serviceWorker?.addEventListener("message", handleSubscriptionChange);

    return () => {
      active = false;
      navigator.serviceWorker?.removeEventListener("message", handleSubscriptionChange);
    };
  }, [capability.supported, userId]);

  const handleClick = async () => {
    if (!capability.supported) {
      toast.error(isIosBrowserOutsideStandaloneMode() ? tt("iosHint") : tt("unsupported"));
      return;
    }

    setLoading(true);
    try {
      if (enabled) {
        await disablePushNotifications();
        setEnabled(false);
        toast.success(tt("disabled"));
      } else {
        if (isIosBrowserOutsideStandaloneMode()) {
          throw new Error(tt("iosHint"));
        }
        await enablePushNotifications(userId);
        setEnabled(true);
        toast.success(tt("enabled"));
      }
    } catch (error) {
      toast.error(error?.message || tt("failed"));
    } finally {
      setLoading(false);
    }
  };

  const label = enabled ? tt("disable") : tt("enable");
  const Icon = loading ? Loader2 : enabled ? Bell : BellOff;

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading || !userId}
      className={`inline-flex items-center justify-center border transition ${
        enabled
          ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
      } ${compact ? "h-8 w-8 rounded-xl" : "h-9 w-9 rounded-2xl"} disabled:cursor-wait disabled:opacity-70`}
      aria-label={label}
      title={label}
    >
      <Icon size={15} className={loading ? "animate-spin" : ""} />
    </button>
  );
}
