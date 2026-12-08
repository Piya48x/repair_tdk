import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  BarChart3,
  CalendarDays,
  CarFront,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  HardDrive,
  History,
  KeyRound,
  Laptop,
  Megaphone,
  Package,
  MapPin,
  PanelLeftClose,
  PanelLeftOpen,
  QrCode,
  Settings,
  ShieldCheck,
  Ticket,
  Truck,
  UserRound,
  UsersRound,
  X as XIcon,
} from "lucide-react";
import { useScopedI18n } from "../../../i18n/useScopedI18n";
import { DASHBOARD_PAGE_IDS } from "../constants/dashboardPages";
import tdkLogo from "../../../assets/2.png";

const SIDEBAR_TRANSLATIONS = {
  th: {
    companyName: "บริษัท ที.ดี.เค.อินดัสเตรียล จำกัด",
    workspace: "IT Service Center",
    sectionMain: "Workspace",
    sectionManage: "Management",
    expandSidebar: "ขยายเมนูด้านข้าง",
    collapseSidebar: "ย่อเมนูด้านข้าง",
    closeSidebar: "ปิดเมนูด้านข้าง",
    online: "Online",
    account: "Signed in",
    nav: {
      tickets: "งานซ่อม",
      serviceRequests: "คำขอเบิกของ",
      accessRequests: "ขอสิทธิ์ระบบ",
      notebookBorrow: "ยืม-คืนโน้ตบุ๊ก",
      workLogs: "บันทึกงาน IT",
      workGeneral: "บันทึกงานทั่วไป",
      workMovement: "บันทึกการเคลื่อนย้ายอุปกรณ์",
      workHistory: "ประวัติรวม",
      stockManagement: "จัดการ stock IT",
      stockWalkIn: "บันทึกการเบิกแบบ walk-in",
      stockReceive: "รับเข้า stock จากจัดซื้อ",
      stockHistory: "ประวัติการเบิกจาก stock",
      incoming: "งานใหม่",
      active: "กำลังทำ",
      history: "ประวัติ",
      assetManagementGroup: "IT Asset Operations",
      assetManagement: "IT Asset Management / จัดการสินทรัพย์",
      assetAssignedEmployee: "พนักงานประจำ",
      assetShared: "ใช้ร่วมกัน",
      assetLocation: "ประจำสถานที่",
      assetStock: "Stock / สำรอง",
      employeeAssetDirectory: "พนักงานและอุปกรณ์ IT",
      assetQrCenter: "Asset QR Center / สร้างและสแกน",
      assetStockAudit: "Stock Audit / ตรวจ PC & Monitor",
      calendar: "ปฏิทิน",
      reports: "รายงาน",
      gatepassManagement: "จัดการ Gatepass",
      gatepassInOut: "Gatepass In-Out",
      gatepassDailyReport: "รายงานรถเข้า-ออกประจำวัน",
      gatepassRegistry: "ทะเบียนรถ TDK APPROVED",
      settings: "ตั้งค่า",
      announcements: "จัดการประกาศ IT",
    },
  },
  en: {
    companyName: "TDK Industrial Co., Ltd.",
    workspace: "IT Service Center",
    sectionMain: "Workspace",
    sectionManage: "Management",
    expandSidebar: "Expand sidebar",
    collapseSidebar: "Collapse sidebar",
    closeSidebar: "Close sidebar",
    online: "Online",
    account: "Signed in",
    nav: {
      tickets: "Repair tickets",
      serviceRequests: "Service requests",
      accessRequests: "Access requests",
      notebookBorrow: "Notebook lending",
      workLogs: "IT work logs",
      workGeneral: "General work record",
      workMovement: "Asset movement record",
      workHistory: "Combined history",
      stockManagement: "IT stock management",
      stockWalkIn: "Walk-in issue record",
      stockReceive: "Receive stock from purchase",
      stockHistory: "Stock issue history",
      incoming: "New tickets",
      active: "In progress",
      history: "History",
      assetManagementGroup: "IT assets",
      assetManagement: "Asset management",
      assetAssignedEmployee: "Assigned employee",
      assetShared: "Shared",
      assetLocation: "Fixed location",
      assetStock: "Stock / spare",
      employeeAssetDirectory: "Employee asset directory",
      assetQrCenter: "Create & scan Asset QR",
      assetStockAudit: "PC / Monitor stock audit",
      calendar: "Calendar",
      reports: "Reports",
      gatepassManagement: "Gatepass management",
      gatepassInOut: "Gatepass In-Out",
      gatepassDailyReport: "Daily vehicle In-Out report",
      gatepassRegistry: "TDK APPROVED vehicle registry",
      settings: "Settings",
      announcements: "IT announcements",
    },
  },
  ko: {
    companyName: "TDK Industrial Co., Ltd.",
    workspace: "IT Service Center",
    sectionMain: "Workspace",
    sectionManage: "Management",
    expandSidebar: "사이드바 펼치기",
    collapseSidebar: "사이드바 접기",
    closeSidebar: "사이드바 닫기",
    online: "온라인",
    account: "로그인됨",
    nav: {
      tickets: "수리 작업",
      serviceRequests: "서비스 요청",
      accessRequests: "권한 요청",
      notebookBorrow: "노트북 대여/반납",
      workLogs: "IT 작업 기록",
      workGeneral: "일반 작업 기록",
      workMovement: "장비 이동 기록",
      workHistory: "통합 이력",
      stockManagement: "IT 재고 관리",
      stockWalkIn: "워크인 출고 기록",
      stockReceive: "구매 입고 등록",
      stockHistory: "재고 출고 이력",
      incoming: "새 작업",
      active: "진행 중",
      history: "이력",
      assetManagementGroup: "IT 자산",
      assetManagement: "자산 관리",
      assetAssignedEmployee: "직원 전용",
      assetShared: "공용",
      assetLocation: "고정 위치",
      assetStock: "재고 / 예비",
      employeeAssetDirectory: "직원 및 IT 장비",
      assetQrCenter: "Asset QR 생성 및 스캔",
      assetStockAudit: "PC / Monitor 재고 실사",
      calendar: "캘린더",
      reports: "보고서",
      gatepassManagement: "Gatepass 출입 관리",
      gatepassInOut: "Gatepass In-Out",
      gatepassDailyReport: "일일 차량 입출차 보고서",
      gatepassRegistry: "TDK APPROVED 차량 원장",
      settings: "설정",
      announcements: "IT 공지 관리",
    },
  },
};

const STOCK_SECTION_PAGE_IDS = [
  DASHBOARD_PAGE_IDS.STOCK_MANAGEMENT,
  DASHBOARD_PAGE_IDS.STOCK_WALK_IN,
  DASHBOARD_PAGE_IDS.STOCK_RECEIVE,
  DASHBOARD_PAGE_IDS.STOCK_HISTORY,
];

const ASSET_SECTION_PAGE_IDS = [
  DASHBOARD_PAGE_IDS.ASSET_MANAGEMENT,
  DASHBOARD_PAGE_IDS.EMPLOYEE_ASSET_DIRECTORY,
  DASHBOARD_PAGE_IDS.ASSET_QR_CENTER,
  DASHBOARD_PAGE_IDS.ASSET_STOCK_AUDIT,
];

const WORK_LOG_SECTION_PAGE_IDS = [
  DASHBOARD_PAGE_IDS.IT_WORK_LOGS,
  DASHBOARD_PAGE_IDS.IT_WORK_GENERAL,
  DASHBOARD_PAGE_IDS.IT_ASSET_MOVEMENTS,
  DASHBOARD_PAGE_IDS.IT_WORK_HISTORY,
];

const GATEPASS_SECTION_PAGE_IDS = [
  DASHBOARD_PAGE_IDS.GATEPASS_MANAGEMENT,
  DASHBOARD_PAGE_IDS.GATEPASS_DAILY_REPORT,
  DASHBOARD_PAGE_IDS.GATEPASS_REGISTRY,
];

function NotificationBadge({ count, tone = "rose" }) {
  if (!count) return null;

  const toneClass = tone === "amber" ? "bg-amber-500" : tone === "violet" ? "bg-violet-500" : "bg-rose-500";

  return (
    <span className={`absolute -right-2 -top-2 inline-flex min-w-4 items-center justify-center rounded-full ${toneClass} px-1 py-0.5 text-[9px] font-black leading-none text-white shadow-sm ring-2 ring-white dark:ring-[#0f172a]`}>
      {count > 9 ? "9+" : count}
    </span>
  );
}

function SidebarSection({ label, collapsed, children }) {
  return (
    <div className="space-y-1">
      {!collapsed ? (
        <p className="px-3 pt-3.5 text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">
          {label}
        </p>
      ) : null}
      <ul className="space-y-1">{children}</ul>
    </div>
  );
}

function NavButton({
  item,
  active,
  collapsed,
  isDarkTheme = false,
  expandable = false,
  expanded = false,
  onClick,
  badge,
  badgeTone,
}) {
  const Icon = item.icon;
  const activeClass = active
    ? isDarkTheme
      ? "border-[#5f86d8]/45 bg-[#162136] text-[#dbe7ff]"
      : "border-[#9bbcff] bg-[#eef4ff] text-[#16448d]"
    : isDarkTheme
      ? "border-transparent text-slate-300 hover:bg-[#162136] hover:text-slate-100"
      : "border-transparent text-slate-700 hover:bg-[#f4f8ff] hover:text-[#16448d]";
  const iconClass = active
    ? isDarkTheme ? "text-[#9bbcff]" : "text-[#2b59b0]"
    : isDarkTheme ? "text-slate-400 group-hover:text-[#9bbcff]" : "text-slate-500 group-hover:text-[#2b59b0]";

  return (
    <button
      type="button"
      title={collapsed ? item.label : undefined}
      onClick={onClick}
      aria-expanded={expandable ? expanded : undefined}
      className={`group relative flex w-full items-center rounded-xl border px-3 py-2 text-left text-sm font-semibold transition-all duration-200 ${collapsed ? "lg:justify-center lg:px-2.5" : ""} ${activeClass}`}
    >
      <span className={`relative inline-flex h-7 w-7 shrink-0 items-center justify-center transition-colors ${iconClass}`}>
        <Icon size={17} strokeWidth={2.25} />
        <NotificationBadge count={badge} tone={badgeTone} />
      </span>
      {!collapsed ? <span className="ml-2.5 min-w-0 flex-1 truncate">{item.label}</span> : null}
      {!collapsed && expandable ? (
        <ChevronDown
          size={15}
          className={`ml-2 shrink-0 text-slate-400 transition-transform duration-300 ${expanded ? "rotate-180 text-[#2b59b0]" : ""}`}
        />
      ) : null}
    </button>
  );
}

function SubMenu({ open, items, isActive, onSelect, isDarkTheme = false, expandedItemId = "", onToggleItem, isChildActive, onSelectChild }) {
  return (
    <div className={`overflow-hidden pl-5 transition-all duration-300 ease-out ${open ? "mt-1 max-h-[38rem] opacity-100" : "max-h-0 opacity-0"}`}>
      <ul className={`space-y-1 border-l pl-2.5 ${isDarkTheme ? "border-slate-700" : "border-[#d8e4f8]"}`}>
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActive(item);
          const hasChildren = Array.isArray(item.children) && item.children.length > 0;
          const childOpen = expandedItemId === item.id;

          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => hasChildren ? onToggleItem?.(item) : onSelect(item)}
                aria-expanded={hasChildren ? childOpen : undefined}
                className={`group flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-sm font-semibold transition-all duration-200 ${active ? isDarkTheme ? "bg-[#2b59b0] text-white" : "bg-[#2b59b0] text-white" : isDarkTheme ? "text-slate-400 hover:bg-[#162136] hover:text-[#9bbcff]" : "text-slate-600 hover:bg-[#f4f8ff] hover:text-[#2b59b0]"}`}
              >
                <Icon size={14} strokeWidth={2.25} className={active ? "text-white" : isDarkTheme ? "text-slate-500 group-hover:text-[#9bbcff]" : "text-slate-400 group-hover:text-[#2b59b0]"} />
                <span className="min-w-0 flex-1 leading-5">{item.label}</span>
                {hasChildren ? <ChevronDown size={13} className={`shrink-0 transition-transform ${childOpen ? "rotate-180" : ""}`} /> : null}
                {item.count != null ? (
                  <span
                    className={`inline-flex min-w-7 shrink-0 items-center justify-center rounded-md px-1.5 py-0.5 text-[11px] font-black ${
                      active
                        ? "bg-white/20 text-white"
                        : isDarkTheme
                          ? "bg-slate-800 text-slate-300"
                          : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {Number(item.count || 0).toLocaleString()}
                  </span>
                ) : null}
              </button>
              {hasChildren ? (
                <div className={`overflow-hidden transition-all duration-300 ${childOpen ? "mt-1 max-h-64 opacity-100" : "max-h-0 opacity-0"}`}>
                  <ul className={`ml-3 space-y-1 border-l pl-2 ${isDarkTheme ? "border-slate-700" : "border-blue-100"}`}>
                    {item.children.map((child) => {
                      const ChildIcon = child.icon;
                      const childActive = isChildActive?.(child) || false;
                      return (
                        <li key={child.id}>
                          <button
                            type="button"
                            onClick={() => onSelectChild?.(child)}
                            className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-semibold transition ${childActive ? isDarkTheme ? "bg-blue-500/15 text-blue-200 ring-1 ring-blue-400/30" : "bg-blue-50 text-blue-700 ring-1 ring-blue-200" : isDarkTheme ? "text-slate-400 hover:bg-slate-800 hover:text-blue-300" : "text-slate-500 hover:bg-blue-50 hover:text-blue-700"}`}
                          >
                            <ChildIcon size={13} />
                            <span className="min-w-0 flex-1">{child.label}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const ITDashboardSidebar = ({
  sidebarOpen,
  setSidebarOpen,
  sidebarCollapsed,
  setSidebarCollapsed,
  theme = "light",
  currentUserRole,
  currentPage,
  onNavigatePage,
  assetAssignmentFilter = "all",
  stockManagementSection = "issue",
  onNavigateStockSection,
  notificationCount = 0,
  serviceRequestNotificationCount = 0,
  notebookNotificationCount = 0,
  repairCounts = {},
}) => {
  const { tt } = useScopedI18n(SIDEBAR_TRANSLATIONS);
  const isDarkTheme = theme === "dark";
  const sidebarShellClass = isDarkTheme
    ? "border-slate-800 bg-[#0f172a] text-slate-200 shadow-[18px_0_45px_rgba(2,6,23,0.5)] ring-slate-800/80"
    : "border-slate-200 bg-white text-slate-700 shadow-[18px_0_45px_rgba(15,23,42,0.13)] ring-slate-200/60";
  const headerClass = isDarkTheme ? "border-slate-800" : "border-slate-100";
  const logoClass = isDarkTheme
    ? "border-[#5f86d8]/25 bg-white p-1.5 shadow-sm shadow-slate-950/40 ring-4 ring-[#2b59b0]/15"
    : "border-[#2b59b0]/15 bg-white p-1.5 shadow-sm shadow-slate-200/70 ring-4 ring-[#2b59b0]/5";
  const titleClass = isDarkTheme ? "text-slate-100" : "text-slate-950";
  const subtitleClass = isDarkTheme ? "text-slate-400" : "text-slate-500";
  const collapseButtonClass = isDarkTheme
    ? "border-slate-700 bg-[#111827] text-slate-300 shadow-sm hover:border-[#5f86d8]/50 hover:bg-[#162136] hover:text-[#dbe7ff]"
    : "border-slate-200 bg-white text-slate-500 shadow-sm hover:border-[#2b59b0]/30 hover:bg-[#eff4ff] hover:text-[#2b59b0]";
  const mobileCloseButtonClass = isDarkTheme
    ? "text-slate-400 hover:bg-[#162136] hover:text-slate-100"
    : "text-slate-400 hover:bg-slate-100 hover:text-slate-900";
  const navScrollbarClass = isDarkTheme
    ? "[scrollbar-width:thin] [scrollbar-color:#475569_transparent]"
    : "[scrollbar-width:thin] [scrollbar-color:#cbd5e1_transparent]";
  const [repairMenuExpanded, setRepairMenuExpanded] = useState(
    [
      DASHBOARD_PAGE_IDS.DASHBOARD,
      DASHBOARD_PAGE_IDS.TICKETS,
      DASHBOARD_PAGE_IDS.ACTIVE,
      DASHBOARD_PAGE_IDS.HISTORY,
    ].includes(currentPage),
  );
  const [stockMenuExpanded, setStockMenuExpanded] = useState(
    STOCK_SECTION_PAGE_IDS.includes(currentPage),
  );
  const [assetMenuExpanded, setAssetMenuExpanded] = useState(
    ASSET_SECTION_PAGE_IDS.includes(currentPage),
  );
  const [assetManagementMenuExpanded, setAssetManagementMenuExpanded] = useState(
    currentPage === DASHBOARD_PAGE_IDS.ASSET_MANAGEMENT,
  );
  const [workLogMenuExpanded, setWorkLogMenuExpanded] = useState(
    WORK_LOG_SECTION_PAGE_IDS.includes(currentPage),
  );
  const [gatepassMenuExpanded, setGatepassMenuExpanded] = useState(
    GATEPASS_SECTION_PAGE_IDS.includes(currentPage),
  );

  const repairSubItems = useMemo(() => [
    { id: DASHBOARD_PAGE_IDS.TICKETS, label: tt("nav.incoming"), icon: Ticket, count: repairCounts.incoming },
    { id: DASHBOARD_PAGE_IDS.ACTIVE, label: tt("nav.active"), icon: Activity, count: repairCounts.active },
    { id: DASHBOARD_PAGE_IDS.HISTORY, label: tt("nav.history"), icon: History, count: repairCounts.history },
  ], [repairCounts.active, repairCounts.history, repairCounts.incoming, tt]);

  const stockSubItems = useMemo(() => [
    { id: "issue", pageId: DASHBOARD_PAGE_IDS.STOCK_WALK_IN, label: tt("nav.stockWalkIn"), icon: Activity },
    { id: "receive", pageId: DASHBOARD_PAGE_IDS.STOCK_RECEIVE, label: tt("nav.stockReceive"), icon: Package },
    { id: "history", pageId: DASHBOARD_PAGE_IDS.STOCK_HISTORY, label: tt("nav.stockHistory"), icon: History },
  ], [tt]);

  const assetAssignmentSubItems = useMemo(() => [
    { id: "employee", assignmentType: "employee", label: tt("nav.assetAssignedEmployee"), icon: UserRound },
    { id: "shared", assignmentType: "shared", label: tt("nav.assetShared"), icon: UsersRound },
    { id: "location", assignmentType: "location", label: tt("nav.assetLocation"), icon: MapPin },
    { id: "stock", assignmentType: "stock", label: tt("nav.assetStock"), icon: Package },
  ], [tt]);

  const assetSubItems = useMemo(() => [
    { id: DASHBOARD_PAGE_IDS.ASSET_MANAGEMENT, label: tt("nav.assetManagement"), icon: HardDrive, children: assetAssignmentSubItems },
    { id: DASHBOARD_PAGE_IDS.EMPLOYEE_ASSET_DIRECTORY, label: tt("nav.employeeAssetDirectory"), icon: UsersRound },
    { id: DASHBOARD_PAGE_IDS.ASSET_QR_CENTER, label: tt("nav.assetQrCenter"), icon: QrCode },
    { id: DASHBOARD_PAGE_IDS.ASSET_STOCK_AUDIT, label: tt("nav.assetStockAudit"), icon: ClipboardCheck },
  ], [assetAssignmentSubItems, tt]);

  const workLogSubItems = useMemo(() => [
    { id: DASHBOARD_PAGE_IDS.IT_WORK_GENERAL, label: tt("nav.workGeneral"), icon: ClipboardList },
    { id: DASHBOARD_PAGE_IDS.IT_ASSET_MOVEMENTS, label: tt("nav.workMovement"), icon: Truck },
    { id: DASHBOARD_PAGE_IDS.IT_WORK_HISTORY, label: tt("nav.workHistory"), icon: History },
  ], [tt]);

  const gatepassSubItems = useMemo(() => [
    { id: DASHBOARD_PAGE_IDS.GATEPASS_MANAGEMENT, label: tt("nav.gatepassInOut"), icon: CarFront },
    { id: DASHBOARD_PAGE_IDS.GATEPASS_DAILY_REPORT, label: tt("nav.gatepassDailyReport"), icon: BarChart3 },
    { id: DASHBOARD_PAGE_IDS.GATEPASS_REGISTRY, label: tt("nav.gatepassRegistry"), icon: ShieldCheck },
  ], [tt]);

  const primaryItems = useMemo(() => [
    { id: DASHBOARD_PAGE_IDS.TICKETS, label: tt("nav.tickets"), icon: Ticket, group: "repair", badge: notificationCount, badgeTone: "rose" },
    { id: DASHBOARD_PAGE_IDS.SERVICE_REQUESTS, label: tt("nav.serviceRequests"), icon: Package, badge: serviceRequestNotificationCount, badgeTone: "violet" },
    { id: DASHBOARD_PAGE_IDS.STOCK_MANAGEMENT, label: tt("nav.stockManagement"), icon: Package, group: "stock" },
    { id: DASHBOARD_PAGE_IDS.ACCESS_REQUESTS, label: tt("nav.accessRequests"), icon: KeyRound },
    { id: DASHBOARD_PAGE_IDS.NOTEBOOK_BORROW, label: tt("nav.notebookBorrow"), icon: Laptop, badge: notebookNotificationCount, badgeTone: "amber" },
    { id: DASHBOARD_PAGE_IDS.IT_WORK_LOGS, label: tt("nav.workLogs"), icon: ClipboardCheck, group: "workLogs" },
  ], [notebookNotificationCount, notificationCount, serviceRequestNotificationCount, tt]);

  const managementItems = useMemo(() => [
    ...(["admin", "it_support"].includes(currentUserRole) ? [{ id: DASHBOARD_PAGE_IDS.ANNOUNCEMENTS, label: tt("nav.announcements"), icon: Megaphone }] : []),
    { id: "ASSET_MANAGEMENT_GROUP", label: tt("nav.assetManagementGroup"), icon: HardDrive, group: "assets" },
    { id: DASHBOARD_PAGE_IDS.CALENDAR, label: tt("nav.calendar"), icon: CalendarDays },
    { id: DASHBOARD_PAGE_IDS.REPORTS, label: tt("nav.reports"), icon: BarChart3 },
    { id: "GATEPASS_MANAGEMENT_GROUP", label: tt("nav.gatepassManagement"), icon: CarFront, group: "gatepass" },
    { id: DASHBOARD_PAGE_IDS.SETTINGS, label: tt("nav.settings"), icon: Settings },
  ], [tt, currentUserRole]);

  useEffect(() => {
    if ([
      DASHBOARD_PAGE_IDS.DASHBOARD,
      DASHBOARD_PAGE_IDS.TICKETS,
      DASHBOARD_PAGE_IDS.ACTIVE,
      DASHBOARD_PAGE_IDS.HISTORY,
    ].includes(currentPage)) {
      setRepairMenuExpanded(true);
    }
    if (STOCK_SECTION_PAGE_IDS.includes(currentPage)) {
      setStockMenuExpanded(true);
    }
    if (ASSET_SECTION_PAGE_IDS.includes(currentPage)) {
      setAssetMenuExpanded(true);
    }
    if (currentPage === DASHBOARD_PAGE_IDS.ASSET_MANAGEMENT) {
      setAssetManagementMenuExpanded(true);
    }
    if (WORK_LOG_SECTION_PAGE_IDS.includes(currentPage)) {
      setWorkLogMenuExpanded(true);
    }
    if (GATEPASS_SECTION_PAGE_IDS.includes(currentPage)) {
      setGatepassMenuExpanded(true);
    }
  }, [currentPage]);

  const isRepairActive = currentPage === DASHBOARD_PAGE_IDS.DASHBOARD ||
    currentPage === DASHBOARD_PAGE_IDS.TICKETS ||
    currentPage === DASHBOARD_PAGE_IDS.ACTIVE ||
    currentPage === DASHBOARD_PAGE_IDS.HISTORY;
  const isStockActive = STOCK_SECTION_PAGE_IDS.includes(currentPage);
  const isAssetActive = ASSET_SECTION_PAGE_IDS.includes(currentPage);
  const isWorkLogActive = WORK_LOG_SECTION_PAGE_IDS.includes(currentPage);
  const isGatepassActive = GATEPASS_SECTION_PAGE_IDS.includes(currentPage);

  const navigate = (pageId) => {
    onNavigatePage?.(pageId);
    setSidebarOpen(false);
  };

  const navigateStock = (sectionId = "issue", pageId) => {
    const targetPageId = pageId || stockSubItems.find((item) => item.id === sectionId)?.pageId || DASHBOARD_PAGE_IDS.STOCK_WALK_IN;
    if (onNavigateStockSection) {
      onNavigateStockSection(sectionId, targetPageId);
    } else {
      onNavigatePage?.(targetPageId);
    }
    setSidebarOpen(false);
  };

  const navigateAssetAssignment = (assignmentType) => {
    onNavigatePage?.(DASHBOARD_PAGE_IDS.ASSET_MANAGEMENT, { assignmentType });
    setAssetManagementMenuExpanded(true);
    setSidebarOpen(false);
  };

  const isItemActive = (item) => {
    if (item.group === "repair") return isRepairActive;
    if (item.group === "stock") return isStockActive;
    if (item.group === "assets") return isAssetActive;
    if (item.group === "workLogs") return isWorkLogActive;
    return currentPage === item.id;
  };

  const renderNavItem = (item) => {
    if (item.group === "repair" && !sidebarCollapsed) {
      return (
        <li key={item.id}>
          <NavButton
            item={item}
            active={isRepairActive}
            isDarkTheme={isDarkTheme}
            expandable
            expanded={repairMenuExpanded}
            badge={item.badge}
            badgeTone={item.badgeTone}
            onClick={() => {
              setRepairMenuExpanded((previous) => !previous);
              if (!isRepairActive) onNavigatePage?.(DASHBOARD_PAGE_IDS.TICKETS);
            }}
          />
          <SubMenu
            open={repairMenuExpanded}
            items={repairSubItems}
            isDarkTheme={isDarkTheme}
            isActive={(subItem) => (
              currentPage === subItem.id
              || (currentPage === DASHBOARD_PAGE_IDS.DASHBOARD && subItem.id === DASHBOARD_PAGE_IDS.TICKETS)
            )}
            onSelect={(subItem) => navigate(subItem.id)}
          />
        </li>
      );
    }

    if (item.group === "stock" && !sidebarCollapsed) {
      return (
        <li key={item.id}>
          <NavButton
            item={item}
            active={isStockActive}
            isDarkTheme={isDarkTheme}
            expandable
            expanded={stockMenuExpanded}
            onClick={() => {
              setStockMenuExpanded((previous) => !previous);
              if (!isStockActive) navigateStock(stockManagementSection || "issue");
            }}
          />
          <SubMenu
            open={stockMenuExpanded}
            items={stockSubItems}
            isDarkTheme={isDarkTheme}
            isActive={(subItem) => currentPage === subItem.pageId || (currentPage === DASHBOARD_PAGE_IDS.STOCK_MANAGEMENT && stockManagementSection === subItem.id)}
            onSelect={(subItem) => navigateStock(subItem.id, subItem.pageId)}
          />
        </li>
      );
    }

    if (item.group === "assets" && !sidebarCollapsed) {
      return (
        <li key={item.id}>
          <NavButton
            item={item}
            active={isAssetActive}
            isDarkTheme={isDarkTheme}
            expandable
            expanded={assetMenuExpanded}
            onClick={() => setAssetMenuExpanded((previous) => !previous)}
          />
          <SubMenu
            open={assetMenuExpanded}
            items={assetSubItems}
            isDarkTheme={isDarkTheme}
            isActive={(subItem) => currentPage === subItem.id}
            onSelect={(subItem) => navigate(subItem.id)}
            expandedItemId={assetManagementMenuExpanded ? DASHBOARD_PAGE_IDS.ASSET_MANAGEMENT : ""}
            onToggleItem={(subItem) => {
              setAssetManagementMenuExpanded((previous) => !previous);
              if (currentPage !== subItem.id) onNavigatePage?.(subItem.id, { assignmentType: "all" });
            }}
            isChildActive={(child) => currentPage === DASHBOARD_PAGE_IDS.ASSET_MANAGEMENT && assetAssignmentFilter === child.assignmentType}
            onSelectChild={(child) => navigateAssetAssignment(child.assignmentType)}
          />
        </li>
      );
    }

    if (item.group === "workLogs" && !sidebarCollapsed) {
      return (
        <li key={item.id}>
          <NavButton
            item={item}
            active={isWorkLogActive}
            isDarkTheme={isDarkTheme}
            expandable
            expanded={workLogMenuExpanded}
            onClick={() => {
              setWorkLogMenuExpanded((previous) => !previous);
              if (!isWorkLogActive) onNavigatePage?.(DASHBOARD_PAGE_IDS.IT_WORK_GENERAL);
            }}
          />
          <SubMenu
            open={workLogMenuExpanded}
            items={workLogSubItems}
            isDarkTheme={isDarkTheme}
            isActive={(subItem) => (
              currentPage === subItem.id
              || (currentPage === DASHBOARD_PAGE_IDS.IT_WORK_LOGS && subItem.id === DASHBOARD_PAGE_IDS.IT_WORK_GENERAL)
            )}
            onSelect={(subItem) => navigate(subItem.id)}
          />
        </li>
      );
    }

    if (item.group === "gatepass" && !sidebarCollapsed) {
      return (
        <li key={item.id}>
          <NavButton
            item={item}
            active={isGatepassActive}
            isDarkTheme={isDarkTheme}
            expandable
            expanded={gatepassMenuExpanded}
            onClick={() => {
              setGatepassMenuExpanded((previous) => !previous);
              if (!isGatepassActive) onNavigatePage?.(DASHBOARD_PAGE_IDS.GATEPASS_MANAGEMENT);
            }}
          />
          <SubMenu
            open={gatepassMenuExpanded}
            items={gatepassSubItems}
            isDarkTheme={isDarkTheme}
            isActive={(subItem) => currentPage === subItem.id}
            onSelect={(subItem) => navigate(subItem.id)}
          />
        </li>
      );
    }

    return (
      <li key={item.id}>
        <NavButton
          item={item}
          active={isItemActive(item)}
          collapsed={sidebarCollapsed}
          isDarkTheme={isDarkTheme}
          badge={item.badge}
          badgeTone={item.badgeTone}
          onClick={() => {
            if (item.group === "stock") {
              navigateStock(stockManagementSection || "issue");
              return;
            }
            if (item.group === "assets") {
              navigate(DASHBOARD_PAGE_IDS.ASSET_MANAGEMENT);
              return;
            }
            if (item.group === "workLogs") {
              navigate(DASHBOARD_PAGE_IDS.IT_WORK_GENERAL);
              return;
            }
            if (item.group === "gatepass") {
              navigate(DASHBOARD_PAGE_IDS.GATEPASS_MANAGEMENT);
              return;
            }
            navigate(item.id);
          }}
        />
      </li>
    );
  };

  return (
    <>
      <button
        type="button"
        aria-label={tt("closeSidebar")}
        onClick={() => setSidebarOpen(false)}
        className={`fixed inset-0 z-40 bg-slate-950/35 backdrop-blur-sm transition-opacity duration-300 lg:hidden ${sidebarOpen ? "opacity-100" : "pointer-events-none opacity-0"}`}
      />
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 transform border-r ring-1 backdrop-blur-xl transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${sidebarShellClass} ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} ${sidebarCollapsed ? "lg:w-20" : "lg:w-72"} lg:translate-x-0`}
      >
        <div className="flex h-full min-h-0 flex-col">
          <header className={`relative shrink-0 border-b px-3 py-3 ${headerClass}`}>
            <div className={`flex items-center gap-2 ${sidebarCollapsed ? "lg:justify-center" : "justify-between"}`}>
              <div className={`flex min-w-0 items-center gap-3 ${sidebarCollapsed ? "lg:justify-center" : ""}`}>
                <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${logoClass}`}>
                  <img src={tdkLogo} alt="TDK Industrial logo" className="h-full w-full object-contain" />
                </div>
                {!sidebarCollapsed ? (
                  <div className="min-w-0">
                    <p className={`truncate text-sm font-black uppercase tracking-tight ${titleClass}`}>TDK Industrial</p>
                    <p className={`truncate text-[10px] font-semibold ${subtitleClass}`}>{tt("companyName")}</p>
                  </div>
                ) : null}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSidebarCollapsed((previous) => !previous)}
                  className={`hidden items-center justify-center rounded-xl border p-2 transition lg:inline-flex ${collapseButtonClass} ${sidebarCollapsed ? "absolute -right-3 top-5 z-10" : ""}`}
                  aria-label={sidebarCollapsed ? tt("expandSidebar") : tt("collapseSidebar")}
                >
                  {sidebarCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
                </button>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className={`rounded-xl p-2 transition lg:hidden ${mobileCloseButtonClass}`}
                  aria-label={tt("closeSidebar")}
                >
                  <XIcon size={17} />
                </button>
              </div>
            </div>
          </header>

          <nav className={`min-h-0 flex-1 overflow-y-auto px-3 pb-24 pt-2.5 ${navScrollbarClass}`}>
            <SidebarSection label={tt("sectionMain")} collapsed={sidebarCollapsed}>
              {primaryItems.map(renderNavItem)}
            </SidebarSection>
            <SidebarSection label={tt("sectionManage")} collapsed={sidebarCollapsed}>
              {managementItems.map(renderNavItem)}
            </SidebarSection>
          </nav>

        </div>
      </aside>
    </>
  );
};

export default ITDashboardSidebar;
