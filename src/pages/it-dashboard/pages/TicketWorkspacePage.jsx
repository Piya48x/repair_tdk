import React from "react";
import { Search, Filter, Plus, ChevronDown, X } from "lucide-react";
import { useScopedI18n } from "../../../i18n/useScopedI18n";
import DashboardSummaryGrid from "../components/DashboardSummaryGrid";
import TicketList from "../components/TicketList";

const TICKET_WORKSPACE_TRANSLATIONS = {
  th: {
    quickFilters: {
      all: "ทั้งหมด",
      urgent: "งานด่วน",
      mine: "งานของฉัน",
      today: "วันนี้",
      hardware: "ฮาร์ดแวร์",
      system: "ระบบ",
      cctv: "CCTV",
    },
    sortOptions: {
      latest: "เรียง: ล่าสุด",
      oldest: "เรียง: เก่าสุด",
      priority: "เรียง: ความสำคัญ",
      status: "เรียง: สถานะ",
      updated: "เรียง: อัปเดตล่าสุด",
    },
    searchPlaceholder: "ค้นหาเลข Ticket, ผู้แจ้ง, สถานที่...",
    clearSearch: "ล้างคำค้นหา",
    filters: "ตัวกรอง",
    clearFilters: "ล้างตัวกรอง",
    removeFilter: "ลบตัวกรอง {{label}}",
    status: "สถานะ", priority: "ความสำคัญ", department: "แผนก", assigned: "ผู้รับผิดชอบ", dates: "วันที่",
    filterValues: { NEW: "งานใหม่", IN_PROGRESS: "กำลังดำเนินการ", CLOSED: "ปิดงานแล้ว", urgent: "ด่วน", normal: "ปกติ", low: "ต่ำ" },
    createTicket: "สร้างงานใหม่",
    walkIn: "บันทึกงาน (Walk-in)",
    foundCount: "พบ {{count}} รายการ",
  },
  en: {
    quickFilters: {
      all: "All",
      urgent: "Urgent",
      mine: "My tickets",
      today: "Today",
      hardware: "Hardware",
      system: "System",
      cctv: "CCTV",
    },
    sortOptions: {
      latest: "Sort: Latest",
      oldest: "Sort: Oldest",
      priority: "Sort: Priority",
      status: "Sort: Status",
      updated: "Sort: Recently updated",
    },
    searchPlaceholder: "Search ticket number, requester, location...",
    clearSearch: "Clear search",
    filters: "Filters",
    clearFilters: "Clear filters",
    removeFilter: "Remove filter {{label}}",
    status: "Status", priority: "Priority", department: "Department", assigned: "Assignee", dates: "Dates",
    filterValues: { NEW: "New", IN_PROGRESS: "In progress", CLOSED: "Closed", urgent: "Urgent", normal: "Normal", low: "Low" },
    createTicket: "Create ticket",
    walkIn: "Log walk-in ticket",
    foundCount: "{{count}} items found",
  },
  ko: {
    quickFilters: {
      all: "전체",
      urgent: "긴급 작업",
      mine: "내 작업",
      today: "오늘",
      hardware: "하드웨어",
      system: "시스템",
      cctv: "CCTV",
    },
    sortOptions: {
      latest: "정렬: 최신순",
      oldest: "정렬: 오래된순",
      priority: "정렬: 우선순위",
      status: "정렬: 상태",
      updated: "정렬: 최근 업데이트",
    },
    searchPlaceholder: "티켓 번호, 요청자, 위치 검색...",
    clearSearch: "검색 지우기",
    filters: "필터",
    clearFilters: "필터 지우기",
    removeFilter: "{{label}} 필터 삭제",
    status: "상태", priority: "우선순위", department: "부서", assigned: "담당자", dates: "날짜",
    filterValues: { NEW: "신규", IN_PROGRESS: "진행 중", CLOSED: "종료", urgent: "긴급", normal: "보통", low: "낮음" },
    createTicket: "새 작업 생성",
    walkIn: "워크인 작업 등록",
    foundCount: "{{count}}개 항목",
  },
};

const LOCALE_BY_LANGUAGE = {
  th: "th-TH",
  en: "en-US",
  ko: "ko-KR",
};

const TicketWorkspacePage = ({
  theme,
  uiTheme,
  statCards,
  activeTab,
  searchQuery,
  onSearchQueryChange,
  activeFilterCount,
  ticketFilters = {},
  onTicketFilterChange,
  onClearAdvancedFilters,
  onOpenDateFilter,
  sortBy,
  onSortByChange,
  onCreateTicket,
  onOpenWalkInTicket,
  quickFilter,
  onQuickFilterChange,
  sortedTickets,
  tickets,
  loading,
  isMobile,
  dateRange,
  setDateRange,
  viewMode,
  setViewMode,
  historyTickets,
  currentUser,
  handleAcceptJob,
  handleOpenCaseChat,
  handleUpdateRepairStatus,
  handleCloseJob,
  handleDeleteTicket,
  handleDeleteTickets,
  handleViewDetails,
  handleOpenNavigation,
}) => {
  const { language, tt } = useScopedI18n(TICKET_WORKSPACE_TRANSLATIONS);

  const quickFilters = [
    { id: "ALL", label: tt("quickFilters.all") },
    { id: "URGENT", label: tt("quickFilters.urgent") },
    { id: "MINE", label: tt("quickFilters.mine") },
    { id: "TODAY", label: tt("quickFilters.today") },
    { id: "HARDWARE", label: tt("quickFilters.hardware") },
    { id: "SYSTEM", label: tt("quickFilters.system") },
    { id: "CCTV", label: tt("quickFilters.cctv") },
  ];
  const summaryItems = (statCards || []).map((stat) => ({
    key: stat.key,
    title: stat.title,
    value: stat.value,
    valueClass: stat.valueClass,
    hint: stat.hint,
    onClick: stat.onClick,
  }));

  const sortOptions = [
    { id: "latest", label: tt("sortOptions.latest") },
    { id: "oldest", label: tt("sortOptions.oldest") },
    { id: "priority", label: tt("sortOptions.priority") },
    { id: "status", label: tt("sortOptions.status") },
    { id: "updated", label: tt("sortOptions.updated") },
  ];

  const locale = LOCALE_BY_LANGUAGE[language] || LOCALE_BY_LANGUAGE.en;
  const activeChips = ["status", "priority", "department", "assigned"]
    .filter((key) => ticketFilters[key] && ticketFilters[key] !== "ALL")
    .map((key) => ({
      key,
      label: `${tt(key)}: ${["status", "priority"].includes(key) ? tt(`filterValues.${ticketFilters[key]}`, {}, ticketFilters[key]) : ticketFilters[key]}`,
      onRemove: () => onTicketFilterChange?.(key, "ALL"),
    }));
  if (dateRange.start || dateRange.end) {
    const displayDate = (value) => value ? new Date(`${value}T00:00:00`).toLocaleDateString(locale, { day: "numeric", month: "short", year: "2-digit" }) : "…";
    activeChips.push({ key: "dates", label: `${tt("dates")}: ${displayDate(dateRange.start)} – ${displayDate(dateRange.end)}`, onRemove: () => setDateRange({ start: "", end: "" }) });
  }
  const filterSummary = activeChips.length ? (
    <div className={`flex flex-wrap items-center gap-2 border-t pt-3 ${theme === "dark" ? "border-slate-700" : "border-slate-100"}`}>
      {activeChips.map((chip) => <button key={chip.key} type="button" onClick={chip.onRemove} aria-label={tt("removeFilter", { label: chip.label })} className={`inline-flex max-w-full items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${theme === "dark" ? "border-blue-500/30 bg-blue-500/10 text-blue-200 hover:bg-blue-500/20" : "border-blue-100 bg-blue-50 text-blue-800 hover:bg-blue-100"}`}><span className="break-words">{chip.label}</span><X size={13} className="shrink-0" /></button>)}
      <button type="button" onClick={onClearAdvancedFilters} className={`rounded-lg px-2 py-2 text-xs font-semibold ${theme === "dark" ? "text-slate-300 hover:bg-slate-800" : "text-slate-500 hover:bg-slate-100"}`}>{tt("clearFilters")}</button>
    </div>
  ) : null;

  if (isMobile) {
    return (
      <>
        <DashboardSummaryGrid items={summaryItems} theme={theme} uiTheme={uiTheme} />

        <section className={`mb-4 rounded-2xl border p-4 ${uiTheme.surfaceCard}`}>
          <div className="space-y-3">
            <div className="relative">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder={tt("searchPlaceholder")}
                value={searchQuery}
                onChange={(event) => onSearchQueryChange(event.target.value)}
                className={`w-full rounded-lg border py-2.5 pl-9 pr-9 text-sm ${uiTheme.searchInputMobile}`}
              />
              {searchQuery && (
                <button
                  onClick={() => onSearchQueryChange("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-red-600"
                  aria-label={tt("clearSearch")}
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="relative">
                <select
                  value={sortBy}
                  onChange={(event) => onSortByChange(event.target.value)}
                  className={`w-full appearance-none rounded-lg border py-2.5 pl-3 pr-8 text-sm ${uiTheme.searchInputMobile}`}
                >
                  {sortOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <ChevronDown size={14} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
              </div>

              <button
                onClick={onOpenDateFilter}
                aria-haspopup="dialog"
                className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold ${
                  activeFilterCount > 0 ? uiTheme.quickRangeBtnActive : uiTheme.dateFilterButtonIdle
                }`}
              >
                <Filter size={14} />
                {tt("filters")} {activeFilterCount > 0 ? `(${activeFilterCount})` : ""}
                <ChevronDown size={14} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={onCreateTicket}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#2b59b0] px-3 py-2.5 text-sm font-semibold text-white hover:bg-[#244a95]"
              >
                <Plus size={14} />
                {tt("createTicket")}
              </button>

              <button
                onClick={onOpenWalkInTicket}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#2b59b0]/20 bg-[#2b59b0]/10 px-3 py-2.5 text-sm font-semibold text-[#2b59b0] transition hover:bg-[#2b59b0]/15"
              >
                <Plus size={14} />
                {tt("walkIn")}
              </button>
            </div>

            <div className="-mx-1 overflow-x-auto px-1 pb-1">
              <div className="flex w-max min-w-full items-center gap-2">
                {quickFilters.map((chip) => (
                  <button
                    key={chip.id}
                    onClick={() => onQuickFilterChange(chip.id)}
                    aria-pressed={quickFilter === chip.id}
                    className={`min-h-9 shrink-0 whitespace-nowrap rounded-xl border border-transparent px-3 py-2 text-xs font-semibold ${
                      quickFilter === chip.id ? uiTheme.quickRangeBtnActive : uiTheme.quickRangeBtn
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>
            {filterSummary}
            <p className={`text-xs ${theme === "dark" ? "text-slate-400" : "text-slate-500"}`}>{tt("foundCount", { count: sortedTickets.length.toLocaleString(locale) })}</p>
          </div>
        </section>

        <section>
          <TicketList
            loading={loading}
            tickets={tickets}
            filteredTickets={sortedTickets}
            theme={theme}
            isMobile={isMobile}
            activeTab={activeTab}
            searchQuery={searchQuery}
            setSearchQuery={onSearchQueryChange}
            dateRange={dateRange}
            setDateRange={setDateRange}
            viewMode={viewMode}
            setViewMode={setViewMode}
            historyTickets={historyTickets}
            currentUser={currentUser}
            handleAcceptJob={handleAcceptJob}
            handleOpenCaseChat={handleOpenCaseChat}
            handleUpdateRepairStatus={handleUpdateRepairStatus}
            handleCloseJob={handleCloseJob}
            handleDeleteTicket={handleDeleteTicket}
            handleDeleteTickets={handleDeleteTickets}
            handleViewDetails={handleViewDetails}
            handleOpenNavigation={handleOpenNavigation}
          />
        </section>
      </>
    );
  }

  return (
    <>
      <DashboardSummaryGrid items={summaryItems} theme={theme} uiTheme={uiTheme} />

      <section className="mb-4">
        <div className={`rounded-2xl border p-4 sm:p-5 ${uiTheme.surfaceCard}`}>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_130px_180px_auto]">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder={tt("searchPlaceholder")}
                value={searchQuery}
                onChange={(event) => onSearchQueryChange(event.target.value)}
                className={`w-full rounded-lg border py-2.5 pl-9 pr-9 text-sm ${uiTheme.searchInputMobile}`}
              />
              {searchQuery && (
                <button
                  onClick={() => onSearchQueryChange("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-red-600"
                  aria-label={tt("clearSearch")}
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <button
              onClick={onOpenDateFilter}
              aria-haspopup="dialog"
              className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold ${
                activeFilterCount > 0 ? uiTheme.quickRangeBtnActive : uiTheme.dateFilterButtonIdle
              }`}
            >
              <Filter size={14} />
              {tt("filters")} {activeFilterCount > 0 ? `(${activeFilterCount})` : ""}
              <ChevronDown size={14} />
            </button>

            <div className="relative">
              <select
                value={sortBy}
                onChange={(event) => onSortByChange(event.target.value)}
                className={`w-full appearance-none rounded-lg border py-2.5 pl-3 pr-8 text-sm font-semibold ${uiTheme.searchInputMobile}`}
              >
                {sortOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:min-w-[340px]">
              <button
                onClick={onCreateTicket}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#2b59b0] px-3 py-2.5 text-sm font-semibold text-white hover:bg-[#244a95]"
              >
                <Plus size={14} />
                {tt("createTicket")}
              </button>

              <button
                onClick={onOpenWalkInTicket}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#2b59b0]/20 bg-[#2b59b0]/10 px-3 py-2.5 text-sm font-semibold text-[#2b59b0] transition hover:bg-[#2b59b0]/15"
              >
                <Plus size={14} />
                {tt("walkIn")}
              </button>
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-3">
            <div className="-mx-1 overflow-x-auto px-1 pb-1">
              <div className="flex w-max min-w-full items-center gap-2">
                {quickFilters.map((chip) => (
                  <button
                    key={chip.id}
                    onClick={() => onQuickFilterChange(chip.id)}
                    aria-pressed={quickFilter === chip.id}
                    className={`min-h-9 shrink-0 whitespace-nowrap rounded-xl border border-transparent px-3 py-2 text-xs font-semibold ${
                      quickFilter === chip.id ? uiTheme.quickRangeBtnActive : uiTheme.quickRangeBtn
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>

            {filterSummary}
            <div className={`flex items-center justify-between gap-2 border-t pt-3 ${theme === "dark" ? "border-slate-700" : "border-slate-100"}`}>
              <span className={`text-xs sm:text-sm ${theme === "dark" ? "text-slate-300" : "text-slate-600"}`}>
                {tt("foundCount", { count: sortedTickets.length.toLocaleString(locale) })}
              </span>
            </div>
          </div>
        </div>
      </section>

      <section>
        <TicketList
          loading={loading}
          tickets={tickets}
          filteredTickets={sortedTickets}
          theme={theme}
          isMobile={isMobile}
          activeTab={activeTab}
          searchQuery={searchQuery}
          setSearchQuery={onSearchQueryChange}
          dateRange={dateRange}
          setDateRange={setDateRange}
          viewMode={viewMode}
          setViewMode={setViewMode}
          historyTickets={historyTickets}
          currentUser={currentUser}
          handleAcceptJob={handleAcceptJob}
          handleOpenCaseChat={handleOpenCaseChat}
          handleUpdateRepairStatus={handleUpdateRepairStatus}
          handleCloseJob={handleCloseJob}
          handleDeleteTicket={handleDeleteTicket}
          handleDeleteTickets={handleDeleteTickets}
          handleViewDetails={handleViewDetails}
          handleOpenNavigation={handleOpenNavigation}
        />
      </section>
    </>
  );
};

export default TicketWorkspacePage;
