import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, AlertTriangle, ChevronRight, CloudFog, CloudRain, ExternalLink, HardDrive, KeyRound,
  LoaderCircle, MapPin, Maximize2, Moon, PanelRightOpen, Pause,
  Play, RefreshCw, RotateCw, ShieldCheck, Sun, TicketCheck, X,
} from "lucide-react";
import { useI18n } from "../../i18n/LanguageProvider";
import { useReportsLayout } from "./ReportsLayoutContext";
import { getReportLocale } from "./reportLocale";

const ZONE_ORDER = ["main_office", "production", "gate"];
const ENVIRONMENT_OPTIONS = [["day", Sun], ["night", Moon], ["rain", CloudRain], ["fog", CloudFog]];
const STATUS_STYLES = {
  green: { label: "Normal", dot: "bg-emerald-500", badge: "border-emerald-200/80 bg-emerald-50/90 text-emerald-700" },
  yellow: { label: "Watch", dot: "bg-amber-500", badge: "border-amber-200/80 bg-amber-50/90 text-amber-700" },
  red: { label: "Attention", dot: "bg-rose-500", badge: "border-rose-200/80 bg-rose-50/90 text-rose-700" },
};
const ZONE_PATTERNS = {
  main_office: /main\s*office|office|admin|management|สำนักงาน|ออฟฟิศ|บริหาร/i,
  production: /production|factory|doke|assy|assembly|line|plant|shop\s*floor|ผลิต|โรงงาน|ไลน์/i,
  gate: /gate|security|entrance|guard|checkpoint|ประตู|รปภ|ทางเข้า/i,
};

function buildMapUrl(embedded) {
  const base = String(import.meta.env.BASE_URL || "/").replace(/\/?$/, "/");
  return `${base}factory-map/index.html?embed=${embedded ? "1" : "0"}&view=aerial`;
}
function asNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}
function normalizeStatus(value) {
  return String(value || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
}
function isClosedTicket(ticket) {
  return ["closed", "completed", "resolved", "cancelled", "canceled"].includes(normalizeStatus(ticket?.status));
}
function isTicketOverdue(ticket) {
  if (isClosedTicket(ticket)) return false;
  const due = new Date(ticket?.due_at || ticket?.sla_due_at || ticket?.target_date || "");
  return Number.isFinite(due.getTime()) && due.getTime() < Date.now();
}
function searchableRowText(row) {
  if (!row || typeof row !== "object") return "";
  const keys = [
    "factory", "location", "building", "floor", "room", "department", "department_name",
    "asset_name", "asset_type", "category", "category_name", "title", "subject", "description",
    "issue_description", "area", "zone", "site", "assigned_department",
  ];
  return keys.map((key) => row[key]).filter(Boolean).join(" ");
}
function rowsForZone(rows, zoneId) {
  const pattern = ZONE_PATTERNS[zoneId];
  return rows.filter((row) => pattern.test(searchableRowText(row)));
}
function zoneStatus(openCount, overdueCount, signalCount = 0) {
  if (overdueCount > 0) return "red";
  if (openCount > 0 || signalCount > 0) return "yellow";
  return "green";
}

function getAssetStatusMeta(row, thai) {
  const status = normalizeStatus(row?.key || row?.label || row?.name);
  if (["in_use", "active", "assigned", "deployed"].includes(status)) {
    return { label: thai ? "ใช้งาน" : "In use", text: "text-emerald-700", bar: "bg-emerald-500" };
  }
  if (["spare", "available", "ready"].includes(status)) {
    return { label: thai ? "สำรอง" : "Spare", text: "text-indigo-700", bar: "bg-indigo-500" };
  }
  if (["broken", "damaged", "repair", "under_repair"].includes(status)) {
    return { label: thai ? "ชำรุด" : "Broken", text: "text-rose-700", bar: "bg-rose-500" };
  }
  return {};
}

function buildRecentMonthlySeries(rows, valueForRow = () => 1) {
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
    return { key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`, value: 0 };
  });
  const byKey = new Map(months.map((month) => [month.key, month]));
  rows.forEach((row) => {
    const rawDate = row?.created_at || row?.registered_at || row?.purchase_date || row?.updated_at;
    const date = new Date(rawDate || "");
    if (!Number.isFinite(date.getTime())) return;
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const month = byKey.get(key);
    if (month) month.value += Math.max(0, asNumber(valueForRow(row)));
  });
  return months.map((month) => month.value);
}

function percentDelta(series) {
  const current = asNumber(series.at(-1));
  const previous = asNumber(series.at(-2));
  if (previous <= 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
}

function CountUpValue({ value, formatCount, reduceMotion }) {
  const numericValue = asNumber(value);
  const [displayValue, setDisplayValue] = useState(reduceMotion ? numericValue : 0);
  useEffect(() => {
    if (reduceMotion) {
      setDisplayValue(numericValue);
      return undefined;
    }
    let frame = 0;
    const startedAt = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - startedAt) / 1000);
      const eased = 1 - ((1 - progress) ** 3);
      setDisplayValue(Math.round(numericValue * eased));
      if (progress < 1) frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [numericValue, reduceMotion]);
  return formatCount(displayValue);
}

function Sparkline({ values, tone = "blue" }) {
  const safeValues = values.length ? values.map(asNumber) : [0, 0];
  const min = Math.min(...safeValues);
  const max = Math.max(...safeValues);
  const span = Math.max(1, max - min);
  const points = safeValues.map((value, index) => {
    const x = safeValues.length === 1 ? 50 : (index / (safeValues.length - 1)) * 100;
    const y = 28 - (((value - min) / span) * 23);
    return `${x},${y}`;
  }).join(" ");
  const colors = { blue: "#2563eb", emerald: "#059669", violet: "#7c3aed", amber: "#d97706" };
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="h-5 w-full" aria-hidden="true">
      <polyline points={points} fill="none" stroke={colors[tone] || colors.blue} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function PanelMetricGrid({ items, formatCount, animate }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 p-4">
      {items.map(([Icon, label, value, tone = "text-blue-700", raw = false, cardClass = "bg-slate-50/90"]) => (
        <div key={label} className={`rounded-xl border border-slate-200/80 px-3.5 py-3 ${cardClass}`}>
          <div className={`flex items-center gap-1.5 ${tone}`}><Icon size={14} /><span className="truncate text-[11px] font-bold">{label}</span></div>
          <p className="mt-1.5 truncate text-xl font-black text-slate-950">{raw ? value : formatCount(value)}</p>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/90"><div className={`h-full rounded-full bg-current transition-[width] duration-[600ms] ${tone}`} style={{ width: animate ? `${Math.min(100, Math.max(8, asNumber(value)))}%` : "0%" }} /></div>
        </div>
      ))}
    </div>
  );
}

function CountBars({ title, rows, formatCount, emptyLabel, animate = true, rowMeta }) {
  const maxValue = Math.max(1, ...rows.map((row) => asNumber(row?.value ?? row?.count)));
  return (
    <section className="border-t border-slate-200/70 p-4">
      <p className="mb-2.5 text-[11px] font-black uppercase tracking-[0.14em] text-slate-400">{title}</p>
      {rows.length ? <div className="space-y-2">{rows.map((row, index) => {
        const value = asNumber(row?.value ?? row?.count);
        const meta = rowMeta?.(row) || {};
        return <div key={`${row?.label || row?.name || "row"}-${index}`}><div className="mb-1 flex items-center justify-between gap-3 text-[11px]"><span className={`truncate font-bold ${meta.text || "text-slate-600"}`}>{meta.label || row?.label || row?.name || "-"}</span><strong className="text-slate-900">{formatCount(value)}</strong></div><div className="h-1.5 overflow-hidden rounded-full bg-slate-200/80"><div className={`h-full rounded-full transition-[width] duration-[600ms] ${meta.bar || "bg-blue-600"}`} style={{ width: animate ? `${Math.max(3, Math.round((value / maxValue) * 100))}%` : "0%" }} /></div></div>;
      })}</div> : <p className="py-3 text-center text-[11px] text-slate-400">{emptyLabel}</p>}
    </section>
  );
}

function RecordList({ title, rows, emptyLabel, renderRow }) {
  return (
    <section className="border-t border-slate-200/70 p-4">
      <p className="mb-2.5 text-[11px] font-black uppercase tracking-[0.14em] text-slate-400">{title}</p>
      {rows.length ? <div className="space-y-1.5">{rows.map((row, index) => <div key={row?.id || `${title}-${index}`} className="rounded-xl border border-slate-200/80 bg-white/70 px-3 py-2 text-[11px]">{renderRow(row)}</div>)}</div> : <p className="py-3 text-center text-[11px] text-slate-400">{emptyLabel}</p>}
    </section>
  );
}

export default function FactoryOverviewMap({ reportData, updatedText, refreshLabel, onRefresh, loading }) {
  const { language } = useI18n();
  const { sidebarCollapsed } = useReportsLayout();
  const locale = getReportLocale(language);
  const thai = language === "th";
  const hostRef = useRef(null);
  const iframeRef = useRef(null);
  const selectedZoneRef = useRef("main_office");
  const [frameLoaded, setFrameLoaded] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [selectedZoneId, setSelectedZoneId] = useState("main_office");
  const [autoMode, setAutoMode] = useState(true);
  const [rotateMode, setRotateMode] = useState(false);
  const [environment, setEnvironment] = useState("day");
  const [panelOpen, setPanelOpen] = useState(() => window.innerWidth >= 768);
  const [panelTab, setPanelTab] = useState("zone");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || false);
  const [motionReady, setMotionReady] = useState(false);
  const [panelMotionReady, setPanelMotionReady] = useState(false);
  const [insightIndex, setInsightIndex] = useState(0);
  const mapUrl = useMemo(() => buildMapUrl(true), []);
  const fullMapUrl = useMemo(() => buildMapUrl(false), []);
  const formatCount = useCallback((value) => new Intl.NumberFormat(locale).format(asNumber(value)), [locale]);
  const formatShortDate = useCallback((value) => {
    const date = new Date(value || "");
    return Number.isFinite(date.getTime())
      ? new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(date)
      : "-";
  }, [locale]);

  const kpi = reportData?.kpi || {};
  const assetSummary = reportData?.assetSummary || {};
  const licenseSummary = reportData?.licenseSummary || {};
  const accessSummary = reportData?.accessRequestSummary || {};
  const coreMenuSummary = reportData?.coreMenuSummary || {};
  const assetRows = Array.isArray(reportData?.assetRows) ? reportData.assetRows : [];
  const ticketRows = Array.isArray(reportData?.ticketRows) ? reportData.ticketRows : [];
  const licenseRows = Array.isArray(reportData?.licenseRows) ? reportData.licenseRows : [];
  const accessRequestRows = Array.isArray(reportData?.accessRequestRows) ? reportData.accessRequestRows : [];
  const trendRows = Array.isArray(reportData?.trend) ? reportData.trend : [];
  const topIssues = Array.isArray(reportData?.topIssues) ? reportData.topIssues : [];
  const topDepartments = Array.isArray(reportData?.topDepartments) ? reportData.topDepartments : [];
  const ticketStatusBreakdown = Array.isArray(reportData?.ticketStatusBreakdown) ? reportData.ticketStatusBreakdown : [];
  const totalAssets = assetRows.length || asNumber(assetSummary.totalAssets);
  const readyAssets = asNumber(assetSummary.activeAssets) + asNumber(assetSummary.spareAssets);
  const totalTickets = asNumber(kpi.totalTickets);
  const openTickets = asNumber(kpi.openTickets);
  const overdueTickets = asNumber(kpi.overdueTickets);
  const totalLicenseSeats = asNumber(licenseSummary.totalSeats);
  const usedLicenseSeats = asNumber(licenseSummary.usedSeats);
  const pendingAccess = asNumber(accessSummary.pending);
  const averageResolutionMinutes = asNumber(kpi.avgResolutionTimeMinutes);
  const readinessPercent = totalAssets > 0 ? Math.round((readyAssets / totalAssets) * 100) : 0;

  const zoneData = useMemo(() => {
    const zoneCopy = {
      main_office: {
        name: "Main Office",
        subtitle: thai ? "ศูนย์บริหารและงาน IT" : "Management & IT operations",
        description: thai ? "ข้อมูลอุปกรณ์ งานบริการ และ License ที่ระบุตำแหน่งสำนักงานจากระบบจริง" : "Assets, service work, and licenses tagged to the office in live records.",
      },
      production: {
        name: "Production",
        subtitle: thai ? "พื้นที่ผลิตและระบบหน้างาน" : "Production floor systems",
        description: thai ? "อุปกรณ์และงานบริการที่ระบุพื้นที่โรงงาน ไลน์ผลิต หรือจุดปฏิบัติงาน" : "Assets and service work tagged to factory, production-line, or shop-floor locations.",
      },
      gate: {
        name: "Gate",
        subtitle: thai ? "ระบบรักษาความปลอดภัยและทางเข้า" : "Security & site access",
        description: thai ? "อุปกรณ์ งานบริการ และคำขอเข้าถึงที่เกี่ยวข้องกับทางเข้าและจุดรักษาความปลอดภัย" : "Assets, service work, and access activity tagged to gates and security checkpoints.",
      },
    };
    return Object.fromEntries(ZONE_ORDER.map((zoneId) => {
      const assets = rowsForZone(assetRows, zoneId);
      const tickets = rowsForZone(ticketRows, zoneId);
      const open = tickets.filter((ticket) => !isClosedTicket(ticket)).length;
      const overdue = tickets.filter(isTicketOverdue).length;
      const signal = zoneId === "gate" ? pendingAccess : zoneId === "main_office" ? usedLicenseSeats : assets.length + tickets.length;
      const signalLabel = zoneId === "gate"
        ? (thai ? "Access รออนุมัติ" : "Access pending")
        : zoneId === "main_office"
          ? (thai ? "License ที่ใช้งาน" : "Licenses in use")
          : (thai ? "รายการข้อมูล" : "Tagged records");
      return [zoneId, {
        id: zoneId,
        ...zoneCopy[zoneId],
        status: zoneStatus(open, overdue, zoneId === "gate" ? pendingAccess : 0),
        assets: assets.length,
        tickets: open,
        overdue,
        signal,
        signalLabel,
      }];
    }));
  }, [assetRows, pendingAccess, thai, ticketRows, usedLicenseSeats]);

  const selectedZone = zoneData[selectedZoneId] || zoneData.main_office;
  const zoneStatuses = useMemo(
    () => Object.fromEntries(Object.values(zoneData).map((zone) => [zone.id, zone.status])),
    [zoneData],
  );
  const zoneDeviceCounts = useMemo(
    () => Object.fromEntries(Object.values(zoneData).map((zone) => [zone.id, zone.assets])),
    [zoneData],
  );
  const sendCommand = useCallback((command, value) => {
    iframeRef.current?.contentWindow?.postMessage(
      { source: "management-reports", type: "command", command, value },
      window.location.origin,
    );
  }, []);

  useEffect(() => { selectedZoneRef.current = selectedZoneId; }, [selectedZoneId]);
  useEffect(() => {
    const query = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!query) return undefined;
    const handleChange = (event) => setReduceMotion(event.matches);
    query.addEventListener?.("change", handleChange);
    return () => query.removeEventListener?.("change", handleChange);
  }, []);
  useEffect(() => {
    if (reduceMotion) {
      setMotionReady(true);
      return undefined;
    }
    let firstFrame = window.requestAnimationFrame(() => {
      firstFrame = window.requestAnimationFrame(() => setMotionReady(true));
    });
    return () => window.cancelAnimationFrame(firstFrame);
  }, [reduceMotion]);
  useEffect(() => {
    if (reduceMotion) {
      setPanelMotionReady(true);
      return undefined;
    }
    setPanelMotionReady(false);
    let frame = window.requestAnimationFrame(() => {
      frame = window.requestAnimationFrame(() => setPanelMotionReady(true));
    });
    return () => window.cancelAnimationFrame(frame);
  }, [panelTab, reduceMotion]);
  useEffect(() => {
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
    };
  }, []);
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(document.fullscreenElement === hostRef.current);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);
  useEffect(() => {
    const receiveMessage = (event) => {
      if (event.origin !== window.location.origin || event.source !== iframeRef.current?.contentWindow) return;
      if (event.data?.source !== "tdk-factory-map") return;
      if (event.data.type === "ready") { setReady(true); setFailed(false); }
      if (event.data.type === "error") setFailed(true);
      if (event.data.type === "interaction") {
        setAutoMode(false);
        setRotateMode(false);
      }
      if (event.data.type === "zone-selected" && zoneData[event.data.zoneId]) {
        setSelectedZoneId(event.data.zoneId);
        setAutoMode(false);
        setRotateMode(false);
        setPanelOpen(true);
        setPanelTab("zone");
      }
    };
    window.addEventListener("message", receiveMessage);
    return () => window.removeEventListener("message", receiveMessage);
  }, [zoneData]);
  useEffect(() => {
    const host = hostRef.current;
    if (!host || typeof ResizeObserver === "undefined") return undefined;
    let frame = 0;
    const observer = new ResizeObserver(([entry]) => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const { width, height } = entry.contentRect;
        sendCommand("resize", {
          width: Math.round(width),
          height: Math.round(height),
        safeInsets: {
          top: window.innerWidth >= 1024 ? (isFullscreen ? 156 : 238) : panelOpen ? 80 : 330,
          right: panelOpen && window.innerWidth >= 1024 ? (isFullscreen ? 428 : 408) : 12,
          bottom: window.innerWidth < 1024 && panelOpen ? Math.round(height * .42) + 88 : 64,
          left: 12,
        },
        });
      });
    });
    observer.observe(host);
    return () => { window.cancelAnimationFrame(frame); observer.disconnect(); };
  }, [isFullscreen, panelOpen, ready, sendCommand]);
  useEffect(() => {
    if (!ready) return;
    sendCommand("zoneStatuses", zoneStatuses);
    sendCommand("focusZone", { zoneId: selectedZoneId, moveCamera: false });
    const frameWindow = iframeRef.current?.contentWindow;
    frameWindow?.dispatchEvent?.(new frameWindow.CustomEvent("tdk-zone-data", { detail: zoneDeviceCounts }));
  }, [ready, selectedZoneId, sendCommand, zoneDeviceCounts, zoneStatuses]);
  useEffect(() => {
    if (!ready) return;
    sendCommand("autoRotate", { enabled: rotateMode && !reduceMotion, speed: 0.55 });
  }, [ready, reduceMotion, rotateMode, sendCommand]);
  useEffect(() => {
    if (!ready || !autoMode) return undefined;
    const interval = window.setInterval(() => {
      const currentIndex = ZONE_ORDER.indexOf(selectedZoneRef.current);
      const nextZoneId = ZONE_ORDER[(currentIndex + 1) % ZONE_ORDER.length];
      selectedZoneRef.current = nextZoneId;
      setSelectedZoneId(nextZoneId);
      sendCommand("focusZone", { zoneId: nextZoneId, moveCamera: false });
    }, 4000);
    return () => window.clearInterval(interval);
  }, [autoMode, ready, sendCommand]);

  const selectZone = useCallback((zoneId, moveCamera = true) => {
    selectedZoneRef.current = zoneId;
    setSelectedZoneId(zoneId);
    setAutoMode(false);
    setRotateMode(false);
    setPanelOpen(true);
    setPanelTab("zone");
    sendCommand("autoRotate", { enabled: false });
    sendCommand("focusZone", { zoneId, moveCamera });
  }, [sendCommand]);
  const toggleAuto = useCallback(() => {
    setAutoMode((current) => {
      const next = !current;
      if (next) {
        selectedZoneRef.current = "main_office";
        setSelectedZoneId("main_office");
        sendCommand("view", "aerial");
        sendCommand("focusZone", { zoneId: "main_office", moveCamera: false });
      }
      return next;
    });
  }, [sendCommand]);
  const toggleRotation = useCallback(() => {
    if (reduceMotion) return;
    setRotateMode((current) => {
      const next = !current;
      if (next) sendCommand("view", "aerial");
      sendCommand("autoRotate", { enabled: next, speed: 0.55 });
      return next;
    });
  }, [reduceMotion, sendCommand]);
  const enterFullscreen = async () => {
    try { await hostRef.current?.requestFullscreen?.(); }
    catch { window.open(fullMapUrl, "_blank", "noopener,noreferrer"); }
  };

  const assetSeries = buildRecentMonthlySeries(assetRows);
  const readyAssetSeries = buildRecentMonthlySeries(assetRows.filter((asset) => {
    const status = normalizeStatus(asset?.status);
    return ["in_use", "active", "assigned", "deployed", "spare", "available", "ready"].includes(status);
  }));
  const licenseSeries = buildRecentMonthlySeries(licenseRows, (license) => license?.quantity_total || 1);
  const ticketSeries = trendRows.slice(-6).map((row) => asNumber(row?.value));
  const normalizedTicketSeries = ticketSeries.length >= 2 ? ticketSeries : buildRecentMonthlySeries(ticketRows);

  const kpiCards = [
    {
      label: thai ? "ทรัพย์สินทั้งหมด" : "Total assets",
      value: totalAssets,
      hint: thai ? "จากทะเบียนทรัพย์สิน IT" : "From the live IT asset registry",
      icon: HardDrive,
      tone: "blue",
      series: assetSeries,
      delta: percentDelta(assetSeries),
    },
    {
      label: thai ? "อุปกรณ์พร้อมใช้งาน" : "Ready equipment",
      value: readyAssets,
      hint: thai
        ? `ใช้งาน ${formatCount(assetSummary.activeAssets)} · สำรอง ${formatCount(assetSummary.spareAssets)}`
        : `${formatCount(assetSummary.activeAssets)} active · ${formatCount(assetSummary.spareAssets)} spare`,
      icon: ShieldCheck,
      tone: "emerald",
      series: readyAssetSeries,
      delta: percentDelta(readyAssetSeries),
      progress: readinessPercent,
    },
    {
      label: thai ? "รายการ License" : "License records",
      value: asNumber(licenseSummary.totalLicenses),
      hint: thai
        ? `ใช้งาน ${formatCount(usedLicenseSeats)} จาก ${formatCount(totalLicenseSeats)} สิทธิ์`
        : `${formatCount(usedLicenseSeats)} of ${formatCount(totalLicenseSeats)} seats assigned`,
      icon: KeyRound,
      tone: "violet",
      series: licenseSeries,
      delta: percentDelta(licenseSeries),
    },
    {
      label: thai ? "Ticket ทั้งหมด" : "Total tickets",
      value: totalTickets,
      hint: thai
        ? `เปิดอยู่ ${formatCount(openTickets)} · เกิน SLA ${formatCount(overdueTickets)}`
        : `${formatCount(openTickets)} open · ${formatCount(overdueTickets)} overdue`,
      icon: TicketCheck,
      tone: overdueTickets > 0 ? "amber" : "blue",
      series: normalizedTicketSeries,
      delta: percentDelta(normalizedTicketSeries),
      healthy: openTickets === 0 && overdueTickets === 0,
    },
  ];

  const riskyAssets = asNumber(assetSummary.riskyAssets);
  const riskyAssetPercent = totalAssets > 0 ? Math.round((riskyAssets / totalAssets) * 100) : 0;
  const insights = [
    {
      tab: "assets",
      level: riskyAssetPercent >= 60 ? "critical" : riskyAssetPercent > 0 ? "warning" : "info",
      text: thai
        ? `อุปกรณ์อายุเกิน 3 ปี ${formatCount(riskyAssets)} เครื่อง (${formatCount(riskyAssetPercent)}% ของทรัพย์สินทั้งหมด)`
        : `${formatCount(riskyAssets)} devices are over 3 years old (${formatCount(riskyAssetPercent)}% of all assets)`,
    },
    {
      tab: "licenses",
      level: totalLicenseSeats > 0 && usedLicenseSeats >= totalLicenseSeats ? "critical" : totalLicenseSeats > 0 && (usedLicenseSeats / totalLicenseSeats) >= .8 ? "warning" : "info",
      text: thai
        ? `License ใช้งาน ${formatCount(usedLicenseSeats)} / ${formatCount(totalLicenseSeats)} สิทธิ์`
        : `License usage is ${formatCount(usedLicenseSeats)} / ${formatCount(totalLicenseSeats)} seats`,
    },
    {
      tab: "operations",
      level: overdueTickets > 0 ? "critical" : openTickets > 0 ? "warning" : "info",
      text: overdueTickets > 0
        ? (thai ? `มี Ticket เกิน SLA ${formatCount(overdueTickets)} งาน จากงานเปิด ${formatCount(openTickets)} งาน` : `${formatCount(overdueTickets)} of ${formatCount(openTickets)} open tickets are overdue`)
        : (thai ? `ไม่มี Ticket เกิน SLA · งานเปิด ${formatCount(openTickets)} งาน` : `No tickets are overdue · ${formatCount(openTickets)} open`),
    },
    {
      tab: "access",
      level: pendingAccess > 10 ? "critical" : pendingAccess > 0 ? "warning" : "info",
      text: thai ? `คำขอสิทธิ์รออนุมัติ ${formatCount(pendingAccess)} รายการ` : `${formatCount(pendingAccess)} access requests are waiting for approval`,
    },
  ];
  const activeInsight = insights[insightIndex % insights.length];
  const insightTone = {
    info: "border-blue-200/80 bg-blue-50/95 text-blue-800",
    warning: "border-amber-200/80 bg-amber-50/95 text-amber-800",
    critical: "border-rose-200/80 bg-rose-50/95 text-rose-800",
  }[activeInsight.level];

  useEffect(() => {
    if (reduceMotion) return undefined;
    const interval = window.setInterval(() => setInsightIndex((current) => (current + 1) % insights.length), 6000);
    return () => window.clearInterval(interval);
  }, [insights.length, reduceMotion]);
  const toneClasses = {
    blue: "border-blue-200/80 bg-blue-50/90 text-blue-700", amber: "border-amber-200/80 bg-amber-50/90 text-amber-700",
    rose: "border-rose-200/80 bg-rose-50/90 text-rose-700", emerald: "border-emerald-200/80 bg-emerald-50/90 text-emerald-700",
    violet: "border-violet-200/80 bg-violet-50/90 text-violet-700",
  };
  const panelTabs = [
    ["zone", thai ? "โซน" : "Zone"],
    ["operations", thai ? "งานบริการ" : "Service"],
    ["assets", "Assets"],
    ["licenses", "License"],
    ["access", "Access"],
  ];
  const panelHeadings = {
    zone: [selectedZone.name, selectedZone.subtitle],
    operations: [thai ? "งานบริการ IT" : "IT Service", thai ? "Ticket, SLA และแนวโน้มจริง" : "Live ticket, SLA, and trend data"],
    assets: [thai ? "สุขภาพทรัพย์สิน IT" : "Asset Health", thai ? "ทะเบียนและสถานะอุปกรณ์จริง" : "Live registry and device status"],
    licenses: [thai ? "การใช้ License" : "License Usage", thai ? "ที่นั่ง การใช้งาน และวันหมดอายุ" : "Seats, utilization, and expiry"],
    access: [thai ? "คำขอสิทธิ์การใช้งาน" : "Access Requests", thai ? "รายการอนุมัติและสถานะล่าสุด" : "Latest approvals and request status"],
  };
  const maxTrendValue = Math.max(1, ...trendRows.map((row) => Math.max(asNumber(row?.value), asNumber(row?.closed))));
  const resolutionText = averageResolutionMinutes > 0
    ? averageResolutionMinutes >= 60
      ? `${Math.floor(averageResolutionMinutes / 60)}h ${averageResolutionMinutes % 60}m`
      : `${averageResolutionMinutes}m`
    : "-";
  const emptyLabel = thai ? "ไม่มีข้อมูลในระบบ" : "No records available";

  const zonePanelContent = (
    <>
      <p className="px-4 pt-3 text-[11px] leading-4 text-slate-600">{selectedZone.description}</p>
      <PanelMetricGrid formatCount={formatCount} animate={panelMotionReady} items={[
        [HardDrive, thai ? "อุปกรณ์" : "Assets", selectedZone.assets, "text-blue-700"],
        [TicketCheck, thai ? "งานที่เปิด" : "Open work", selectedZone.tickets, "text-amber-700"],
        [AlertTriangle, thai ? "งานเกิน SLA" : "Overdue SLA", selectedZone.overdue, selectedZone.overdue > 0 ? "text-rose-700" : "text-emerald-700"],
        [Activity, selectedZone.signalLabel, selectedZone.signal, "text-indigo-700"],
      ]} />
      <section className="border-t border-slate-200/70 p-3">
        <p className="mb-2 text-[11px] font-black uppercase tracking-[0.14em] text-slate-400">Factory Zones</p>
        <div className="space-y-1.5">{ZONE_ORDER.map((zoneId) => {
          const zone = zoneData[zoneId];
          const active = zoneId === selectedZoneId;
          return <button key={zoneId} type="button" onClick={() => selectZone(zoneId, true)} className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition ${active ? "border-blue-200 bg-blue-50/90" : "border-transparent hover:bg-white"}`}><span className={`h-2.5 w-2.5 shrink-0 rounded-full ${STATUS_STYLES[zone.status].dot} ${active && !reduceMotion ? "animate-pulse ring-4 ring-blue-100" : active ? "ring-4 ring-blue-100" : ""}`} /><span className="min-w-0 flex-1"><strong className="block truncate text-[11px] text-slate-800">{zone.name}</strong><small className="block truncate text-[11px] text-slate-400">{zone.subtitle}</small></span><MapPin size={12} className={active ? "text-blue-700" : "text-slate-300"} /></button>;
        })}</div>
      </section>
    </>
  );

  const operationsPanelContent = (
    <>
      <PanelMetricGrid formatCount={formatCount} animate={panelMotionReady} items={[
        [TicketCheck, thai ? "Ticket ทั้งหมด" : "Total tickets", totalTickets, "text-blue-700"],
        [Activity, thai ? "งานที่เปิด" : "Open work", openTickets, "text-amber-700"],
        [AlertTriangle, thai ? "เกิน SLA" : "Overdue SLA", overdueTickets, overdueTickets ? "text-rose-700" : "text-emerald-700"],
        [Activity, thai ? "เวลาแก้เฉลี่ย" : "Avg. resolution", resolutionText, "text-indigo-700", true],
      ]} />
      <section className="border-t border-slate-200/70 p-3">
        <p className="mb-2 text-[11px] font-black uppercase tracking-[0.14em] text-slate-400">{thai ? "แนวโน้ม 6 เดือนล่าสุด" : "Latest 6-month trend"}</p>
        <div className="space-y-2">{trendRows.slice(-6).map((row) => <div key={row.key || row.label}><div className="mb-1 flex items-center justify-between text-[11px]"><span className="font-bold text-slate-600">{row.label}</span><span className="text-slate-500">{formatCount(row.value)} / <strong className="text-emerald-700">{formatCount(row.closed)}</strong></span></div><div className="relative h-1.5 overflow-hidden rounded-full bg-slate-200"><div className="absolute inset-y-0 left-0 rounded-full bg-blue-500 transition-[width] duration-[600ms]" style={{ width: panelMotionReady ? `${Math.max(2, (asNumber(row.value) / maxTrendValue) * 100)}%` : "0%" }} /><div className="absolute inset-y-0 left-0 rounded-full bg-emerald-500/85 transition-[width] duration-[600ms]" style={{ width: panelMotionReady ? `${Math.max(2, (asNumber(row.closed) / maxTrendValue) * 100)}%` : "0%" }} /></div></div>)}</div>
      </section>
      <CountBars title={thai ? "ปัญหาที่พบบ่อย" : "Top issues"} rows={topIssues.slice(0, 5)} formatCount={formatCount} emptyLabel={emptyLabel} animate={panelMotionReady} />
      <CountBars title={thai ? "สถานะ Ticket" : "Ticket status"} rows={ticketStatusBreakdown.slice(0, 5)} formatCount={formatCount} emptyLabel={emptyLabel} animate={panelMotionReady} />
      <CountBars title={thai ? "หน่วยงานที่แจ้งสูงสุด" : "Top departments"} rows={topDepartments.slice(0, 5)} formatCount={formatCount} emptyLabel={emptyLabel} animate={panelMotionReady} />
      <RecordList title={thai ? "Ticket ล่าสุด" : "Latest tickets"} rows={ticketRows.slice(0, 6)} emptyLabel={emptyLabel} renderRow={(row) => <><div className="flex items-start justify-between gap-2"><p className="line-clamp-2 text-[11px] font-bold text-slate-800">{row.title || row.subject || row.ticket_number || row.id}</p><span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-black uppercase text-slate-600">{row.status || "-"}</span></div><p className="mt-1 truncate text-[11px] text-slate-400">{[row.department, row.category || row.service_type, formatShortDate(row.updated_at || row.created_at)].filter(Boolean).join(" · ")}</p></>} />
    </>
  );

  const assetsPanelContent = (
    <>
      <PanelMetricGrid formatCount={formatCount} animate={panelMotionReady} items={[
        [HardDrive, thai ? "ทั้งหมด" : "Total", assetSummary.totalAssets, "text-blue-700"],
        [ShieldCheck, thai ? "ใช้งาน" : "Active", assetSummary.activeAssets, "text-emerald-700"],
        [HardDrive, thai ? "สำรอง" : "Spare", assetSummary.spareAssets, "text-indigo-700"],
        [AlertTriangle, thai ? "อายุเกิน 3 ปี" : "Lifecycle risk", assetSummary.riskyAssets, "text-amber-700", false, "bg-amber-50/95"],
      ]} />
      <CountBars title={thai ? "ประเภทอุปกรณ์" : "Assets by category"} rows={assetSummary.byCategory || []} formatCount={formatCount} emptyLabel={emptyLabel} animate={panelMotionReady} />
      <CountBars title={thai ? "สถานะอุปกรณ์" : "Assets by status"} rows={assetSummary.byStatus || []} formatCount={formatCount} emptyLabel={emptyLabel} animate={panelMotionReady} rowMeta={(row) => getAssetStatusMeta(row, thai)} />
      <section className="border-t border-slate-200/70 p-3"><p className="mb-2 text-[11px] font-black uppercase tracking-[0.14em] text-slate-400">Core Inventory</p><div className="grid grid-cols-3 gap-1.5">{[["PC", coreMenuSummary.pc], ["Notebook", coreMenuSummary.notebook], ["Monitor", coreMenuSummary.monitor], ["Printer", coreMenuSummary.printer], ["License", coreMenuSummary.licenses], [thai ? "ทั้งหมด" : "Tracked", coreMenuSummary.assetsTracked]].map(([label, value]) => <div key={label} className="rounded-lg bg-slate-50 p-2 text-center"><strong className="block text-sm text-slate-900">{formatCount(value)}</strong><span className="text-[11px] font-bold text-slate-500">{label}</span></div>)}</div></section>
      <RecordList title={thai ? "ทรัพย์สินล่าสุด" : "Latest assets"} rows={assetRows.slice(0, 6)} emptyLabel={emptyLabel} renderRow={(row) => <><div className="flex items-start justify-between gap-2"><p className="truncate text-[11px] font-bold text-slate-800">{row.asset_name || row.name || row.asset_code || row.id}</p><span className="shrink-0 text-[11px] font-bold text-blue-700">{row.status || "-"}</span></div><p className="mt-1 truncate text-[11px] text-slate-400">{[row.asset_code, row.asset_category || row.category, row.location || row.building].filter(Boolean).join(" · ") || "-"}</p></>} />
    </>
  );

  const licensesPanelContent = (
    <>
      <PanelMetricGrid formatCount={formatCount} animate={panelMotionReady} items={[
        [KeyRound, thai ? "รายการ License" : "Licenses", licenseSummary.totalLicenses, "text-violet-700"],
        [KeyRound, thai ? "ที่นั่งทั้งหมด" : "Total seats", licenseSummary.totalSeats, "text-blue-700"],
        [Activity, thai ? "ใช้งานแล้ว" : "Assigned", licenseSummary.usedSeats, "text-emerald-700"],
        [AlertTriangle, thai ? "หมดอายุใน 30 วัน" : "Expiring 30d", licenseSummary.expiring30, "text-amber-700"],
      ]} />
      <CountBars title={thai ? "สถานะ License" : "License status"} rows={licenseSummary.byStatus || []} formatCount={formatCount} emptyLabel={emptyLabel} animate={panelMotionReady} />
      <RecordList title={thai ? "License ล่าสุด" : "Latest licenses"} rows={licenseRows.slice(0, 7)} emptyLabel={emptyLabel} renderRow={(row) => <><div className="flex items-start justify-between gap-2"><p className="truncate text-[11px] font-bold text-slate-800">{row.license_name || row.name || row.id}</p><strong className="shrink-0 text-[11px] text-violet-700">{formatCount(row.quantity_assigned)} / {formatCount(row.quantity_total)}</strong></div><p className="mt-1 truncate text-[11px] text-slate-400">{[row.vendor, row.status, row.expiry_date ? `${thai ? "หมดอายุ" : "Expires"} ${formatShortDate(row.expiry_date)}` : ""].filter(Boolean).join(" · ") || "-"}</p></>} />
    </>
  );

  const accessPanelContent = (
    <>
      <PanelMetricGrid formatCount={formatCount} animate={panelMotionReady} items={[
        [ShieldCheck, thai ? "ทั้งหมด" : "Total", accessSummary.total, "text-blue-700"],
        [Activity, thai ? "รออนุมัติ" : "Pending", accessSummary.pending, "text-amber-700"],
        [ShieldCheck, thai ? "อนุมัติ" : "Approved", accessSummary.approved, "text-emerald-700"],
        [AlertTriangle, thai ? "ปฏิเสธ" : "Rejected", accessSummary.rejected, "text-rose-700"],
      ]} />
      <RecordList title={thai ? "คำขอล่าสุด" : "Latest requests"} rows={accessRequestRows.slice(0, 10)} emptyLabel={emptyLabel} renderRow={(row) => <><div className="flex items-start justify-between gap-2"><p className="truncate text-[11px] font-bold text-slate-800">{row.requester_name || row.id}</p><span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-black text-slate-600">{row.status || "-"}</span></div><p className="mt-1 truncate text-[11px] text-slate-400">{[row.department, row.system_name, row.urgency, formatShortDate(row.created_at)].filter(Boolean).join(" · ")}</p></>} />
    </>
  );

  const panelContent = {
    zone: zonePanelContent,
    operations: operationsPanelContent,
    assets: assetsPanelContent,
    licenses: licensesPanelContent,
    access: accessPanelContent,
  }[panelTab];

  const workspace = (
    <section ref={hostRef} id="factory-overview" className={`fixed inset-y-0 right-0 z-10 overflow-hidden bg-sky-100 transition-[left] duration-300 ${sidebarCollapsed ? "left-0 lg:left-20" : "left-0 lg:left-72"}`} aria-label="Executive IT Command Center 3D factory map">
      <style>{`
        @keyframes executive-insight-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes executive-panel-in { from { opacity: 0; transform: translateX(10px); } to { opacity: 1; transform: translateX(0); } }
        .executive-insight-in { animation: executive-insight-in 600ms cubic-bezier(.22,1,.36,1) both; }
        .executive-panel-in { animation: executive-panel-in 300ms cubic-bezier(.22,1,.36,1) both; }
        @media (prefers-reduced-motion: reduce) {
          .executive-insight-in, .executive-panel-in { animation: none !important; }
          #factory-overview *, #factory-overview *::before, #factory-overview *::after { scroll-behavior: auto !important; }
        }
      `}</style>
      <iframe ref={iframeRef} src={mapUrl} title="Interactive 3D factory map" loading="eager" allow="fullscreen" onLoad={() => { setFrameLoaded(true); setFailed(false); }} onError={() => setFailed(true)} className={`absolute inset-0 z-0 block h-full w-full border-0 transition-opacity duration-500 ${frameLoaded ? "opacity-100" : "opacity-0"}`} />
      {!frameLoaded && !failed ? <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-sky-50 text-slate-600"><LoaderCircle size={28} className="animate-spin text-blue-700" /><p className="text-xs font-bold">{thai ? "กำลังโหลดแผนที่โรงงาน 3 มิติ..." : "Loading the 3D factory map..."}</p></div> : null}
      {failed ? <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-slate-100 text-sm font-bold text-rose-700">Map unavailable</div> : null}

      <div className={`pointer-events-none absolute inset-y-0 left-1/2 z-20 -translate-x-1/2 ${isFullscreen ? "w-[calc(100%_-_4rem)] max-w-[1680px]" : "w-[calc(100%_-_1.5rem)] max-w-[1480px] sm:w-[calc(100%_-_3rem)] lg:w-[calc(100%_-_4rem)]"}`}>
        <div className={`absolute left-0 right-0 grid grid-cols-2 gap-2 lg:grid-cols-4 lg:gap-3 ${isFullscreen ? "top-6" : "top-[100px]"}`}>
          {kpiCards.map(({ label, value, hint, icon: Icon, tone, series, delta, progress, healthy }, index) => (
            <article key={label} className="min-w-0 rounded-xl border border-white/90 bg-white/[0.92] px-3 py-2 shadow-lg shadow-slate-900/[0.07] backdrop-blur-2xl transition-[opacity,transform] duration-[600ms]" style={{ opacity: motionReady ? 1 : 0, transform: motionReady ? "translateY(0)" : "translateY(14px)", transitionTimingFunction: "cubic-bezier(.22,1,.36,1)", transitionDelay: reduceMotion ? "0ms" : `${index * 80}ms` }}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0"><p className="truncate text-[11px] font-bold text-slate-500">{label}</p><p className="mt-0.5 truncate text-xl font-black leading-none text-slate-950"><CountUpValue value={value} formatCount={formatCount} reduceMotion={reduceMotion} /></p></div>
                {typeof progress === "number" ? <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(#10b981 ${motionReady ? progress : 0}%, rgba(16,185,129,.14) 0)` }}><span className="grid h-7 w-7 place-items-center rounded-full bg-white text-[10px] font-black text-emerald-700">{progress}%</span></span> : <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${toneClasses[tone]}`}><Icon size={15} /></span>}
              </div>
              <div className="grid grid-cols-[1fr_auto] items-end gap-2"><Sparkline values={series} tone={tone} /><span className={`text-[10px] font-black ${delta > 0 ? "text-emerald-600" : delta < 0 ? "text-rose-600" : "text-slate-400"}`}>{delta > 0 ? "▲" : delta < 0 ? "▼" : "—"} {Math.abs(delta)}%</span></div>
              <div className="flex min-w-0 items-center gap-2"><p className="min-w-0 flex-1 truncate text-[10px] font-semibold text-slate-500">{hint}</p>{healthy ? <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">{thai ? "ปกติทั้งหมด" : "All normal"}</span> : null}</div>
            </article>
          ))}
        </div>

        <button key={insightIndex} type="button" onClick={() => { setPanelOpen(true); setPanelTab(activeInsight.tab); }} className={`executive-insight-in pointer-events-auto absolute bottom-4 right-4 flex min-h-9 w-[min(320px,calc(100%_-_2rem))] items-center gap-2 rounded-lg border px-2.5 py-1 text-left shadow-md backdrop-blur-xl transition-[background-color,border-color,color] duration-300 ${insightTone} ${panelOpen ? "max-lg:hidden" : ""}`}>
          <span className={`h-2 w-2 shrink-0 rounded-full ${activeInsight.level === "critical" ? "bg-rose-500" : activeInsight.level === "warning" ? "bg-amber-500" : "bg-blue-500"}`} />
          <span className="min-w-0 flex-1 truncate text-[11px] font-bold">{activeInsight.text}</span>
          <ChevronRight size={15} className="shrink-0 opacity-70" />
        </button>

        {panelOpen ? (
          <aside className={`pointer-events-auto absolute bottom-[62px] right-0 flex h-[42vh] w-full flex-col overflow-hidden rounded-2xl border border-white/90 bg-white/[0.95] text-[11px] shadow-2xl shadow-slate-900/15 backdrop-blur-2xl lg:h-auto lg:w-[min(380px,100%)] ${isFullscreen ? "lg:top-[156px] lg:max-h-[720px] lg:w-[min(400px,100%)]" : "lg:top-[238px]"}`}>
            <header className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200/70 px-4 py-4">
              <div className="min-w-0"><div className="flex items-center gap-2"><p className="truncate text-[11px] font-black uppercase tracking-[0.16em] text-blue-700">{panelTab === "zone" ? "Zone Detail" : "Live Management Data"}</p><span className={`inline-flex items-center gap-1 text-[11px] font-bold ${ready ? "text-emerald-700" : "text-slate-400"}`}><span className={`h-1.5 w-1.5 rounded-full ${ready ? "bg-emerald-500" : reduceMotion ? "bg-slate-400" : "animate-pulse bg-slate-400"}`} />{ready ? (thai ? "ออนไลน์" : "Online") : (thai ? "กำลังโหลด" : "Loading")}</span></div><h2 className="mt-1 truncate text-lg font-black text-slate-950">{panelHeadings[panelTab][0]}</h2><p className="mt-0.5 truncate text-[11px] font-bold text-slate-500">{panelHeadings[panelTab][1]}</p>{updatedText ? <p className="mt-1 truncate text-[11px] font-semibold text-slate-400">{updatedText}</p> : null}</div>
              <div className="flex shrink-0 items-center gap-1">{panelTab === "zone" ? <span className={`hidden items-center gap-1.5 rounded-full border px-2 py-1 text-[11px] font-black sm:inline-flex ${STATUS_STYLES[selectedZone.status].badge}`}><span className={`h-2 w-2 rounded-full ${STATUS_STYLES[selectedZone.status].dot}`} />{STATUS_STYLES[selectedZone.status].label}</span> : null}<button type="button" onClick={onRefresh} disabled={loading} title={refreshLabel || "Refresh"} className="flex h-7 w-7 items-center justify-center rounded-lg text-blue-700 transition hover:bg-blue-50 disabled:opacity-50"><RefreshCw size={13} className={loading ? "animate-spin" : ""} /></button><button type="button" onClick={() => setPanelOpen(false)} className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Close zone detail"><X size={14} /></button></div>
            </header>
            <div className="shrink-0 overflow-x-auto border-b border-slate-200/70 px-2.5 py-2.5 [scrollbar-width:none]"><div className="flex min-w-max gap-1">{panelTabs.map(([tabId, label]) => <button key={tabId} type="button" onClick={() => setPanelTab(tabId)} className={`h-9 rounded-xl px-3 text-[11px] font-black transition ${panelTab === tabId ? "bg-blue-700 text-white shadow-sm" : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"}`}>{label}</button>)}</div></div>
            <div key={panelTab} className="executive-panel-in min-h-0 flex-1 overflow-y-auto [scrollbar-color:#cbd5e1_transparent] [scrollbar-width:thin]">{panelContent}</div>
          </aside>
        ) : <div className={`pointer-events-auto absolute right-0 top-[330px] flex items-center gap-1 rounded-xl border border-white/90 bg-white/[0.94] p-1.5 shadow-lg backdrop-blur-xl ${isFullscreen ? "lg:top-[156px]" : "lg:top-[238px]"}`}><span className={`hidden h-8 items-center gap-1.5 px-2 text-[11px] font-bold sm:flex ${ready ? "text-emerald-700" : "text-slate-400"}`}><span className={`h-2 w-2 rounded-full ${ready ? "bg-emerald-500" : "bg-slate-400"}`} />{ready ? (thai ? "แผนที่ออนไลน์" : "Map online") : (thai ? "กำลังโหลด" : "Loading")}</span><button type="button" onClick={onRefresh} disabled={loading} title={refreshLabel || "Refresh"} className="flex h-8 w-8 items-center justify-center rounded-lg text-blue-700 hover:bg-blue-50 disabled:opacity-50"><RefreshCw size={13} className={loading ? "animate-spin" : ""} /></button><button type="button" onClick={() => setPanelOpen(true)} className="flex h-8 items-center gap-2 rounded-lg px-2.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"><PanelRightOpen size={14} />{thai ? "รายละเอียด" : "Details"}</button></div>}

        <div className={`absolute bottom-3 left-0 flex justify-center transition-[right] duration-200 ${panelOpen ? (isFullscreen ? "right-0 lg:right-[428px]" : "right-0 lg:right-[408px]") : "right-0 lg:right-[340px]"}`}>
          <div className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl border border-white/90 bg-white/[0.94] p-1.5 shadow-xl shadow-slate-900/15 backdrop-blur-2xl [scrollbar-width:none]">
            <button type="button" onClick={toggleAuto} aria-pressed={autoMode} title={thai ? "สลับหมุดโซนอัตโนมัติทุก 4 วินาที" : "Cycle zone markers every 4 seconds"} className={`flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3 text-[13px] font-black transition ${autoMode ? "bg-blue-700 text-white shadow-sm" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>{autoMode ? <Pause size={13} /> : <Play size={13} fill="currentColor" />} {thai ? "วนโซน" : "AUTO ZONES"}</button>
            <button type="button" onClick={toggleRotation} disabled={reduceMotion} aria-pressed={rotateMode && !reduceMotion} title={reduceMotion ? (thai ? "ปิดการเคลื่อนไหวตามการตั้งค่าระบบ" : "Motion is reduced by system preference") : (thai ? "หมุนกล้องชมโรงงานอัตโนมัติ" : "Automatically orbit around the factory")} className={`flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3 text-[13px] font-black transition disabled:cursor-not-allowed disabled:opacity-45 ${rotateMode ? "bg-emerald-600 text-white shadow-sm" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}><RotateCw size={13} className={rotateMode && !reduceMotion ? "animate-spin [animation-duration:5s]" : ""} /> {thai ? "หมุนชม" : "AUTO ROTATE"}</button>
            <span className="mx-0.5 h-6 w-px shrink-0 bg-slate-200" />
            {ZONE_ORDER.map((zoneId) => { const zone = zoneData[zoneId]; const active = zoneId === selectedZoneId; return <button key={zoneId} type="button" onClick={() => selectZone(zoneId, true)} className={`flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-[13px] font-bold transition ${active ? "bg-blue-50 text-blue-800 ring-1 ring-blue-200" : "text-slate-600 hover:bg-slate-100"}`}><span className={`h-2 w-2 rounded-full ${STATUS_STYLES[zone.status].dot}`} />{zone.name}</button>; })}
            <span className="mx-0.5 h-6 w-px shrink-0 bg-slate-200" />
            {ENVIRONMENT_OPTIONS.map(([value, Icon]) => <button key={value} type="button" onClick={() => { setEnvironment(value); sendCommand("environment", value); }} aria-pressed={environment === value} title={value} className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${environment === value ? "bg-slate-950 text-white" : "text-slate-500 hover:bg-slate-100"}`}><Icon size={13} /></button>)}
            <a href={fullMapUrl} target="_blank" rel="noreferrer" title="Open full map" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"><ExternalLink size={13} /></a>
            <button type="button" onClick={enterFullscreen} title="Fullscreen" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"><Maximize2 size={13} /></button>
          </div>
        </div>
      </div>
    </section>
  );

  return workspace;
}
