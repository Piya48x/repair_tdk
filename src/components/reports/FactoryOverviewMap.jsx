import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, AlertTriangle, CloudFog, CloudRain, ExternalLink, HardDrive, KeyRound,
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

function PanelMetricGrid({ items, formatCount }) {
  return (
    <div className="grid grid-cols-2 gap-2 p-3">
      {items.map(([Icon, label, value, tone = "text-blue-700", raw = false]) => (
        <div key={label} className="rounded-xl border border-slate-200/80 bg-slate-50/90 px-3 py-2.5">
          <div className={`flex items-center gap-1.5 ${tone}`}><Icon size={12} /><span className="truncate text-[9px] font-bold">{label}</span></div>
          <p className="mt-1 truncate text-lg font-black text-slate-950">{raw ? value : formatCount(value)}</p>
        </div>
      ))}
    </div>
  );
}

function CountBars({ title, rows, formatCount, emptyLabel }) {
  const maxValue = Math.max(1, ...rows.map((row) => asNumber(row?.value ?? row?.count)));
  return (
    <section className="border-t border-slate-200/70 p-3">
      <p className="mb-2 text-[8px] font-black uppercase tracking-[0.14em] text-slate-400">{title}</p>
      {rows.length ? <div className="space-y-2">{rows.map((row, index) => {
        const value = asNumber(row?.value ?? row?.count);
        return <div key={`${row?.label || row?.name || "row"}-${index}`}><div className="mb-1 flex items-center justify-between gap-3 text-[9px]"><span className="truncate font-bold text-slate-600">{row?.label || row?.name || "-"}</span><strong className="text-slate-900">{formatCount(value)}</strong></div><div className="h-1.5 overflow-hidden rounded-full bg-slate-200/80"><div className="h-full rounded-full bg-blue-600" style={{ width: `${Math.max(3, Math.round((value / maxValue) * 100))}%` }} /></div></div>;
      })}</div> : <p className="py-3 text-center text-[10px] text-slate-400">{emptyLabel}</p>}
    </section>
  );
}

function RecordList({ title, rows, emptyLabel, renderRow }) {
  return (
    <section className="border-t border-slate-200/70 p-3">
      <p className="mb-2 text-[8px] font-black uppercase tracking-[0.14em] text-slate-400">{title}</p>
      {rows.length ? <div className="space-y-1.5">{rows.map((row, index) => <div key={row?.id || `${title}-${index}`} className="rounded-xl border border-slate-200/80 bg-white/70 px-3 py-2">{renderRow(row)}</div>)}</div> : <p className="py-3 text-center text-[10px] text-slate-400">{emptyLabel}</p>}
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
  const [panelOpen, setPanelOpen] = useState(true);
  const [panelTab, setPanelTab] = useState("zone");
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
  const assetReadiness = totalAssets > 0 ? Math.round((readyAssets / totalAssets) * 100) : 0;
  const totalTickets = asNumber(kpi.totalTickets);
  const openTickets = asNumber(kpi.openTickets);
  const overdueTickets = asNumber(kpi.overdueTickets);
  const totalLicenseSeats = asNumber(licenseSummary.totalSeats);
  const usedLicenseSeats = asNumber(licenseSummary.usedSeats);
  const licenseUse = totalLicenseSeats > 0 ? Math.round((usedLicenseSeats / totalLicenseSeats) * 100) : 0;
  const pendingAccess = asNumber(accessSummary.pending);
  const averageResolutionMinutes = asNumber(kpi.avgResolutionTimeMinutes);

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
  const sendCommand = useCallback((command, value) => {
    iframeRef.current?.contentWindow?.postMessage(
      { source: "management-reports", type: "command", command, value },
      window.location.origin,
    );
  }, []);

  useEffect(() => { selectedZoneRef.current = selectedZoneId; }, [selectedZoneId]);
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
          top: window.innerWidth >= 1024 ? 180 : 272,
          right: panelOpen ? 364 : 12,
          bottom: 70,
          left: 12,
        },
        });
      });
    });
    observer.observe(host);
    return () => { window.cancelAnimationFrame(frame); observer.disconnect(); };
  }, [panelOpen, ready, sendCommand]);
  useEffect(() => {
    if (!ready) return;
    sendCommand("zoneStatuses", zoneStatuses);
    sendCommand("focusZone", { zoneId: selectedZoneId, moveCamera: false });
  }, [ready, selectedZoneId, sendCommand, zoneStatuses]);
  useEffect(() => {
    if (!ready) return;
    sendCommand("autoRotate", { enabled: rotateMode, speed: 0.55 });
  }, [ready, rotateMode, sendCommand]);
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
    setRotateMode((current) => {
      const next = !current;
      if (next) sendCommand("view", "aerial");
      sendCommand("autoRotate", { enabled: next, speed: 0.55 });
      return next;
    });
  }, [sendCommand]);
  const enterFullscreen = async () => {
    try { await hostRef.current?.requestFullscreen?.(); }
    catch { window.open(fullMapUrl, "_blank", "noopener,noreferrer"); }
  };

  const kpiCards = [
    { label: thai ? "Ticket ทั้งหมด" : "Total tickets", value: totalTickets, hint: thai ? "รายการในระบบ" : "All service records", icon: TicketCheck, tone: "blue" },
    { label: thai ? "งานที่ยังเปิด" : "Open work", value: openTickets, hint: thai ? "กำลังดำเนินการ" : "In progress", icon: Activity, tone: openTickets > 0 ? "amber" : "emerald" },
    { label: thai ? "งานเกิน SLA" : "Overdue SLA", value: overdueTickets, hint: thai ? "ต้องติดตาม" : "Needs attention", icon: AlertTriangle, tone: overdueTickets > 0 ? "rose" : "emerald" },
    { label: thai ? "ความพร้อม Asset" : "Asset readiness", value: `${assetReadiness}%`, hint: `${formatCount(readyAssets)} / ${formatCount(totalAssets)}`, icon: HardDrive, tone: assetReadiness >= 90 ? "emerald" : "amber" },
    { label: thai ? "การใช้ License" : "License usage", value: `${licenseUse}%`, hint: `${formatCount(usedLicenseSeats)} / ${formatCount(totalLicenseSeats)}`, icon: KeyRound, tone: "violet" },
    { label: thai ? "Access รออนุมัติ" : "Access pending", value: pendingAccess, hint: thai ? "คำขอรอตรวจสอบ" : "Awaiting review", icon: ShieldCheck, tone: pendingAccess > 0 ? "amber" : "emerald" },
  ];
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
      <p className="px-4 pt-3 text-[10px] leading-4 text-slate-600">{selectedZone.description}</p>
      <PanelMetricGrid formatCount={formatCount} items={[
        [HardDrive, thai ? "อุปกรณ์" : "Assets", selectedZone.assets, "text-blue-700"],
        [TicketCheck, thai ? "งานที่เปิด" : "Open work", selectedZone.tickets, "text-amber-700"],
        [AlertTriangle, thai ? "งานเกิน SLA" : "Overdue SLA", selectedZone.overdue, selectedZone.overdue > 0 ? "text-rose-700" : "text-emerald-700"],
        [Activity, selectedZone.signalLabel, selectedZone.signal, "text-indigo-700"],
      ]} />
      <section className="border-t border-slate-200/70 p-3">
        <p className="mb-2 text-[8px] font-black uppercase tracking-[0.14em] text-slate-400">Factory Zones</p>
        <div className="space-y-1.5">{ZONE_ORDER.map((zoneId) => {
          const zone = zoneData[zoneId];
          const active = zoneId === selectedZoneId;
          return <button key={zoneId} type="button" onClick={() => selectZone(zoneId, true)} className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition ${active ? "border-blue-200 bg-blue-50/90" : "border-transparent hover:bg-white"}`}><span className={`h-2.5 w-2.5 shrink-0 rounded-full ${STATUS_STYLES[zone.status].dot} ${active ? "animate-pulse ring-4 ring-blue-100" : ""}`} /><span className="min-w-0 flex-1"><strong className="block truncate text-[11px] text-slate-800">{zone.name}</strong><small className="block truncate text-[8px] text-slate-400">{zone.subtitle}</small></span><MapPin size={12} className={active ? "text-blue-700" : "text-slate-300"} /></button>;
        })}</div>
      </section>
    </>
  );

  const operationsPanelContent = (
    <>
      <PanelMetricGrid formatCount={formatCount} items={[
        [TicketCheck, thai ? "Ticket ทั้งหมด" : "Total tickets", totalTickets, "text-blue-700"],
        [Activity, thai ? "งานที่เปิด" : "Open work", openTickets, "text-amber-700"],
        [AlertTriangle, thai ? "เกิน SLA" : "Overdue SLA", overdueTickets, overdueTickets ? "text-rose-700" : "text-emerald-700"],
        [Activity, thai ? "เวลาแก้เฉลี่ย" : "Avg. resolution", resolutionText, "text-indigo-700", true],
      ]} />
      <section className="border-t border-slate-200/70 p-3">
        <p className="mb-2 text-[8px] font-black uppercase tracking-[0.14em] text-slate-400">{thai ? "แนวโน้ม 6 เดือนล่าสุด" : "Latest 6-month trend"}</p>
        <div className="space-y-2">{trendRows.slice(-6).map((row) => <div key={row.key || row.label}><div className="mb-1 flex items-center justify-between text-[9px]"><span className="font-bold text-slate-600">{row.label}</span><span className="text-slate-500">{formatCount(row.value)} / <strong className="text-emerald-700">{formatCount(row.closed)}</strong></span></div><div className="relative h-1.5 overflow-hidden rounded-full bg-slate-200"><div className="absolute inset-y-0 left-0 rounded-full bg-blue-500" style={{ width: `${Math.max(2, (asNumber(row.value) / maxTrendValue) * 100)}%` }} /><div className="absolute inset-y-0 left-0 rounded-full bg-emerald-500/85" style={{ width: `${Math.max(2, (asNumber(row.closed) / maxTrendValue) * 100)}%` }} /></div></div>)}</div>
      </section>
      <CountBars title={thai ? "ปัญหาที่พบบ่อย" : "Top issues"} rows={topIssues.slice(0, 5)} formatCount={formatCount} emptyLabel={emptyLabel} />
      <CountBars title={thai ? "สถานะ Ticket" : "Ticket status"} rows={ticketStatusBreakdown.slice(0, 5)} formatCount={formatCount} emptyLabel={emptyLabel} />
      <CountBars title={thai ? "หน่วยงานที่แจ้งสูงสุด" : "Top departments"} rows={topDepartments.slice(0, 5)} formatCount={formatCount} emptyLabel={emptyLabel} />
      <RecordList title={thai ? "Ticket ล่าสุด" : "Latest tickets"} rows={ticketRows.slice(0, 6)} emptyLabel={emptyLabel} renderRow={(row) => <><div className="flex items-start justify-between gap-2"><p className="line-clamp-2 text-[10px] font-bold text-slate-800">{row.title || row.subject || row.ticket_number || row.id}</p><span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[7px] font-black uppercase text-slate-600">{row.status || "-"}</span></div><p className="mt-1 truncate text-[8px] text-slate-400">{[row.department, row.category || row.service_type, formatShortDate(row.updated_at || row.created_at)].filter(Boolean).join(" · ")}</p></>} />
    </>
  );

  const assetsPanelContent = (
    <>
      <PanelMetricGrid formatCount={formatCount} items={[
        [HardDrive, thai ? "ทั้งหมด" : "Total", assetSummary.totalAssets, "text-blue-700"],
        [ShieldCheck, thai ? "ใช้งาน" : "Active", assetSummary.activeAssets, "text-emerald-700"],
        [HardDrive, thai ? "สำรอง" : "Spare", assetSummary.spareAssets, "text-indigo-700"],
        [AlertTriangle, thai ? "อายุเกิน 3 ปี" : "Lifecycle risk", assetSummary.riskyAssets, "text-amber-700"],
      ]} />
      <CountBars title={thai ? "ประเภทอุปกรณ์" : "Assets by category"} rows={assetSummary.byCategory || []} formatCount={formatCount} emptyLabel={emptyLabel} />
      <CountBars title={thai ? "สถานะอุปกรณ์" : "Assets by status"} rows={assetSummary.byStatus || []} formatCount={formatCount} emptyLabel={emptyLabel} />
      <section className="border-t border-slate-200/70 p-3"><p className="mb-2 text-[8px] font-black uppercase tracking-[0.14em] text-slate-400">Core Inventory</p><div className="grid grid-cols-3 gap-1.5">{[["PC", coreMenuSummary.pc], ["Notebook", coreMenuSummary.notebook], ["Monitor", coreMenuSummary.monitor], ["Printer", coreMenuSummary.printer], ["License", coreMenuSummary.licenses], [thai ? "ทั้งหมด" : "Tracked", coreMenuSummary.assetsTracked]].map(([label, value]) => <div key={label} className="rounded-lg bg-slate-50 p-2 text-center"><strong className="block text-sm text-slate-900">{formatCount(value)}</strong><span className="text-[7px] font-bold text-slate-500">{label}</span></div>)}</div></section>
      <RecordList title={thai ? "ทรัพย์สินล่าสุด" : "Latest assets"} rows={assetRows.slice(0, 6)} emptyLabel={emptyLabel} renderRow={(row) => <><div className="flex items-start justify-between gap-2"><p className="truncate text-[10px] font-bold text-slate-800">{row.asset_name || row.name || row.asset_code || row.id}</p><span className="shrink-0 text-[8px] font-bold text-blue-700">{row.status || "-"}</span></div><p className="mt-1 truncate text-[8px] text-slate-400">{[row.asset_code, row.asset_category || row.category, row.location || row.building].filter(Boolean).join(" · ") || "-"}</p></>} />
    </>
  );

  const licensesPanelContent = (
    <>
      <PanelMetricGrid formatCount={formatCount} items={[
        [KeyRound, thai ? "รายการ License" : "Licenses", licenseSummary.totalLicenses, "text-violet-700"],
        [KeyRound, thai ? "ที่นั่งทั้งหมด" : "Total seats", licenseSummary.totalSeats, "text-blue-700"],
        [Activity, thai ? "ใช้งานแล้ว" : "Assigned", licenseSummary.usedSeats, "text-emerald-700"],
        [AlertTriangle, thai ? "หมดอายุใน 30 วัน" : "Expiring 30d", licenseSummary.expiring30, "text-amber-700"],
      ]} />
      <CountBars title={thai ? "สถานะ License" : "License status"} rows={licenseSummary.byStatus || []} formatCount={formatCount} emptyLabel={emptyLabel} />
      <RecordList title={thai ? "License ล่าสุด" : "Latest licenses"} rows={licenseRows.slice(0, 7)} emptyLabel={emptyLabel} renderRow={(row) => <><div className="flex items-start justify-between gap-2"><p className="truncate text-[10px] font-bold text-slate-800">{row.license_name || row.name || row.id}</p><strong className="shrink-0 text-[9px] text-violet-700">{formatCount(row.quantity_assigned)} / {formatCount(row.quantity_total)}</strong></div><p className="mt-1 truncate text-[8px] text-slate-400">{[row.vendor, row.status, row.expiry_date ? `${thai ? "หมดอายุ" : "Expires"} ${formatShortDate(row.expiry_date)}` : ""].filter(Boolean).join(" · ") || "-"}</p></>} />
    </>
  );

  const accessPanelContent = (
    <>
      <PanelMetricGrid formatCount={formatCount} items={[
        [ShieldCheck, thai ? "ทั้งหมด" : "Total", accessSummary.total, "text-blue-700"],
        [Activity, thai ? "รออนุมัติ" : "Pending", accessSummary.pending, "text-amber-700"],
        [ShieldCheck, thai ? "อนุมัติ" : "Approved", accessSummary.approved, "text-emerald-700"],
        [AlertTriangle, thai ? "ปฏิเสธ" : "Rejected", accessSummary.rejected, "text-rose-700"],
      ]} />
      <RecordList title={thai ? "คำขอล่าสุด" : "Latest requests"} rows={accessRequestRows.slice(0, 10)} emptyLabel={emptyLabel} renderRow={(row) => <><div className="flex items-start justify-between gap-2"><p className="truncate text-[10px] font-bold text-slate-800">{row.requester_name || row.id}</p><span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[7px] font-black text-slate-600">{row.status || "-"}</span></div><p className="mt-1 truncate text-[8px] text-slate-400">{[row.department, row.system_name, row.urgency, formatShortDate(row.created_at)].filter(Boolean).join(" · ")}</p></>} />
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
      <iframe ref={iframeRef} src={mapUrl} title="Interactive 3D factory map" loading="eager" allow="fullscreen" onLoad={() => { setFrameLoaded(true); setFailed(false); }} onError={() => setFailed(true)} className={`absolute inset-0 z-0 block h-full w-full border-0 transition-opacity duration-500 ${frameLoaded ? "opacity-100" : "opacity-0"}`} />
      {!frameLoaded && !failed ? <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-sky-50 text-slate-600"><LoaderCircle size={28} className="animate-spin text-blue-700" /><p className="text-xs font-bold">{thai ? "กำลังโหลดแผนที่โรงงาน 3 มิติ..." : "Loading the 3D factory map..."}</p></div> : null}
      {failed ? <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-slate-100 text-sm font-bold text-rose-700">Map unavailable</div> : null}

      <div className="pointer-events-none absolute inset-0 z-20">
        <div className="absolute left-3 right-3 top-[88px] grid grid-cols-3 gap-1.5 sm:left-4 sm:right-4 sm:gap-2 lg:grid-cols-6">
          {kpiCards.map(({ label, value, hint, icon: Icon, tone }) => (
            <article key={label} className="min-w-0 rounded-xl border border-white/80 bg-white/[0.88] px-2.5 py-2.5 shadow-lg shadow-slate-900/[0.07] backdrop-blur-2xl sm:px-3">
              <div className="flex items-start justify-between gap-1.5"><div className="min-w-0"><p className="truncate text-[9px] font-bold text-slate-500">{label}</p><p className="mt-1 truncate text-lg font-black leading-none text-slate-950 sm:text-xl">{typeof value === "number" ? formatCount(value) : value}</p></div><span className={`hidden h-7 w-7 shrink-0 items-center justify-center rounded-lg border sm:flex ${toneClasses[tone]}`}><Icon size={13} /></span></div>
              <p className="mt-1 truncate text-[8px] font-semibold text-slate-400">{hint}</p>
            </article>
          ))}
        </div>

        {panelOpen ? (
          <aside className="pointer-events-auto absolute bottom-[70px] right-3 top-[272px] flex w-[min(328px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-white/90 bg-white/[0.94] shadow-2xl shadow-slate-900/15 backdrop-blur-2xl sm:right-4 lg:top-[180px]">
            <header className="flex shrink-0 items-start justify-between gap-2 border-b border-slate-200/70 px-4 py-3">
              <div className="min-w-0"><div className="flex items-center gap-2"><p className="truncate text-[8px] font-black uppercase tracking-[0.16em] text-blue-700">{panelTab === "zone" ? "Zone Detail" : "Live Management Data"}</p><span className={`inline-flex items-center gap-1 text-[7px] font-bold ${ready ? "text-emerald-700" : "text-slate-400"}`}><span className={`h-1.5 w-1.5 rounded-full ${ready ? "bg-emerald-500" : "animate-pulse bg-slate-400"}`} />{ready ? (thai ? "ออนไลน์" : "Online") : (thai ? "กำลังโหลด" : "Loading")}</span></div><h2 className="mt-0.5 truncate text-base font-black text-slate-950">{panelHeadings[panelTab][0]}</h2><p className="mt-0.5 truncate text-[9px] font-bold text-slate-500">{panelHeadings[panelTab][1]}</p>{updatedText ? <p className="mt-1 truncate text-[7px] font-semibold text-slate-400">{updatedText}</p> : null}</div>
              <div className="flex shrink-0 items-center gap-1">{panelTab === "zone" ? <span className={`hidden items-center gap-1.5 rounded-full border px-2 py-1 text-[8px] font-black sm:inline-flex ${STATUS_STYLES[selectedZone.status].badge}`}><span className={`h-2 w-2 rounded-full ${STATUS_STYLES[selectedZone.status].dot}`} />{STATUS_STYLES[selectedZone.status].label}</span> : null}<button type="button" onClick={onRefresh} disabled={loading} title={refreshLabel || "Refresh"} className="flex h-7 w-7 items-center justify-center rounded-lg text-blue-700 transition hover:bg-blue-50 disabled:opacity-50"><RefreshCw size={13} className={loading ? "animate-spin" : ""} /></button><button type="button" onClick={() => setPanelOpen(false)} className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Close zone detail"><X size={14} /></button></div>
            </header>
            <div className="shrink-0 overflow-x-auto border-b border-slate-200/70 px-2 py-2 [scrollbar-width:none]"><div className="flex min-w-max gap-1">{panelTabs.map(([tabId, label]) => <button key={tabId} type="button" onClick={() => setPanelTab(tabId)} className={`h-8 rounded-lg px-2.5 text-[9px] font-black transition ${panelTab === tabId ? "bg-blue-700 text-white shadow-sm" : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"}`}>{label}</button>)}</div></div>
            <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-color:#cbd5e1_transparent] [scrollbar-width:thin]">{panelContent}</div>
          </aside>
        ) : <div className="pointer-events-auto absolute right-3 top-[272px] flex items-center gap-1 rounded-xl border border-white/90 bg-white/[0.94] p-1.5 shadow-lg backdrop-blur-xl sm:right-4 lg:top-[180px]"><span className={`hidden h-8 items-center gap-1.5 px-2 text-[8px] font-bold sm:flex ${ready ? "text-emerald-700" : "text-slate-400"}`}><span className={`h-2 w-2 rounded-full ${ready ? "bg-emerald-500" : "animate-pulse bg-slate-400"}`} />{ready ? (thai ? "แผนที่ออนไลน์" : "Map online") : (thai ? "กำลังโหลด" : "Loading")}</span><button type="button" onClick={onRefresh} disabled={loading} title={refreshLabel || "Refresh"} className="flex h-8 w-8 items-center justify-center rounded-lg text-blue-700 hover:bg-blue-50 disabled:opacity-50"><RefreshCw size={13} className={loading ? "animate-spin" : ""} /></button><button type="button" onClick={() => setPanelOpen(true)} className="flex h-8 items-center gap-2 rounded-lg px-2.5 text-[9px] font-bold text-slate-700 hover:bg-slate-100"><PanelRightOpen size={14} />{thai ? "รายละเอียด" : "Details"}</button></div>}

        <div className={`absolute bottom-3 left-3 flex justify-center transition-[right] duration-200 ${panelOpen ? "right-[356px]" : "right-3"}`}>
          <div className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl border border-white/90 bg-white/[0.94] p-1.5 shadow-xl shadow-slate-900/15 backdrop-blur-2xl [scrollbar-width:none]">
            <button type="button" onClick={toggleAuto} aria-pressed={autoMode} title={thai ? "สลับหมุดโซนอัตโนมัติทุก 4 วินาที" : "Cycle zone markers every 4 seconds"} className={`flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3 text-[9px] font-black transition ${autoMode ? "bg-blue-700 text-white shadow-sm" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>{autoMode ? <Pause size={13} /> : <Play size={13} fill="currentColor" />} {thai ? "วนโซน" : "AUTO ZONES"}</button>
            <button type="button" onClick={toggleRotation} aria-pressed={rotateMode} title={thai ? "หมุนกล้องชมโรงงานอัตโนมัติ" : "Automatically orbit around the factory"} className={`flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3 text-[9px] font-black transition ${rotateMode ? "bg-emerald-600 text-white shadow-sm" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}><RotateCw size={13} className={rotateMode ? "animate-spin [animation-duration:5s]" : ""} /> {thai ? "หมุนชม" : "AUTO ROTATE"}</button>
            <span className="mx-0.5 h-6 w-px shrink-0 bg-slate-200" />
            {ZONE_ORDER.map((zoneId) => { const zone = zoneData[zoneId]; const active = zoneId === selectedZoneId; return <button key={zoneId} type="button" onClick={() => selectZone(zoneId, true)} className={`flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-[9px] font-bold transition ${active ? "bg-blue-50 text-blue-800 ring-1 ring-blue-200" : "text-slate-600 hover:bg-slate-100"}`}><span className={`h-2 w-2 rounded-full ${STATUS_STYLES[zone.status].dot}`} />{zone.name}</button>; })}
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
