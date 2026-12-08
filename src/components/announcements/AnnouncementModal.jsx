import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Megaphone,
  ShieldCheck,
  X,
} from "lucide-react";
import { useScopedI18n } from "../../i18n/useScopedI18n";
import {
  ANNOUNCEMENT_PRIORITIES,
  safeAnnouncementLink,
} from "../../lib/announcementUtils";

const COPY = {
  th: {
    title: "ประกาศจากทีม IT",
    close: "ปิดประกาศ",
    ack: "รับทราบประกาศ",
    next: "ประกาศถัดไป",
    prev: "ประกาศก่อนหน้า",
    required: "ประกาศนี้ต้องกดรับทราบก่อนดำเนินการต่อ",
    read: "อ่านเพิ่มเติม",
    saving: "กำลังบันทึก...",
    preview: "ตัวอย่าง • ยังไม่เผยแพร่",
    mediaError: "ไม่สามารถแสดงสื่อได้ กรุณาเปิดประกาศใหม่",
    acknowledged: "รับทราบแล้ว",
    date: "เริ่มประกาศ",
  },
  en: {
    title: "IT announcements",
    close: "Close announcement",
    ack: "Acknowledge",
    next: "Next announcement",
    prev: "Previous announcement",
    required: "Please acknowledge this announcement to continue.",
    read: "Learn more",
    saving: "Saving...",
    preview: "Preview • Not published",
    mediaError: "Media could not be displayed. Please reopen the announcement.",
    acknowledged: "Acknowledged",
    date: "Published from",
  },
  ko: {
    title: "IT 공지사항",
    close: "공지 닫기",
    ack: "확인했습니다",
    next: "다음 공지",
    prev: "이전 공지",
    required: "계속하려면 이 공지를 확인해 주세요.",
    read: "자세히 보기",
    saving: "저장 중...",
    preview: "미리 보기 • 게시 전",
    mediaError: "미디어를 표시할 수 없습니다. 공지를 다시 열어 주세요.",
    acknowledged: "확인 완료",
    date: "게시 시작",
  },
};

// Common focus-managed shell for reader, archive and admin preview.
export function AnnouncementOverlay({
  children,
  onClose,
  titleId,
  locked = false,
  wide = false,
}) {
  const ref = useRef(null);
  const reduceMotion = useReducedMotion();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const panel = ref.current;
    panel?.focus();
    const onKey = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (!locked) closeRef.current?.();
      }
      if (event.key !== "Tab") return;
      const nodes = [
        ...(panel?.querySelectorAll(
          'button:not(:disabled),a[href],input,select,textarea,video[controls],[tabindex="0"]',
        ) || []),
      ];
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (!first) {
        event.preventDefault();
        return;
      }
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === panel)
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last || document.activeElement === panel)
      ) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
      if (previous?.isConnected) previous.focus();
    };
  }, [locked]);
  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-md sm:p-6"
      onClick={(event) => {
        if (event.target === event.currentTarget && !locked) onClose?.();
      }}
    >
      <motion.section
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        initial={
          reduceMotion ? { opacity: 0 } : { opacity: 0, y: 28, scale: 0.94 }
        }
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={
          reduceMotion
            ? { duration: 0.1 }
            : { type: "spring", stiffness: 280, damping: 27 }
        }
        className={`relative flex max-h-[calc(100dvh-1.5rem)] w-full flex-col overflow-hidden rounded-[1.75rem] border border-white/30 bg-white text-slate-900 shadow-[0_30px_100px_-20px_rgba(0,0,0,.6)] outline-none ${wide ? "max-w-4xl" : "max-w-2xl"}`}
      >
        {children}
      </motion.section>
    </motion.div>,
    document.body,
  );
}

export default function AnnouncementModal({
  item,
  index = 0,
  total = 1,
  onClose,
  onNext,
  onPrevious,
  onAcknowledge,
  acknowledged = false,
  saving = false,
  error = "",
  preview = false,
  active = true,
}) {
  const { tt, language } = useScopedI18n(COPY);
  const locked = !preview && active && item.requires_ack && !acknowledged;
  const link = safeAnnouncementLink(item.action_url);
  const priority = item.priority || "normal";
  return (
    <AnnouncementOverlay
      onClose={onClose}
      locked={locked}
      titleId="it-announcement-title"
    >
      <div className="relative shrink-0 overflow-hidden bg-gradient-to-br from-[#153a82] via-[#2b59b0] to-indigo-500 px-5 py-4 text-white sm:px-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-16 h-40 w-40 rounded-full border-[24px] border-white/10"
        />
        <div className="relative flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-white/20 bg-white/15">
              <Megaphone size={20} />
            </span>
            <div>
              <p className="text-[10px] font-bold tracking-[.2em] text-blue-100">
                TDK • IT NEWSROOM
              </p>
              <p className="mt-0.5 text-sm font-semibold">
                {preview ? tt("preview") : tt("title")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={locked || saving}
            aria-label={tt("close")}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 transition hover:bg-white/25 focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-30"
          >
            <X size={18} />
          </button>
        </div>
      </div>
      <div className="overflow-y-auto overscroll-contain">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${item.id || "preview"}:${item.version}`}
            initial={{ opacity: 0.4 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0.4 }}
            transition={{ duration: 0.15 }}
          >
            {item.media_url ? (
              <div className="bg-slate-950">
                {item.media_type === "video" ? (
                  <video
                    key={item.media_url}
                    src={item.media_url}
                    controls
                    autoPlay
                    muted
                    playsInline
                    preload="metadata"
                    className="max-h-[40dvh] w-full object-contain"
                    aria-label={item.title}
                  />
                ) : (
                  <img
                    src={item.media_url}
                    alt={item.title}
                    className="max-h-[40dvh] w-full object-contain"
                  />
                )}
              </div>
            ) : null}
            <div className="px-5 pb-5 pt-5 sm:px-7">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${priority === "urgent" ? "border-rose-100 bg-rose-50 text-rose-700" : priority === "important" ? "border-amber-100 bg-amber-50 text-amber-800" : "border-blue-100 bg-blue-50 text-blue-700"}`}
                >
                  {ANNOUNCEMENT_PRIORITIES[priority]}
                </span>
                {acknowledged ? (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-600">
                    <ShieldCheck size={14} />
                    {tt("acknowledged")}
                  </span>
                ) : null}
              </div>
              <h2
                id="it-announcement-title"
                className="break-words text-xl font-extrabold leading-relaxed sm:text-2xl"
              >
                {item.title}
              </h2>
              {item.body ? (
                <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-slate-600">
                  {item.body}
                </p>
              ) : null}
              {item.media_path && !item.media_url ? (
                <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
                  {tt("mediaError")}
                </p>
              ) : null}
              <p className="mt-4 text-[11px] text-slate-400">
                {tt("date")}:{" "}
                {new Date(item.starts_at).toLocaleString(
                  language === "th"
                    ? "th-TH"
                    : language === "ko"
                      ? "ko-KR"
                      : "en-US",
                  { dateStyle: "medium", timeStyle: "short" },
                )}
              </p>
              {link ? (
                <a
                  href={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl border border-blue-100 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-100"
                >
                  {item.action_label || tt("read")}
                  <ExternalLink size={14} />
                </a>
              ) : null}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
      <footer className="shrink-0 border-t border-slate-100 bg-slate-50/80 p-4 sm:px-7">
        {locked ? (
          <p className="mb-3 flex items-center gap-2 text-xs text-blue-700">
            <ShieldCheck size={15} />
            {tt("required")}
          </p>
        ) : null}
        {error ? (
          <p
            role="alert"
            className="mb-3 rounded-xl bg-rose-50 p-3 text-xs text-rose-700"
          >
            {error}
          </p>
        ) : null}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onPrevious}
              disabled={!onPrevious || index === 0 || locked || saving}
              aria-label={tt("prev")}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 disabled:opacity-30"
            >
              <ChevronLeft size={18} />
            </button>
            <span className="text-xs font-semibold tabular-nums text-slate-500">
              {index + 1} / {total}
            </span>
            <button
              type="button"
              onClick={onNext}
              disabled={!onNext || index >= total - 1 || locked || saving}
              aria-label={tt("next")}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 disabled:opacity-30"
            >
              <ChevronRight size={18} />
            </button>
          </div>
          <button
            type="button"
            onClick={preview ? onClose : onAcknowledge}
            disabled={saving}
            className="ml-auto inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#2b59b0] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#244a95] disabled:opacity-50"
          >
            <ShieldCheck size={16} />
            {saving ? tt("saving") : preview ? tt("close") : tt("ack")}
          </button>
        </div>
      </footer>
    </AnnouncementOverlay>
  );
}
