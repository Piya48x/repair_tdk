import React, { useEffect, useRef, useState } from "react";
import {
  AppWindow,
  Bell,
  BriefcaseBusiness,
  Building2,
  Sun,
  Moon,
  ChevronDown,
  ExternalLink,
  Globe2,
  LogOut,
  MapPinned,
  RefreshCw,
  Menu,
  ScanLine,
} from "lucide-react";
import { getITDashboardTheme } from "../theme/itDashboardTheme";
import { useI18n } from "../../../i18n/LanguageProvider";
import LanguageSwitcher from "../../../components/LanguageSwitcher.jsx";

const QUICK_APPS = [
  { id: "groupware", label: "Groupware", description: "ระบบงานภายใน", href: "http://gw2.e-dk.co.kr/LoginInfo/", icon: BriefcaseBusiness, tone: "blue" },
  { id: "e-business", label: "E-Business Plus", description: "ระบบงานบุคคล", href: "http://hr.tdk.co.th/TDK/Login.aspx", icon: Building2, tone: "violet" },
  { id: "map-layout", label: "Map Layout", description: "แผนผังโรงงาน", href: "https://map3dtdk.vercel.app/", icon: MapPinned, tone: "emerald" },
  { id: "website", label: "Website", description: "เว็บไซต์บริษัท", href: "https://cheerful-pudding-d128cc.netlify.app/", icon: Globe2, tone: "amber" },
];

const QUICK_APP_TONES = {
  blue: "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300",
  violet: "bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300",
  emerald: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
  amber: "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300",
};

const ITDashboardHeader = ({
  theme,
  toggleTheme,
  sidebarOpen,
  setSidebarOpen,
  notificationCount,
  setNotificationCount,
  setActiveTab,
  currentUser,
  onLogout,
  syncText,
  syncAgoText,
  isOnline,
  onScanAsset,
}) => {
  const { t } = useI18n();
  const uiTheme = getITDashboardTheme(theme);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [quickAppsOpen, setQuickAppsOpen] = useState(false);
  const mobileProfileRef = useRef(null);
  const desktopProfileRef = useRef(null);
  const mobileQuickAppsRef = useRef(null);
  const desktopQuickAppsRef = useRef(null);

  useEffect(() => {
    const onClickOutside = (event) => {
      const target = event.target;

      if (
        mobileProfileRef.current?.contains(target)
        || desktopProfileRef.current?.contains(target)
        || mobileQuickAppsRef.current?.contains(target)
        || desktopQuickAppsRef.current?.contains(target)
      ) {
        return;
      }

      setProfileMenuOpen(false);
      setQuickAppsOpen(false);
    };

    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;
      setProfileMenuOpen(false);
      setQuickAppsOpen(false);
    };

    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const headingTextClass = theme === "dark" ? "text-slate-100" : "text-slate-900";
  const secondaryTextClass = theme === "dark" ? "text-slate-400" : "text-slate-500";
  const profileHeadingTextClass = theme === "dark" ? "text-slate-100" : "text-slate-900";
  const profileSecondaryTextClass = theme === "dark" ? "text-slate-300" : "text-slate-600";
  const profileMetaTextClass = theme === "dark" ? "text-slate-500" : "text-slate-400";
  const menuDividerClass = theme === "dark" ? "border-slate-700" : "border-slate-200";
  const menuHoverDangerClass = theme === "dark" ? "hover:bg-red-900/20" : "hover:bg-red-50";
  const compactSurfaceClass = theme === "dark"
    ? "border-slate-700 bg-slate-900/90 shadow-sm shadow-slate-950/25"
    : "border-slate-200 bg-white/95 shadow-sm shadow-slate-200/80";
  const switcherRailClass = theme === "dark"
    ? "border-slate-700 bg-slate-900/85 shadow-sm shadow-slate-950/20"
    : "border-slate-200 bg-white/90 shadow-sm shadow-slate-200/70";
  const currentUserName = currentUser?.name || "IT";
  const currentUserAvatar =
    currentUser?.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(currentUserName)}&background=2B59B0&color=fff`;
  const notificationBadge = notificationCount > 99 ? "99+" : notificationCount;
  const syncStatusText = syncAgoText || `${t("common.syncing")}...`;

  const handleNotificationClick = () => {
    setActiveTab("INCOMING");
    setNotificationCount(0);
  };

  const handleProfileMenuToggle = () => {
    setQuickAppsOpen(false);
    setProfileMenuOpen((previous) => !previous);
  };

  const handleQuickAppsToggle = () => {
    setProfileMenuOpen(false);
    setQuickAppsOpen((previous) => !previous);
  };

  const handleLogoutClick = () => {
    setProfileMenuOpen(false);
    onLogout();
  };

  const renderProfileMenu = () => (
    <div
      className={`absolute right-0 top-full z-[90] mt-2 w-[min(16rem,calc(100vw-1.5rem))] rounded-xl border p-2 shadow-lg sm:w-60 ${theme === "dark" ? "border-slate-700 bg-slate-900" : "border-slate-200 bg-white"}`}
    >
      <div className={`border-b px-2 py-2 ${menuDividerClass}`}>
        <p className={`truncate text-xs font-semibold ${profileHeadingTextClass}`}>
          {currentUserName}
        </p>
        <p className={`truncate text-[11px] ${profileSecondaryTextClass}`}>
          {currentUser?.department || t("common.itDepartment")}
        </p>
        <p className={`text-[11px] ${profileMetaTextClass}`}>
          {syncStatusText}
        </p>
        <div className={`mt-2 border-t pt-2 sm:hidden ${menuDividerClass}`}>
          <p className={`mb-1.5 text-[10px] font-semibold ${profileMetaTextClass}`}>Language</p>
          <LanguageSwitcher mode="nav" isDarkTheme={theme === "dark"} />
        </div>
      </div>

      <button
        onClick={handleLogoutClick}
        className={`mt-1 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold text-red-600 transition-colors ${menuHoverDangerClass}`}
      >
        <LogOut size={14} />
        {t("common.signOut")}
      </button>
    </div>
  );

  const renderQuickAppsMenu = (mobile = false) => (
    <div
      className={`${mobile ? "fixed inset-x-3 top-20 max-h-[calc(100dvh-5.75rem)] w-auto overflow-y-auto" : "absolute right-0 top-full mt-2 w-[min(20rem,calc(100vw-1.5rem))]"} z-[90] rounded-2xl border p-2.5 shadow-xl ${theme === "dark" ? "border-slate-700 bg-slate-900 shadow-slate-950/40" : "border-slate-200 bg-white shadow-slate-300/40"}`}
      role="menu"
      aria-label="Quick Apps"
    >
      <div className="flex items-center justify-between px-1.5 pb-2 pt-0.5">
        <div>
          <p className={`text-xs font-black ${profileHeadingTextClass}`}>Quick Apps</p>
          <p className={`mt-0.5 text-[10px] ${profileMetaTextClass}`}>ทางลัดไปยังระบบที่ใช้บ่อย</p>
        </div>
        <AppWindow size={16} className={secondaryTextClass} />
      </div>
      <div className="space-y-1">
        {QUICK_APPS.map((app) => {
          const Icon = app.icon;
          return (
            <a
              key={app.id}
              href={app.href}
              target="_blank"
              rel="noopener noreferrer"
              role="menuitem"
              onClick={() => setQuickAppsOpen(false)}
              className={`group flex min-w-0 items-center gap-3 rounded-xl px-2.5 py-2.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${theme === "dark" ? "hover:bg-slate-800" : "hover:bg-blue-50"}`}
            >
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${QUICK_APP_TONES[app.tone]}`}>
                <Icon size={19} />
              </span>
              <span className="min-w-0 flex-1">
                <strong className={`block truncate text-xs ${profileHeadingTextClass}`}>{app.label}</strong>
                <small className={`mt-0.5 block truncate text-[10px] ${profileMetaTextClass}`}>{app.description}</small>
              </span>
              <ExternalLink size={13} className={`shrink-0 opacity-40 transition group-hover:opacity-80 ${secondaryTextClass}`} />
            </a>
          );
        })}
      </div>
    </div>
  );

  return (
    <header className={`sticky top-0 z-40 border-b ${uiTheme.headerShell}`}>
      <div className="app-safe-top w-full min-w-0 px-3 sm:px-6">
        <div className="relative z-20 sm:hidden">
          <div className="flex items-center gap-2 py-3">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border transition-colors ${compactSurfaceClass} ${uiTheme.iconButton}`}
              aria-label={t("common.toggleSidebar")}
            >
              <Menu size={17} />
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 whitespace-nowrap">
                <p className={`min-w-0 flex-1 truncate text-[14px] font-black leading-none ${headingTextClass}`}>
                  {t("itDashboard.title")}
                </p>
                <span
                  className={`inline-flex h-2.5 w-2.5 shrink-0 rounded-full ${isOnline ? "bg-emerald-500 shadow-[0_0_0_4px_rgba(16,185,129,0.14)]" : "bg-slate-400"}`}
                  aria-hidden="true"
                />
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1 whitespace-nowrap min-[400px]:gap-1.5">
              <button
                type="button"
                onClick={onScanAsset}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-blue-500/30 bg-blue-500/10 text-blue-500 transition hover:border-blue-500/50 hover:bg-blue-500/20"
                aria-label={t("itDashboard.scanAsset")}
                title={t("itDashboard.scanAsset")}
              >
                <ScanLine size={17} />
              </button>

              <div className="relative z-[80] shrink-0" ref={mobileQuickAppsRef}>
                <button
                  type="button"
                  onClick={handleQuickAppsToggle}
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border transition-colors ${quickAppsOpen ? "border-blue-400 bg-blue-500/15 text-blue-500" : `${compactSurfaceClass} ${uiTheme.iconButton}`}`}
                  aria-label="Quick Apps"
                  title="Quick Apps"
                  aria-haspopup="menu"
                  aria-expanded={quickAppsOpen}
                >
                  <AppWindow size={17} />
                </button>
                {quickAppsOpen ? <div className="sm:hidden">{renderQuickAppsMenu(true)}</div> : null}
              </div>

              <button
                onClick={handleNotificationClick}
                className={`relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border transition-colors ${compactSurfaceClass} ${uiTheme.iconButton}`}
                aria-label={t("common.notifications")}
              >
                <Bell size={16} />
                {notificationCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[1.1rem] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {notificationBadge}
                  </span>
                )}
              </button>

              <div className={`flex shrink-0 items-center gap-0.5 rounded-[1.15rem] border p-0.5 ${switcherRailClass}`}>
                <button
                  onClick={toggleTheme}
                  className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors ${uiTheme.iconButton}`}
                  aria-label={t("common.toggleTheme")}
                >
                  {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
                </button>
                <LanguageSwitcher mode="nav" isDarkTheme={theme === "dark"} className="shrink-0 max-[419px]:hidden" />
              </div>

              <div className="relative z-[80] shrink-0" ref={mobileProfileRef}>
                <button
                  onClick={handleProfileMenuToggle}
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-2xl border p-0.5 transition-colors ${compactSurfaceClass} ${uiTheme.iconButton}`}
                  aria-label={currentUserName}
                >
                  <img
                    src={currentUserAvatar}
                    alt={currentUserName}
                    className="h-8 w-8 rounded-xl object-cover"
                  />
                </button>

                {profileMenuOpen && (
                  <div className="sm:hidden">
                    {renderProfileMenu()}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-20 hidden min-h-16 items-center justify-between gap-3 py-3 sm:flex">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className={`rounded-lg p-2 transition-colors lg:hidden ${uiTheme.iconButton}`}
              aria-label={t("common.toggleSidebar")}
            >
              <Menu size={18} />
            </button>

            <div className="min-w-0">
              <p className={`truncate text-sm font-bold sm:text-base ${headingTextClass}`}>
                {t("itDashboard.title")}
              </p>
              <p className={`truncate text-xs ${secondaryTextClass}`}>
                {t("itDashboard.subtitle")}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <div
              className={`hidden items-center gap-2 rounded-lg border px-2 py-1 text-[11px] font-semibold lg:flex ${uiTheme.statusBadge}`}
            >
              <span
                className={`h-2 w-2 rounded-full ${isOnline ? "bg-emerald-500" : "bg-slate-400"}`}
              />
              <RefreshCw size={12} />
              <span>{t("common.syncing")} {syncText || "--:--"}</span>
            </div>

            <button
              type="button"
              onClick={onScanAsset}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-blue-500/30 bg-blue-500/10 px-3 text-xs font-bold text-blue-500 transition hover:border-blue-500/50 hover:bg-blue-500/20 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              aria-label={t("itDashboard.scanAsset")}
              title={t("itDashboard.scanAsset")}
            >
              <ScanLine size={17} />
              <span className="hidden xl:inline">{t("itDashboard.scanAsset")}</span>
              <span className="hidden md:inline xl:hidden">{t("itDashboard.scanShort")}</span>
            </button>

            <div className="relative z-[80] shrink-0" ref={desktopQuickAppsRef}>
              <button
                type="button"
                onClick={handleQuickAppsToggle}
                className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl border px-2.5 text-xs font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${quickAppsOpen ? "border-blue-400 bg-blue-500/15 text-blue-500" : `${compactSurfaceClass} ${uiTheme.iconButton}`}`}
                aria-label="Quick Apps"
                title="Quick Apps"
                aria-haspopup="menu"
                aria-expanded={quickAppsOpen}
              >
                <AppWindow size={17} />
                <span className="hidden xl:inline">Quick Apps</span>
                <ChevronDown size={13} className={`hidden xl:block transition-transform ${quickAppsOpen ? "rotate-180" : ""}`} />
              </button>
              {quickAppsOpen ? <div className="hidden sm:block">{renderQuickAppsMenu()}</div> : null}
            </div>

            <button
              onClick={handleNotificationClick}
              className={`relative inline-flex h-10 w-10 items-center justify-center rounded-xl p-2 transition-colors ${uiTheme.iconButton}`}
              aria-label={t("common.notifications")}
            >
              <Bell size={17} />
              {notificationCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[1.1rem] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                  {notificationBadge}
                </span>
              )}
            </button>

            <div className={`flex min-w-0 items-center justify-center gap-0.5 rounded-2xl border p-0.5 sm:gap-1 sm:p-1 ${switcherRailClass}`}>
              <button
                onClick={toggleTheme}
                className={`inline-flex h-9 w-9 items-center justify-center rounded-xl transition-colors sm:h-10 sm:w-10 ${uiTheme.iconButton}`}
                aria-label={t("common.toggleTheme")}
              >
                {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
              </button>
              <LanguageSwitcher mode="nav" isDarkTheme={theme === "dark"} />
            </div>

            <div className="relative z-[80] shrink-0" ref={desktopProfileRef}>
              <button
                onClick={handleProfileMenuToggle}
                className={`flex h-10 max-w-[9.75rem] items-center gap-1.5 rounded-xl border px-1.5 py-1.5 text-sm sm:max-w-none sm:gap-2 sm:rounded-lg sm:px-2 ${uiTheme.statusButton}`}
              >
                <img
                  src={currentUserAvatar}
                  alt={currentUserName}
                  className="h-7 w-7 rounded-lg object-cover sm:h-6 sm:w-6 sm:rounded-md"
                />
                <span className="hidden max-w-[140px] truncate text-xs font-semibold md:inline">
                  {currentUserName}
                </span>
                <ChevronDown size={14} className="hidden sm:block" />
              </button>

              {profileMenuOpen && (
                <div className="hidden sm:block">
                  {renderProfileMenu()}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default ITDashboardHeader;
