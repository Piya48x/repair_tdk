import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  CalendarDays,
  ChevronRight,
  Loader2,
  Megaphone,
  RefreshCw,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { useScopedI18n } from "../../i18n/useScopedI18n";
import {
  announcementError,
  loadAnnouncements,
  loadAnnouncementReceipts,
  recordAnnouncement,
} from "../../services/announcementService";
import {
  ANNOUNCEMENT_PRIORITIES,
  isAnnouncementActive,
  receiptKey,
  shouldShowAnnouncement,
  sortAnnouncements,
} from "../../lib/announcementUtils";
import AnnouncementModal, { AnnouncementOverlay } from "./AnnouncementModal";

const COPY = {
  th: {
    title: "ประกาศ IT",
    hint: "ข่าวสารและเรื่องสำคัญจากทีม IT",
    archive: "ประกาศทั้งหมด",
    close: "ปิด",
    empty: "ยังไม่มีประกาศสำหรับคุณ",
    retry: "ลองใหม่",
    expired: "สิ้นสุดแล้ว",
    new: "ใหม่",
    loading: "กำลังโหลดประกาศ...",
    ack: "รับทราบแล้ว",
  },
  en: {
    title: "IT news",
    hint: "News and important updates from IT",
    archive: "All announcements",
    close: "Close",
    empty: "No announcements for you yet",
    retry: "Retry",
    expired: "Expired",
    new: "New",
    loading: "Loading announcements...",
    ack: "Acknowledged",
  },
  ko: {
    title: "IT 공지",
    hint: "IT 팀의 소식과 중요 안내",
    archive: "전체 공지",
    close: "닫기",
    empty: "아직 공지가 없습니다",
    retry: "다시 시도",
    expired: "종료됨",
    new: "신규",
    loading: "공지 로딩 중...",
    ack: "확인 완료",
  },
};

export default function AnnouncementCenter() {
  const { pathname } = useLocation();
  const { tt } = useScopedI18n(COPY);
  const authSurface = ["/", "/forgot-password", "/reset-password"].includes(
    pathname,
  );
  const [userId, setUserId] = useState("");
  const [items, setItems] = useState([]);
  const [receipts, setReceipts] = useState({});
  const [viewer, setViewer] = useState(null);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [receiptError, setReceiptError] = useState("");
  const [saving, setSaving] = useState(false);
  const viewerRef = useRef(null);
  viewerRef.current = viewer;
  const generation = useRef(0);
  const sessionSeen = useRef(new Set());
  const archiveRef = useRef(false);
  archiveRef.current = archiveOpen;

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (mounted) setUserId(data?.session?.user?.id || "");
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) setUserId(session?.user?.id || "");
    });
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const refresh = useCallback(async () => {
    if (!userId) return;
    const token = ++generation.current;
    setLoading(true);
    try {
      const [rows, receiptRows] = await Promise.all([
        loadAnnouncements(),
        loadAnnouncementReceipts(userId),
      ]);
      if (generation.current !== token) return;
      // Admin SELECT also permits drafts/future rows; the reader must still respect audience/schedule.
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role,is_active")
        .eq("id", userId)
        .maybeSingle();
      if (profileError) throw profileError;
      if (generation.current !== token) return;
      if (!profile || profile.is_active === false) {
        setItems([]);
        setViewer(null);
        return;
      }
      const visible = sortAnnouncements(
        rows.filter(
          (row) =>
            new Date(row.starts_at) <= new Date() &&
            (!row.target_roles?.length ||
              row.target_roles.includes(profile.role)),
        ),
      );
      const receiptMap = Object.fromEntries(
        receiptRows.map((row) => [receiptKey(row), row]),
      );
      setItems(visible);
      // Drop deleted/withdrawn items from an already-open popup as well.
      setViewer((previous) => {
        if (!previous || previous.owner !== userId) return previous;
        const currentId = previous.items[previous.index]?.id;
        const byId = new Map(visible.map((row) => [row.id, row]));
        const remaining = previous.items
          .filter((row) => byId.has(row.id))
          .map((row) => byId.get(row.id));
        if (!remaining.length) return null;
        const currentIndex = remaining.findIndex((row) => row.id === currentId);
        return {
          ...previous,
          items: remaining,
          index:
            currentIndex >= 0
              ? currentIndex
              : Math.min(previous.index, remaining.length - 1),
        };
      });
      setReceipts(receiptMap);
      setError("");
      const pending = visible.filter(
        (row) =>
          isAnnouncementActive(row) &&
          shouldShowAnnouncement(row, receiptMap[receiptKey(row)]) &&
          (row.requires_ack || !sessionSeen.current.has(receiptKey(row))),
      );
      if (
        pending.length &&
        !viewerRef.current &&
        !archiveRef.current &&
        !document.querySelector('[role="dialog"]')
      )
        setViewer({ mode: "auto", items: pending, index: 0, owner: userId });
    } catch (error) {
      if (generation.current === token) setError(announcementError(error));
    } finally {
      if (generation.current === token) setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    generation.current += 1;
    sessionSeen.current.clear();
    setItems([]);
    setReceipts({});
    setViewer(null);
    setArchiveOpen(false);
    setError("");
    setReceiptError("");
  }, [userId]);

  useEffect(() => {
    if (!userId || authSurface) return undefined;
    void refresh();
    const reload = () => {
      if (!document.hidden) void refresh();
    };
    const timer = window.setInterval(reload, 60000);
    window.addEventListener("focus", reload);
    window.addEventListener("tdk:announcements-updated", reload);
    const channel = supabase
      .channel(`it-announcements-${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "it_announcements" },
        reload,
      )
      .subscribe();
    return () => {
      generation.current += 1;
      clearInterval(timer);
      window.removeEventListener("focus", reload);
      window.removeEventListener("tdk:announcements-updated", reload);
      supabase.removeChannel(channel);
    };
  }, [userId, authSurface, refresh]);

  const current = viewer?.owner === userId ? viewer.items[viewer.index] : null;
  useEffect(() => {
    if (!current || !userId) return;
    const key = receiptKey(current);
    if (sessionSeen.current.has(key)) return;
    sessionSeen.current.add(key);
    let mounted = true;
    setReceiptError("");
    recordAnnouncement(current)
      .then((row) => {
        if (mounted)
          setReceipts((previous) => ({
            ...previous,
            [key]: {
              ...row,
              acknowledged_at:
                previous[key]?.acknowledged_at || row.acknowledged_at,
            },
          }));
      })
      .catch((error) => {
        if (mounted) setReceiptError(announcementError(error));
      });
    return () => {
      mounted = false;
    };
  }, [current?.id, current?.version, userId]);

  const advance = () => {
    setReceiptError("");
    if (!viewer) return;
    if (viewer.mode === "auto" && viewer.index < viewer.items.length - 1)
      setViewer({ ...viewer, index: viewer.index + 1 });
    else setViewer(null);
  };
  const acknowledge = async () => {
    if (!current || saving) return;
    setSaving(true);
    setReceiptError("");
    const owner = userId;
    try {
      const row = await recordAnnouncement(current, true);
      if (viewerRef.current?.owner !== owner) return;
      setReceipts((previous) => ({ ...previous, [receiptKey(current)]: row }));
      advance();
    } catch (error) {
      if (["40001", "42501"].includes(String(error?.code))) {
        viewerRef.current = null;
        setViewer(null);
        void refresh();
      } else setReceiptError(announcementError(error));
    } finally {
      setSaving(false);
    }
  };
  if (!userId || authSurface) return null;
  const unread = items.filter(
    (row) =>
      isAnnouncementActive(row) &&
      shouldShowAnnouncement(row, receipts[receiptKey(row)]),
  ).length;
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setArchiveOpen(true);
          void refresh();
        }}
        title={tt("archive")}
        className="fixed bottom-24 right-3 z-[80] inline-flex min-h-11 items-center gap-2 rounded-full border border-blue-100 bg-white/95 px-3.5 py-2.5 text-xs font-bold text-[#2b59b0] shadow-lg backdrop-blur transition hover:-translate-y-0.5 hover:bg-blue-50 sm:right-6"
      >
        <Megaphone size={17} />
        <span>{tt("title")}</span>
        {unread ? (
          <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>
      {archiveOpen && !current ? (
        <AnnouncementOverlay
          onClose={() => setArchiveOpen(false)}
          titleId="it-announcement-archive"
          wide
        >
          <header className="flex items-start justify-between gap-3 border-b border-slate-100 bg-slate-50 p-5">
            <div>
              <p className="text-[10px] font-bold tracking-[.2em] text-blue-600">
                TDK • IT NEWSROOM
              </p>
              <h2
                id="it-announcement-archive"
                className="mt-1 text-xl font-bold"
              >
                {tt("archive")}
              </h2>
              <p className="mt-1 text-xs text-slate-500">{tt("hint")}</p>
            </div>
            <button
              type="button"
              onClick={() => setArchiveOpen(false)}
              aria-label={tt("close")}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white"
            >
              <X size={17} />
            </button>
          </header>
          <div className="overflow-y-auto p-4 sm:p-5">
            {error ? (
              <div
                role="alert"
                className="mb-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900"
              >
                {error}
                <button
                  type="button"
                  onClick={refresh}
                  className="ml-2 inline-flex items-center gap-1 font-bold"
                >
                  <RefreshCw size={13} />
                  {tt("retry")}
                </button>
              </div>
            ) : null}
            {loading && !items.length ? (
              <p
                role="status"
                className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500"
              >
                <Loader2 size={18} className="animate-spin" />
                {tt("loading")}
              </p>
            ) : !items.length ? (
              <div className="py-12 text-center text-slate-400">
                <Megaphone size={32} className="mx-auto mb-3" />
                <p className="text-sm">{tt("empty")}</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {items.map((item, index) => (
                  <button
                    key={receiptKey(item)}
                    type="button"
                    onClick={() => {
                      setViewer({
                        mode: "manual",
                        items,
                        index,
                        owner: userId,
                      });
                      setReceiptError("");
                    }}
                    className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-left transition hover:border-blue-300 hover:shadow-md"
                  >
                    {item.media_url && item.media_type === "image" ? (
                      <img
                        src={item.media_url}
                        alt=""
                        loading="lazy"
                        className="h-36 w-full bg-slate-50 object-contain"
                      />
                    ) : (
                      <div className="flex h-24 items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 text-blue-500">
                        <Megaphone size={30} />
                      </div>
                    )}
                    <div className="w-full p-4">
                      <div className="mb-2 flex flex-wrap gap-2 text-[10px] font-bold">
                        <span className="rounded-full bg-blue-50 px-2 py-1 text-blue-700">
                          {ANNOUNCEMENT_PRIORITIES[item.priority]}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-500">
                          {!isAnnouncementActive(item)
                            ? tt("expired")
                            : receipts[receiptKey(item)]?.acknowledged_at
                              ? tt("ack")
                              : shouldShowAnnouncement(
                                    item,
                                    receipts[receiptKey(item)],
                                  )
                                ? tt("new")
                                : ""}
                        </span>
                      </div>
                      <h3 className="break-words text-sm font-bold leading-6 text-slate-800">
                        {item.title}
                      </h3>
                      <p className="mt-2 line-clamp-2 break-words text-xs leading-5 text-slate-500">
                        {item.body}
                      </p>
                      <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays size={12} />
                          {new Date(item.starts_at).toLocaleDateString()}
                        </span>
                        <ChevronRight size={16} className="text-blue-500" />
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </AnnouncementOverlay>
      ) : null}
      {current ? (
        <AnnouncementModal
          item={current}
          index={viewer.index}
          total={viewer.items.length}
          active={isAnnouncementActive(current)}
          acknowledged={Boolean(receipts[receiptKey(current)]?.acknowledged_at)}
          saving={saving}
          error={receiptError}
          onClose={advance}
          onNext={() => {
            setReceiptError("");
            setViewer({ ...viewer, index: viewer.index + 1 });
          }}
          onPrevious={() => {
            setReceiptError("");
            setViewer({ ...viewer, index: viewer.index - 1 });
          }}
          onAcknowledge={acknowledge}
        />
      ) : null}
    </>
  );
}
