import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, Check, Filter, RotateCcw, X } from "lucide-react";
import { useScopedI18n } from "../../../i18n/useScopedI18n";

const EMPTY_FILTERS = { status: "ALL", priority: "ALL", department: "ALL", assigned: "ALL" };
const COPY = {
  th: {
    title: "กรองรายการงาน", hint: "เลือกเงื่อนไข แล้วกดแสดงผลเพื่อค้นหางานที่ต้องการ",
    conditions: "เงื่อนไขงาน", status: "สถานะ", priority: "ความสำคัญ", department: "แผนก", assigned: "ผู้รับผิดชอบ",
    all: "ทั้งหมด", new: "งานใหม่", active: "กำลังดำเนินการ", closed: "ปิดงานแล้ว", urgent: "ด่วน", normal: "ปกติ", low: "ต่ำ",
    dates: "ช่วงวันที่", start: "ตั้งแต่วันที่", end: "ถึงวันที่", today: "วันนี้", week: "7 วันล่าสุด", month: "เดือนนี้", anyDate: "ทุกช่วงเวลา",
    reset: "ล้างเงื่อนไข", apply: "แสดงผล", cancel: "ยกเลิก", close: "ปิดตัวกรอง", invalid: "วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่มต้น",
    count: "เลือก {{count}} เงื่อนไข", none: "แสดงทุกเงื่อนไขในหน้านี้",
  },
  en: {
    title: "Filter tickets", hint: "Choose your criteria, then apply to find the tickets you need.",
    conditions: "Ticket criteria", status: "Status", priority: "Priority", department: "Department", assigned: "Assignee",
    all: "All", new: "New", active: "In progress", closed: "Closed", urgent: "Urgent", normal: "Normal", low: "Low",
    dates: "Date range", start: "From", end: "To", today: "Today", week: "Last 7 days", month: "This month", anyDate: "Any time",
    reset: "Clear filters", apply: "Apply filters", cancel: "Cancel", close: "Close filters", invalid: "The end date must not be before the start date.",
    count: "{{count}} criteria selected", none: "Show all tickets in this view",
  },
  ko: {
    title: "티켓 필터", hint: "조건을 선택한 후 적용하여 원하는 작업을 찾으세요.",
    conditions: "작업 조건", status: "상태", priority: "우선순위", department: "부서", assigned: "담당자",
    all: "전체", new: "신규", active: "진행 중", closed: "종료", urgent: "긴급", normal: "보통", low: "낮음",
    dates: "날짜 범위", start: "시작일", end: "종료일", today: "오늘", week: "최근 7일", month: "이번 달", anyDate: "전체 기간",
    reset: "필터 지우기", apply: "필터 적용", cancel: "취소", close: "필터 닫기", invalid: "종료일은 시작일보다 빠를 수 없습니다.",
    count: "{{count}}개 조건 선택", none: "이 화면의 모든 작업 표시",
  },
};

const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export default function TicketFilterModal({ theme, filters, dateRange, departments, assignees, onClose, onApply }) {
  const { tt } = useScopedI18n(COPY);
  const [draft, setDraft] = useState(() => ({ ...filters }));
  const [dates, setDates] = useState(() => ({ ...dateRange }));
  const panelRef = useRef(null);
  const closeRef = useRef(null);
  const dark = theme === "dark";
  const invalidRange = Boolean(dates.start && dates.end && dates.end < dates.start);
  const count = Object.values(draft).filter((value) => value !== "ALL").length + Number(Boolean(dates.start || dates.end));
  const inputClass = `min-h-11 w-full rounded-xl border px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 ${dark ? "border-slate-600 bg-slate-800 text-slate-100 [color-scheme:dark]" : "border-slate-200 bg-white text-slate-800"}`;
  const muted = dark ? "text-slate-400" : "text-slate-500";

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKeyDown = (event) => {
      if (event.key === "Escape") { event.preventDefault(); onClose(); }
      if (event.key !== "Tab") return;
      const elements = panelRef.current?.querySelectorAll('button:not(:disabled), select, input, [tabindex="0"]');
      if (!elements?.length) return;
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [onClose]);

  const selectRange = (range) => {
    if (range === "all") { setDates({ start: "", end: "" }); return; }
    const end = new Date();
    const start = new Date(end);
    if (range === "week") start.setDate(start.getDate() - 6);
    if (range === "month") start.setDate(1);
    setDates({ start: dateKey(start), end: dateKey(end) });
  };
  const fields = [
    { key: "status", label: tt("status"), options: [["NEW", tt("new")], ["IN_PROGRESS", tt("active")], ["CLOSED", tt("closed")]] },
    { key: "priority", label: tt("priority"), options: [["urgent", tt("urgent")], ["normal", tt("normal")], ["low", tt("low")]] },
    { key: "department", label: tt("department"), options: departments.map((value) => [value, value]) },
    { key: "assigned", label: tt("assigned"), options: assignees.map((value) => [value, value]) },
  ];

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/45 p-3 backdrop-blur-sm sm:p-6" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <form ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="ticket-filter-title" aria-describedby="ticket-filter-hint" onSubmit={(event) => { event.preventDefault(); if (!invalidRange) onApply(draft, dates); }} className={`flex max-h-[calc(100dvh-1.5rem)] w-full max-w-xl flex-col overflow-hidden rounded-3xl border shadow-2xl ${dark ? "border-slate-700 bg-slate-900 text-slate-100" : "border-slate-200 bg-white text-slate-900"}`}>
        <header className={`flex shrink-0 items-start gap-3 border-b p-5 ${dark ? "border-slate-700 bg-slate-800/40" : "border-slate-100 bg-slate-50/60"}`}>
          <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${dark ? "bg-blue-500/15 text-blue-300" : "bg-blue-50 text-[#2b59b0]"}`}><Filter size={21} /></span>
          <div className="min-w-0 flex-1"><h2 id="ticket-filter-title" className="text-lg font-bold">{tt("title")}</h2><p id="ticket-filter-hint" className={`mt-1 text-xs leading-5 ${muted}`}>{tt("hint")}</p></div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label={tt("close")} className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${dark ? "border-slate-600 hover:bg-slate-700" : "border-slate-200 bg-white hover:bg-slate-100"}`}><X size={17} /></button>
        </header>
        <div className="space-y-5 overflow-y-auto p-5">
          <fieldset><legend className="mb-3 text-sm font-bold">{tt("conditions")}</legend><div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {fields.map((field) => <label key={field.key} className="min-w-0"><span className={`mb-1.5 block text-xs font-semibold ${muted}`}>{field.label}</span><select value={draft[field.key]} onChange={(event) => setDraft((previous) => ({ ...previous, [field.key]: event.target.value }))} className={inputClass}><option value="ALL">{tt("all")}</option>{draft[field.key] !== "ALL" && !field.options.some(([value]) => value === draft[field.key]) ? <option value={draft[field.key]}>{draft[field.key]}</option> : null}{field.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>)}
          </div></fieldset>
          <fieldset className={`rounded-2xl border p-4 ${dark ? "border-slate-700 bg-slate-800/30" : "border-slate-100 bg-slate-50/70"}`}>
            <legend className="px-1 text-sm font-bold"><span className="inline-flex items-center gap-2"><CalendarDays size={16} className="text-blue-500" />{tt("dates")}</span></legend>
            <div className="mb-4 flex flex-wrap gap-2">{[["today", "today"], ["week", "week"], ["month", "month"], ["all", "anyDate"]].map(([range, label]) => <button key={range} type="button" onClick={() => selectRange(range)} className={`min-h-9 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${dark ? "border-slate-600 bg-slate-800 hover:border-blue-400" : "border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-700"}`}>{tt(label)}</button>)}</div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><label className="min-w-0"><span className={`mb-1.5 block text-xs font-semibold ${muted}`}>{tt("start")}</span><input type="date" value={dates.start || ""} onChange={(event) => setDates((previous) => ({ ...previous, start: event.target.value }))} className={inputClass} /></label><label className="min-w-0"><span className={`mb-1.5 block text-xs font-semibold ${muted}`}>{tt("end")}</span><input type="date" value={dates.end || ""} min={dates.start || undefined} onChange={(event) => setDates((previous) => ({ ...previous, end: event.target.value }))} className={inputClass} aria-invalid={invalidRange} aria-describedby={invalidRange ? "ticket-filter-date-error" : undefined} /></label></div>
            {invalidRange ? <p id="ticket-filter-date-error" role="alert" className="mt-2 text-xs text-rose-500">{tt("invalid")}</p> : null}
          </fieldset>
        </div>
        <footer className={`shrink-0 border-t p-5 ${dark ? "border-slate-700 bg-slate-800/40" : "border-slate-100 bg-slate-50/60"}`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><p className={`text-xs ${muted}`}>{count ? tt("count", { count }) : tt("none")}</p><button type="button" onClick={() => { setDraft({ ...EMPTY_FILTERS }); setDates({ start: "", end: "" }); }} className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold ${dark ? "text-blue-300 hover:bg-slate-700" : "text-blue-700 hover:bg-blue-50"}`}><RotateCcw size={13} />{tt("reset")}</button></div>
          <div className="grid grid-cols-2 gap-3"><button type="button" onClick={onClose} className={`min-h-11 rounded-xl border px-3 py-2.5 text-sm font-semibold ${dark ? "border-slate-600 hover:bg-slate-700" : "border-slate-200 bg-white hover:bg-slate-100"}`}>{tt("cancel")}</button><button type="submit" disabled={invalidRange} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#2b59b0] px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-[#244a95] disabled:cursor-not-allowed disabled:opacity-50"><Check size={16} />{tt("apply")}</button></div>
        </footer>
      </form>
    </div>, document.body,
  );
}
