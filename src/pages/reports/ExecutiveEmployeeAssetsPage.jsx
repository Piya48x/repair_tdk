import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Archive,
  Briefcase,
  Building2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FileSpreadsheet,
  FileText,
  HardDrive,
  Laptop,
  MapPin,
  Monitor,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import ReportPageHero from "../../components/reports/ReportPageHero";
import ReportsTopbar from "../../components/reports/ReportsTopbar";
import { useScopedI18n } from "../../i18n/useScopedI18n";
import {
  detectCoreAssetCategory,
  fetchEmployeeAssetDirectory,
} from "../it-dashboard/services/employeeAssetDirectoryService";
import {
  downloadEmployeeAssetsExcel,
  downloadEmployeeAssetsPdf,
  getEmployeeLocationText,
} from "./employeeAssetsExport";

const PAGE_SIZE = 25;

const COPY = {
  th: {
    eyebrow: "Employee Asset Directory",
    badge: "Read-Only",
    title: "ภาพรวมพนักงานและอุปกรณ์ IT",
    subtitle: "ดูว่าพนักงานแต่ละคนกำลังใช้อุปกรณ์อะไรอยู่ พร้อมภาพรวมอุปกรณ์ส่วนกลาง Stock และรายการรอจับคู่",
    backLabel: "Management Reports",
    refresh: "รีเฟรช",
    exportExcel: "Excel",
    exportPdf: "PDF",
    exporting: "กำลังสร้าง...",
    exportSuccess: "ส่งออกรายงานเรียบร้อย",
    exportError: "ส่งออกรายงานไม่สำเร็จ",
    noExportData: "ไม่มีข้อมูลสำหรับส่งออก",
    tabs: {
      employees: "พนักงานและอุปกรณ์",
      pools: "ส่วนกลาง / Stock / รอจับคู่",
    },
    kpi: {
      activeEmployees: "พนักงาน Active",
      coverage: "มีอุปกรณ์ {{pct}}%",
      withAssets: "มีอุปกรณ์",
      withoutAssets: "ยังไม่มี",
      assignedAssets: "อุปกรณ์ผูกพนักงาน",
      pc: "PC",
      notebook: "NB",
      monitor: "Monitor",
      other: "อื่นๆ",
      poolTitle: "ส่วนกลาง / สถานที่ / Stock",
      shared: "ใช้ร่วมกัน",
      location: "สถานที่",
      stock: "Stock",
      unmatched: "รอจับคู่พนักงาน",
      unmatchedHint: "มีชื่อ/รหัสผู้ใช้ แต่ยังไม่ตรงทะเบียน HR",
      viewList: "ดูรายการ",
    },
    ownership: {
      all: "ทั้งหมด",
      with: "มีอุปกรณ์",
      without: "ยังไม่มีอุปกรณ์",
    },
    filters: {
      search: "ค้นหาชื่อ, รหัสพนักงาน, แผนก, สถานที่ หรือ Asset Code / Serial...",
      poolSearch: "ค้นหา Asset Code, ชื่ออุปกรณ์, Serial, สถานที่ หรือผู้ถือครอง...",
      allDepartments: "ทุกแผนก",
      allLocations: "ทุกสถานที่",
      allPositions: "ทุกตำแหน่ง",
      allStatuses: "ทุกสถานะพนักงาน",
      statusActive: "เฉพาะ Active",
      statusInactive: "เฉพาะ Inactive",
      allGroups: "ทุกกลุ่ม",
      allCategories: "ทุกหมวดหมู่",
      reset: "ล้างตัวกรอง",
      records: "คน",
      items: "รายการ",
    },
    table: {
      employee: "พนักงาน",
      departmentPosition: "แผนก / ตำแหน่ง",
      location: "สถานที่",
      equipment: "อุปกรณ์ที่ใช้อยู่",
      view: "รายละเอียด",
      noData: "ไม่พบพนักงานตามเงื่อนไขที่เลือก",
      noPoolData: "ไม่พบอุปกรณ์ตามเงื่อนไขที่เลือก",
      assetCode: "Asset Code",
      assetDetail: "อุปกรณ์ / รุ่น",
      group: "กลุ่ม",
      status: "สถานะ",
      ownerHint: "ผู้ถือครองเดิม / หมายเหตุ",
    },
    poolGroups: {
      shared: "ใช้ร่วมกัน",
      location: "ประจำสถานที่",
      stock: "Stock",
      unmatched: "รอจับคู่พนักงาน",
      unassigned: "ยังไม่จัดประเภท",
    },
    assetStatus: {
      in_use: "กำลังใช้งาน",
      assigned: "มอบหมายแล้ว",
      available: "พร้อมใช้งาน",
      spare: "สำรอง",
      repair: "ส่งซ่อม",
      broken: "ชำรุด",
      lost: "สูญหาย",
      retired: "จำหน่าย",
    },
    matchMethods: {
      employee_code: "รหัสพนักงาน",
      asset_note: "หมายเหตุ Asset",
      unique_name: "ชื่อพนักงาน",
      verified_override: "ยืนยันแล้ว",
      verified_shared: "ใช้ร่วมกัน",
    },
    modal: {
      title: "ข้อมูลพนักงานและอุปกรณ์ IT",
      readOnlyTag: "ดูอย่างเดียว (Read-Only)",
      department: "แผนก",
      position: "ตำแหน่ง",
      location: "สถานที่",
      employmentType: "ประเภทการจ้าง",
      assetCount: "อุปกรณ์ที่ถือครอง {{count}} รายการ",
      serial: "Serial Number",
      brandModel: "ยี่ห้อ / รุ่น",
      noAssets: "พนักงานคนนี้ยังไม่มีอุปกรณ์ IT ที่เชื่อมอยู่ในระบบ",
      close: "ปิดหน้าต่าง",
    },
    pagination: "แสดง {{from}}–{{to}} จาก {{count}} รายการ",
    loading: "กำลังโหลดข้อมูลพนักงานและอุปกรณ์ IT...",
    loadError: "โหลดรายงานไม่สำเร็จ",
  },
  en: {
    eyebrow: "Employee Asset Directory",
    badge: "Read-Only",
    title: "Employee & IT Asset Overview",
    subtitle: "See who is using each IT asset alongside shared, location-based, stock, and unmatched items.",
    backLabel: "Management Reports",
    refresh: "Refresh",
    exportExcel: "Excel",
    exportPdf: "PDF",
    exporting: "Exporting...",
    exportSuccess: "Report exported",
    exportError: "Unable to export report",
    noExportData: "No data available to export",
    tabs: {
      employees: "Employees & Assets",
      pools: "Shared / Stock / Unmatched",
    },
    kpi: {
      activeEmployees: "Active employees",
      coverage: "{{pct}}% equipped",
      withAssets: "Equipped",
      withoutAssets: "None",
      assignedAssets: "Assigned assets",
      pc: "PC",
      notebook: "NB",
      monitor: "Monitor",
      other: "Other",
      poolTitle: "Shared / Location / Stock",
      shared: "Shared",
      location: "Location",
      stock: "Stock",
      unmatched: "Unmatched assets",
      unmatchedHint: "Has owner info not matched to HR",
      viewList: "View list",
    },
    ownership: {
      all: "All",
      with: "With equipment",
      without: "Without equipment",
    },
    filters: {
      search: "Search name, employee code, department, location, Asset Code or Serial...",
      poolSearch: "Search asset code, name, serial, location, or owner hint...",
      allDepartments: "All departments",
      allLocations: "All locations",
      allPositions: "All positions",
      allStatuses: "All statuses",
      statusActive: "Active only",
      statusInactive: "Inactive only",
      allGroups: "All groups",
      allCategories: "All categories",
      reset: "Reset",
      records: "people",
      items: "items",
    },
    table: {
      employee: "Employee",
      departmentPosition: "Department / Position",
      location: "Location",
      equipment: "Current equipment",
      view: "Details",
      noData: "No employees match the filters",
      noPoolData: "No assets match the filters",
      assetCode: "Asset Code",
      assetDetail: "Asset / Model",
      group: "Group",
      status: "Status",
      ownerHint: "Owner hint / Notes",
    },
    poolGroups: {
      shared: "Shared",
      location: "Location",
      stock: "Stock",
      unmatched: "Unmatched",
      unassigned: "Unclassified",
    },
    assetStatus: {
      in_use: "In use",
      assigned: "Assigned",
      available: "Available",
      spare: "Spare",
      repair: "Repair",
      broken: "Broken",
      lost: "Lost",
      retired: "Retired",
    },
    matchMethods: {
      employee_code: "Employee code",
      asset_note: "Asset notes",
      unique_name: "Employee name",
      verified_override: "Verified",
      verified_shared: "Shared",
    },
    modal: {
      title: "Employee & IT Equipment",
      readOnlyTag: "Read-Only",
      department: "Department",
      position: "Position",
      location: "Location",
      employmentType: "Employment type",
      assetCount: "{{count}} assigned item(s)",
      serial: "Serial Number",
      brandModel: "Brand / Model",
      noAssets: "This employee has no linked IT equipment.",
      close: "Close",
    },
    pagination: "Showing {{from}}–{{to}} of {{count}}",
    loading: "Loading employees and IT equipment...",
    loadError: "Unable to load report",
  },
  ko: {
    eyebrow: "Employee Asset Directory",
    badge: "Read-Only",
    title: "직원 및 IT 자산 현황",
    subtitle: "직원별 IT 장비 사용 현황과 공용, 위치 고정, 재고 및 미매칭 자산을 확인합니다.",
    backLabel: "Management Reports",
    refresh: "새로고침",
    exportExcel: "Excel",
    exportPdf: "PDF",
    exporting: "생성 중...",
    exportSuccess: "보고서를 내보냈습니다",
    exportError: "보고서를 내보낼 수 없습니다",
    noExportData: "내보낼 데이터가 없습니다",
    tabs: {
      employees: "직원 및 장비",
      pools: "공용 / 재고 / 미매칭",
    },
    kpi: {
      activeEmployees: "재직 직원",
      coverage: "보유 {{pct}}%",
      withAssets: "보유",
      withoutAssets: "미보유",
      assignedAssets: "할당 장비",
      pc: "PC",
      notebook: "NB",
      monitor: "Monitor",
      other: "기타",
      poolTitle: "공용 / 위치 / 재고",
      shared: "공용",
      location: "위치",
      stock: "재고",
      unmatched: "미매칭 자산",
      unmatchedHint: "사용자 정보는 있으나 직원과 미매칭",
      viewList: "목록 보기",
    },
    ownership: {
      all: "전체",
      with: "장비 보유",
      without: "장비 없음",
    },
    filters: {
      search: "이름, 사번, 부서, 위치, 자산 코드 또는 시리얼 검색...",
      poolSearch: "자산 코드, 장비명, 시리얼, 위치 또는 메모 검색...",
      allDepartments: "모든 부서",
      allLocations: "모든 위치",
      allPositions: "모든 직책",
      allStatuses: "모든 상태",
      statusActive: "재직만",
      statusInactive: "비활성만",
      allGroups: "모든 그룹",
      allCategories: "모든 분류",
      reset: "초기화",
      records: "명",
      items: "건",
    },
    table: {
      employee: "직원",
      departmentPosition: "부서 / 직책",
      location: "위치",
      equipment: "보유 장비",
      view: "상세",
      noData: "조건에 맞는 직원이 없습니다",
      noPoolData: "조건에 맞는 자산이 없습니다",
      assetCode: "자산 코드",
      assetDetail: "장비 / 모델",
      group: "구분",
      status: "상태",
      ownerHint: "기존 사용자 / 메모",
    },
    poolGroups: {
      shared: "공용",
      location: "위치 고정",
      stock: "재고",
      unmatched: "미매칭",
      unassigned: "미분류",
    },
    assetStatus: {
      in_use: "사용 중",
      assigned: "할당됨",
      available: "사용 가능",
      spare: "예비",
      repair: "수리 중",
      broken: "고장",
      lost: "분실",
      retired: "폐기",
    },
    matchMethods: {
      employee_code: "사번",
      asset_note: "자산 메모",
      unique_name: "이름",
      verified_override: "검증 완료",
      verified_shared: "공용",
    },
    modal: {
      title: "직원 및 IT 장비 상세",
      readOnlyTag: "읽기 전용",
      department: "부서",
      position: "직책",
      location: "위치",
      employmentType: "고용 형태",
      assetCount: "보유 장비 {{count}}건",
      serial: "Serial Number",
      brandModel: "브랜드 / 모델",
      noAssets: "연결된 IT 장비가 없습니다.",
      close: "닫기",
    },
    pagination: "{{count}}건 중 {{from}}–{{to}}",
    loading: "직원 및 IT 자산 정보를 불러오는 중...",
    loadError: "보고서를 불러올 수 없습니다",
  },
};

const clean = (value) => String(value ?? "").trim();
const normalized = (value) => clean(value).toLowerCase();

function EmployeeAvatar({ employee, size = "h-10 w-10", rounded = "rounded-xl" }) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [employee?.photo_url]);

  return (
    <span className={`relative flex ${size} shrink-0 items-center justify-center overflow-hidden ${rounded} border border-blue-100 bg-blue-50 text-blue-600`}>
      <UserRound size={18} />
      {employee?.photo_url && !imgError ? (
        <img
          src={employee.photo_url}
          alt={employee.full_name || employee.employee_code}
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setImgError(true)}
        />
      ) : null}
    </span>
  );
}

function AssetIcon({ category, size = 14 }) {
  const core = detectCoreAssetCategory({ asset_category: category });
  if (core === "notebook") return <Laptop size={size} />;
  if (core === "monitor") return <Monitor size={size} />;
  if (core === "pc") return <Cpu size={size} />;
  return <HardDrive size={size} />;
}

function assetChipTone(category) {
  const core = detectCoreAssetCategory({ asset_category: category });
  if (core === "notebook") return "border-indigo-200 bg-indigo-50/70 text-indigo-700";
  if (core === "monitor") return "border-teal-200 bg-teal-50/70 text-teal-700";
  if (core === "pc") return "border-sky-200 bg-sky-50/70 text-sky-700";
  return "border-slate-200 bg-slate-50 text-slate-700";
}

function AssetPoolBadge({ group, label }) {
  const styles = {
    shared: "border-violet-200 bg-violet-50 text-violet-700",
    location: "border-cyan-200 bg-cyan-50 text-cyan-700",
    stock: "border-emerald-200 bg-emerald-50 text-emerald-700",
    unmatched: "border-amber-200 bg-amber-50 text-amber-800",
    unassigned: "border-slate-200 bg-slate-100 text-slate-600",
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${styles[group] || styles.unassigned}`}>
      {label}
    </span>
  );
}

export default function ExecutiveEmployeeAssetsPage() {
  const { language, tt } = useScopedI18n(COPY);
  const [directoryData, setDirectoryData] = useState({
    employees: [],
    unmatchedAssets: [],
    sharedAssets: [],
    locationAssets: [],
    stockAssets: [],
    unassignedAssets: [],
  });
  const [loading, setLoading] = useState(true);
  const [exportingType, setExportingType] = useState("");
  const [error, setError] = useState("");

  const [activeTab, setActiveTab] = useState("employees");
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("all");
  const [locationFilter, setLocationFilter] = useState("all");
  const [positionFilter, setPositionFilter] = useState("all");
  const [employmentStatus, setEmploymentStatus] = useState("Active");
  const [ownership, setOwnership] = useState("all");
  const [page, setPage] = useState(1);
  const workspaceRef = useRef(null);

  const [poolSearch, setPoolSearch] = useState("");
  const [poolGroup, setPoolGroup] = useState("all");
  const [poolLocation, setPoolLocation] = useState("all");
  const [poolCategory, setPoolCategory] = useState("all");
  const [poolPage, setPoolPage] = useState(1);

  const [selectedEmployee, setSelectedEmployee] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await fetchEmployeeAssetDirectory();
      setDirectoryData({
        employees: result.employees || [],
        unmatchedAssets: result.unmatchedAssets || [],
        sharedAssets: result.sharedAssets || [],
        locationAssets: result.locationAssets || [],
        stockAssets: result.stockAssets || [],
        unassignedAssets: result.unassignedAssets || [],
      });
    } catch (loadError) {
      console.error("Load executive employee assets report error:", loadError);
      setError(loadError?.message || tt("loadError"));
    } finally {
      setLoading(false);
    }
  }, [tt]);

  useEffect(() => { void loadData(); }, [loadData]);

  useEffect(() => {
    if (!selectedEmployee) return undefined;
    const close = (event) => { if (event.key === "Escape") setSelectedEmployee(null); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [selectedEmployee]);

  const allEmployees = directoryData.employees;
  const activeEmployees = useMemo(
    () => allEmployees.filter((employee) => normalized(employee.employment_status) === "active"),
    [allEmployees],
  );

  const poolAssets = useMemo(() => [
    ...directoryData.sharedAssets,
    ...directoryData.locationAssets,
    ...directoryData.stockAssets,
    ...directoryData.unmatchedAssets,
    ...directoryData.unassignedAssets,
  ], [directoryData]);

  const summary = useMemo(() => {
    const withAssets = activeEmployees.filter((employee) => employee.assets?.length > 0).length;
    const uniqueAssigned = new Map();
    activeEmployees.forEach((employee) => {
      (employee.assets || []).forEach((asset) => {
        if (!uniqueAssigned.has(asset.id)) uniqueAssigned.set(asset.id, asset);
      });
    });
    let assignedPc = 0;
    let assignedNotebook = 0;
    let assignedMonitor = 0;
    let assignedOther = 0;
    uniqueAssigned.forEach((asset) => {
      const core = detectCoreAssetCategory(asset);
      if (core === "pc") assignedPc += 1;
      else if (core === "notebook") assignedNotebook += 1;
      else if (core === "monitor") assignedMonitor += 1;
      else assignedOther += 1;
    });
    const active = activeEmployees.length;
    const coveragePct = active > 0 ? Math.round((withAssets / active) * 100) : 0;
    return {
      active,
      withAssets,
      withoutAssets: active - withAssets,
      coveragePct,
      assignedAssets: uniqueAssigned.size,
      assignedPc,
      assignedNotebook,
      assignedMonitor,
      assignedOther,
      shared: directoryData.sharedAssets.length,
      location: directoryData.locationAssets.length,
      stock: directoryData.stockAssets.length,
      unmatched: directoryData.unmatchedAssets.length,
      poolTotal: directoryData.sharedAssets.length + directoryData.locationAssets.length + directoryData.stockAssets.length,
    };
  }, [activeEmployees, directoryData]);

  const filterOptions = useMemo(() => {
    const deptSet = new Set();
    const locSet = new Set();
    const posSet = new Set();
    allEmployees.forEach((emp) => {
      if (clean(emp.department)) deptSet.add(clean(emp.department));
      if (clean(emp.position)) posSet.add(clean(emp.position));
      if (clean(emp.work_location)) locSet.add(clean(emp.work_location));
      (emp.assets || []).forEach((asset) => {
        if (clean(asset.location)) locSet.add(clean(asset.location));
      });
    });
    const sortAlpha = (a, b) => a.localeCompare(b, "th");
    return {
      departments: [...deptSet].sort(sortAlpha),
      locations: [...locSet].sort(sortAlpha),
      positions: [...posSet].sort(sortAlpha),
    };
  }, [allEmployees]);

  const filteredEmployees = useMemo(() => {
    const query = normalized(search);
    return allEmployees.filter((employee) => {
      if (employmentStatus !== "all" && normalized(employee.employment_status) !== normalized(employmentStatus)) {
        return false;
      }
      if (department !== "all" && clean(employee.department) !== department) return false;
      if (positionFilter !== "all" && clean(employee.position) !== positionFilter) return false;
      if (locationFilter !== "all") {
        const workLoc = clean(employee.work_location);
        const assetLocs = (employee.assets || []).map((asset) => clean(asset.location));
        if (workLoc !== locationFilter && !assetLocs.includes(locationFilter)) return false;
      }
      const assetCount = employee.assets?.length || 0;
      if (ownership === "with" && assetCount === 0) return false;
      if (ownership === "without" && assetCount > 0) return false;
      if (!query) return true;
      return [
        employee.employee_code,
        employee.full_name,
        employee.english_name,
        employee.department,
        employee.position,
        employee.work_location,
        ...(employee.assets || []).flatMap((asset) => [
          asset.asset_tag,
          asset.asset_name,
          asset.asset_category,
          asset.serial_number,
          asset.brand,
          asset.model,
          asset.location,
        ]),
      ].some((value) => normalized(value).includes(query));
    });
  }, [allEmployees, department, employmentStatus, locationFilter, ownership, positionFilter, search]);

  useEffect(() => { setPage(1); }, [department, employmentStatus, locationFilter, ownership, positionFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredEmployees.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleEmployees = filteredEmployees.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const poolFilterOptions = useMemo(() => {
    const locs = [...new Set(poolAssets.map((a) => clean(a.location)).filter(Boolean))].sort((a, b) => a.localeCompare(b, "th"));
    const cats = [...new Set(poolAssets.map((a) => clean(a.asset_category)).filter(Boolean))].sort((a, b) => a.localeCompare(b, "th"));
    return { locations: locs, categories: cats };
  }, [poolAssets]);

  const filteredPoolAssets = useMemo(() => {
    const query = normalized(poolSearch);
    return poolAssets.filter((asset) => {
      if (poolGroup !== "all" && asset.pool_group !== poolGroup) return false;
      if (poolLocation !== "all" && clean(asset.location) !== poolLocation) return false;
      if (poolCategory !== "all" && clean(asset.asset_category) !== poolCategory) return false;
      if (!query) return true;
      return [
        asset.asset_tag,
        asset.asset_name,
        asset.asset_category,
        asset.brand,
        asset.model,
        asset.serial_number,
        asset.location,
        asset.owner_name,
        asset.owner_employee_code,
        asset.notes,
      ].some((value) => normalized(value).includes(query));
    });
  }, [poolAssets, poolCategory, poolGroup, poolLocation, poolSearch]);

  useEffect(() => { setPoolPage(1); }, [poolCategory, poolGroup, poolLocation, poolSearch]);

  const poolTotalPages = Math.max(1, Math.ceil(filteredPoolAssets.length / PAGE_SIZE));
  const safePoolPage = Math.min(poolPage, poolTotalPages);
  const visiblePoolAssets = filteredPoolAssets.slice((safePoolPage - 1) * PAGE_SIZE, safePoolPage * PAGE_SIZE);

  const hasEmployeeFilters = Boolean(search) || department !== "all" || locationFilter !== "all" || positionFilter !== "all" || employmentStatus !== "Active" || ownership !== "all";
  const hasPoolFilters = Boolean(poolSearch) || poolGroup !== "all" || poolLocation !== "all" || poolCategory !== "all";

  const resetEmployeeFilters = () => {
    setSearch("");
    setDepartment("all");
    setLocationFilter("all");
    setPositionFilter("all");
    setEmploymentStatus("Active");
    setOwnership("all");
  };

  const resetPoolFilters = () => {
    setPoolSearch("");
    setPoolGroup("all");
    setPoolLocation("all");
    setPoolCategory("all");
  };

  const openPoolView = (group = "all") => {
    setPoolGroup(group);
    setActiveTab("pools");
    window.requestAnimationFrame(() => workspaceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const quickFilterOwnership = (nextOwnership) => {
    setActiveTab("employees");
    setEmploymentStatus("Active");
    setOwnership((prev) => (prev === nextOwnership ? "all" : nextOwnership));
    window.requestAnimationFrame(() => workspaceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const handleExport = async (type) => {
    if (!filteredEmployees.length && !filteredPoolAssets.length) {
      toast.error(tt("noExportData"));
      return;
    }
    setExportingType(type);
    try {
      const ownershipLabel = ownership === "with"
        ? tt("ownership.with")
        : ownership === "without"
          ? tt("ownership.without")
          : tt("ownership.all");
      const payload = {
        employees: filteredEmployees,
        poolAssets: filteredPoolAssets,
        summary,
        filters: {
          search,
          department,
          location: locationFilter,
          position: positionFilter,
          employmentStatus,
          ownershipLabel,
        },
        language,
      };
      if (type === "excel") {
        await downloadEmployeeAssetsExcel(payload);
      } else {
        await downloadEmployeeAssetsPdf(payload);
      }
      toast.success(tt("exportSuccess"));
    } catch (exportErr) {
      console.error(`Export ${type} failed:`, exportErr);
      toast.error(tt("exportError"));
    } finally {
      setExportingType("");
    }
  };

  const getStatusLabel = (status) => {
    const key = normalized(status).replace(/[\s-]+/g, "_");
    return tt(`assetStatus.${key}`) !== `assetStatus.${key}` ? tt(`assetStatus.${key}`) : (status || "-");
  };

  const empFrom = filteredEmployees.length ? (safePage - 1) * PAGE_SIZE + 1 : 0;
  const empTo = Math.min(safePage * PAGE_SIZE, filteredEmployees.length);
  const poolFrom = filteredPoolAssets.length ? (safePoolPage - 1) * PAGE_SIZE + 1 : 0;
  const poolTo = Math.min(safePoolPage * PAGE_SIZE, filteredPoolAssets.length);

  return (
    <>
      <ReportsTopbar backTo="/reports" backLabel={tt("backLabel")} />
      <main className="space-y-4">
        <ReportPageHero
          compact
          eyebrow={tt("eyebrow")}
          title={tt("title")}
          description={tt("subtitle")}
          status={tt("badge")}
          action={(
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <button
                type="button"
                onClick={() => void handleExport("excel")}
                disabled={loading || Boolean(exportingType)}
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/90 px-3 text-xs font-bold text-emerald-700 transition hover:border-emerald-300 hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 disabled:opacity-50 sm:flex-none"
              >
                <FileSpreadsheet size={15} />
                <span>{exportingType === "excel" ? tt("exporting") : tt("exportExcel")}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleExport("pdf")}
                disabled={loading || Boolean(exportingType)}
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/90 px-3 text-xs font-bold text-rose-700 transition hover:border-rose-300 hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 disabled:opacity-50 sm:flex-none"
              >
                <FileText size={15} />
                <span>{exportingType === "pdf" ? tt("exporting") : tt("exportPdf")}</span>
              </button>
              <button
                type="button"
                onClick={() => void loadData()}
                disabled={loading}
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#2b59b0] px-3.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#244a95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 disabled:opacity-60 sm:flex-none"
              >
                <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                <span>{tt("refresh")}</span>
              </button>
            </div>
          )}
        />

        {/* Single-Row Executive Bento KPI Strip */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {/* Card 1: Active People & Equipment Coverage */}
          <article className={`min-h-36 rounded-2xl border bg-white p-4 shadow-[0_4px_18px_rgba(15,23,42,0.04)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(15,23,42,0.08)] ${activeTab === "employees" && ownership !== "all" ? "border-blue-400 ring-2 ring-blue-100" : "border-slate-200"}`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold text-slate-500">{tt("kpi.activeEmployees")}</p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl font-black tracking-tight text-slate-950">{summary.active.toLocaleString()}</span>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    {tt("kpi.coverage", { pct: summary.coveragePct })}
                  </span>
                </div>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <UsersRound size={18} />
              </span>
            </div>
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all"
                style={{ width: `${summary.coveragePct}%` }}
              />
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => quickFilterOwnership("with")}
                className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold transition ${
                  activeTab === "employees" && ownership === "with"
                    ? "border-emerald-500 bg-emerald-600 text-white"
                    : "border-emerald-200 bg-emerald-50/80 text-emerald-700 hover:bg-emerald-100"
                }`}
              >
                {tt("kpi.withAssets")} {summary.withAssets.toLocaleString()}
              </button>
              <button
                type="button"
                onClick={() => quickFilterOwnership("without")}
                className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold transition ${
                  activeTab === "employees" && ownership === "without"
                    ? "border-amber-500 bg-amber-500 text-white"
                    : "border-amber-200 bg-amber-50/80 text-amber-700 hover:bg-amber-100"
                }`}
              >
                {tt("kpi.withoutAssets")} {summary.withoutAssets.toLocaleString()}
              </button>
            </div>
          </article>

          {/* Card 2: Assigned Assets & Category Breakdown */}
          <article className="min-h-36 rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_4px_18px_rgba(15,23,42,0.04)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(15,23,42,0.08)]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold text-slate-500">{tt("kpi.assignedAssets")}</p>
                <p className="mt-1 text-2xl font-black tracking-tight text-slate-950">{summary.assignedAssets.toLocaleString()}</p>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
                <HardDrive size={18} />
              </span>
            </div>
            <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50/80 px-2 py-0.5 text-[11px] font-bold text-sky-700">
                <Cpu size={11} />{tt("kpi.pc")} {summary.assignedPc.toLocaleString()}
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50/80 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                <Laptop size={11} />{tt("kpi.notebook")} {summary.assignedNotebook.toLocaleString()}
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50/80 px-2 py-0.5 text-[11px] font-bold text-teal-700">
                <Monitor size={11} />{tt("kpi.monitor")} {summary.assignedMonitor.toLocaleString()}
              </span>
              {summary.assignedOther > 0 ? (
                <span className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                  {tt("kpi.other")} {summary.assignedOther.toLocaleString()}
                </span>
              ) : null}
            </div>
          </article>

          {/* Card 3: Shared / Location / Stock */}
          <article className={`min-h-36 rounded-2xl border bg-white p-4 shadow-[0_4px_18px_rgba(15,23,42,0.04)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(15,23,42,0.08)] ${activeTab === "pools" && poolGroup !== "unmatched" ? "border-blue-400 ring-2 ring-blue-100" : "border-slate-200"}`}>
            <div className="flex items-start justify-between gap-2">
              <button type="button" onClick={() => openPoolView("all")} className="text-left">
                <p className="text-[11px] font-bold text-slate-500">{tt("kpi.poolTitle")}</p>
                <p className="mt-1 text-2xl font-black tracking-tight text-slate-950">{summary.poolTotal.toLocaleString()}</p>
              </button>
              <button
                type="button"
                onClick={() => openPoolView("all")}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200"
                aria-label={tt("kpi.poolTitle")}
              >
                <Share2 size={18} />
              </button>
            </div>
            <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => openPoolView("shared")}
                className="rounded-lg border border-violet-200 bg-violet-50/80 px-2 py-0.5 text-[11px] font-bold text-violet-700 hover:bg-violet-100"
              >
                {tt("kpi.shared")} {summary.shared.toLocaleString()}
              </button>
              <button
                type="button"
                onClick={() => openPoolView("location")}
                className="rounded-lg border border-cyan-200 bg-cyan-50/80 px-2 py-0.5 text-[11px] font-bold text-cyan-700 hover:bg-cyan-100"
              >
                {tt("kpi.location")} {summary.location.toLocaleString()}
              </button>
              <button
                type="button"
                onClick={() => openPoolView("stock")}
                className="rounded-lg border border-emerald-200 bg-emerald-50/80 px-2 py-0.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100"
              >
                {tt("kpi.stock")} {summary.stock.toLocaleString()}
              </button>
            </div>
          </article>

          {/* Card 4: Unmatched Assets */}
          <button
            type="button"
            onClick={() => openPoolView("unmatched")}
            className={`min-h-36 rounded-2xl border bg-white p-4 text-left shadow-[0_4px_18px_rgba(15,23,42,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-[0_10px_28px_rgba(15,23,42,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
              activeTab === "pools" && poolGroup === "unmatched" ? "border-amber-500 ring-2 ring-amber-100" : "border-slate-200"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold text-slate-500">{tt("kpi.unmatched")}</p>
                <p className="mt-1 text-2xl font-black tracking-tight text-rose-600">{summary.unmatched.toLocaleString()}</p>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <AlertTriangle size={18} />
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <p className="truncate text-[11px] text-slate-400">{tt("kpi.unmatchedHint")}</p>
              <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-bold text-rose-600">
                {tt("kpi.viewList")} <ChevronRight size={13} />
              </span>
            </div>
          </button>
        </section>

        {/* Unified Workspace Card: Tabs + Filters + Table */}
        <section ref={workspaceRef} className="scroll-mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_6px_24px_rgba(15,23,42,0.05)]">
          {/* Toolbar Top: Tabs + 1-Click Quick Chips */}
          <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/80 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex w-full overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 shadow-sm sm:w-auto" role="tablist">
              <button
                type="button"
                onClick={() => setActiveTab("employees")}
                role="tab"
                aria-selected={activeTab === "employees"}
                className={`inline-flex min-h-9 flex-1 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition sm:flex-none ${
                  activeTab === "employees" ? "bg-[#2b59b0] text-white shadow-sm" : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <UsersRound size={14} />
                <span>{tt("tabs.employees")}</span>
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-black ${activeTab === "employees" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"}`}>
                  {filteredEmployees.length.toLocaleString()}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("pools")}
                role="tab"
                aria-selected={activeTab === "pools"}
                className={`inline-flex min-h-9 flex-1 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition sm:flex-none ${
                  activeTab === "pools" ? "bg-[#2b59b0] text-white shadow-sm" : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Archive size={14} />
                <span>{tt("tabs.pools")}</span>
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-black ${activeTab === "pools" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"}`}>
                  {poolAssets.length.toLocaleString()}
                </span>
              </button>
            </div>

            {activeTab === "employees" ? (
              <div className="flex w-full items-center gap-1.5 overflow-x-auto pb-1 sm:w-auto sm:flex-wrap sm:overflow-visible sm:pb-0">
                {[
                  { key: "all", label: tt("ownership.all") },
                  { key: "with", label: `${tt("ownership.with")} (${summary.withAssets})` },
                  { key: "without", label: `${tt("ownership.without")} (${summary.withoutAssets})` },
                ].map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setOwnership(item.key)}
                    className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                      ownership === item.key
                        ? "bg-slate-900 text-white shadow-sm"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex w-full items-center gap-1.5 overflow-x-auto pb-1 sm:w-auto sm:flex-wrap sm:overflow-visible sm:pb-0">
                {[
                  { key: "all", label: tt("filters.allGroups"), count: poolAssets.length },
                  { key: "shared", label: tt("poolGroups.shared"), count: directoryData.sharedAssets.length },
                  { key: "location", label: tt("poolGroups.location"), count: directoryData.locationAssets.length },
                  { key: "stock", label: tt("poolGroups.stock"), count: directoryData.stockAssets.length },
                  { key: "unmatched", label: tt("poolGroups.unmatched"), count: directoryData.unmatchedAssets.length },
                ].map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setPoolGroup(item.key)}
                    className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                      poolGroup === item.key
                        ? "bg-slate-900 text-white shadow-sm"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {item.label} ({item.count})
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Search & Dropdown Filters */}
          {activeTab === "employees" ? (
            <div className="grid grid-cols-1 gap-2 border-b border-slate-200 bg-white px-4 py-3 sm:grid-cols-2 xl:flex xl:flex-wrap xl:items-center">
              <label className="relative sm:col-span-2 xl:min-w-[280px] xl:flex-[2]">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={tt("filters.search")}
                  className="h-9 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-xs font-medium text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </label>

              <label className="relative xl:min-w-[150px] xl:flex-1">
                <Building2 size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <select
                  value={department}
                  onChange={(event) => setDepartment(event.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-300 bg-white pl-8 pr-2 text-xs font-semibold text-slate-700 outline-none focus:border-blue-500"
                >
                  <option value="all">{tt("filters.allDepartments")}</option>
                  {filterOptions.departments.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>

              <label className="relative xl:min-w-[150px] xl:flex-1">
                <MapPin size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <select
                  value={locationFilter}
                  onChange={(event) => setLocationFilter(event.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-300 bg-white pl-8 pr-2 text-xs font-semibold text-slate-700 outline-none focus:border-blue-500"
                >
                  <option value="all">{tt("filters.allLocations")}</option>
                  {filterOptions.locations.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>

              <label className="relative xl:min-w-[150px] xl:flex-1">
                <Briefcase size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <select
                  value={positionFilter}
                  onChange={(event) => setPositionFilter(event.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-300 bg-white pl-8 pr-2 text-xs font-semibold text-slate-700 outline-none focus:border-blue-500"
                >
                  <option value="all">{tt("filters.allPositions")}</option>
                  {filterOptions.positions.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>

              <select
                value={employmentStatus}
                onChange={(event) => setEmploymentStatus(event.target.value)}
                className="h-9 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 outline-none focus:border-blue-500"
              >
                <option value="Active">{tt("filters.statusActive")}</option>
                <option value="Inactive">{tt("filters.statusInactive")}</option>
                <option value="all">{tt("filters.allStatuses")}</option>
              </select>

              {hasEmployeeFilters ? (
                <button
                  type="button"
                  onClick={resetEmployeeFilters}
                  className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  <RotateCcw size={13} />
                  <span>{tt("filters.reset")}</span>
                </button>
              ) : null}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 border-b border-slate-200 bg-white px-4 py-3 sm:grid-cols-2 xl:flex xl:flex-wrap xl:items-center">
              <label className="relative sm:col-span-2 xl:min-w-[280px] xl:flex-[2]">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={poolSearch}
                  onChange={(event) => setPoolSearch(event.target.value)}
                  placeholder={tt("filters.poolSearch")}
                  className="h-9 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-xs font-medium text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </label>

              <label className="relative xl:min-w-[160px] xl:flex-1">
                <MapPin size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <select
                  value={poolLocation}
                  onChange={(event) => setPoolLocation(event.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-300 bg-white pl-8 pr-2 text-xs font-semibold text-slate-700 outline-none focus:border-blue-500"
                >
                  <option value="all">{tt("filters.allLocations")}</option>
                  {poolFilterOptions.locations.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>

              <select
                value={poolCategory}
                onChange={(event) => setPoolCategory(event.target.value)}
                className="h-9 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 outline-none focus:border-blue-500 xl:min-w-[150px] xl:flex-1"
              >
                <option value="all">{tt("filters.allCategories")}</option>
                {poolFilterOptions.categories.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>

              {hasPoolFilters ? (
                <button
                  type="button"
                  onClick={resetPoolFilters}
                  className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  <RotateCcw size={13} />
                  <span>{tt("filters.reset")}</span>
                </button>
              ) : null}
            </div>
          )}

          {/* Error & Loading States */}
          {error ? (
            <div className="p-8 text-center text-sm font-semibold text-rose-700">
              {tt("loadError")}: {error}
            </div>
          ) : loading && !allEmployees.length ? (
            <div className="p-12 text-center text-sm font-semibold text-slate-500">
              <RefreshCw size={22} className="mx-auto mb-2.5 animate-spin text-blue-600" />
              {tt("loading")}
            </div>
          ) : activeTab === "employees" ? (
            <>
              <div className="hidden grid-cols-[minmax(240px,1.25fr)_minmax(190px,0.95fr)_minmax(140px,0.75fr)_minmax(210px,1fr)_96px] gap-3 border-b border-slate-200 bg-slate-50/90 px-4 py-2.5 text-[11px] font-black uppercase tracking-[0.08em] text-slate-500 lg:grid">
                <span>{tt("table.employee")}</span>
                <span>{tt("table.departmentPosition")}</span>
                <span>{tt("table.location")}</span>
                <span>{tt("table.equipment")}</span>
                <span className="text-right">{tt("table.view")}</span>
              </div>

              <div className="divide-y divide-slate-100">
                {visibleEmployees.length ? visibleEmployees.map((employee) => {
                  const locationText = getEmployeeLocationText(employee);
                  const previewAssets = (employee.assets || []).slice(0, 3);
                  const extraAssets = Math.max(0, (employee.assets?.length || 0) - 3);
                  return (
                    <button
                      key={employee.id}
                      type="button"
                      onClick={() => setSelectedEmployee(employee)}
                      className="group grid w-full gap-3 px-4 py-3 text-left transition hover:bg-blue-50/60 focus-visible:bg-blue-50 focus-visible:outline-none lg:grid-cols-[minmax(240px,1.25fr)_minmax(190px,0.95fr)_minmax(140px,0.75fr)_minmax(210px,1fr)_96px] lg:items-center lg:gap-3 lg:py-2.5"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <EmployeeAvatar employee={employee} />
                        <span className="min-w-0">
                          <span className="flex flex-wrap items-center gap-1.5">
                            <strong className="truncate text-[13px] font-bold text-slate-950">{employee.full_name || "-"}</strong>
                            <small className="rounded-md bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-700">
                              {employee.employee_code}
                            </small>
                            {normalized(employee.employment_status) !== "active" ? (
                              <span className="rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                                {employee.employment_status}
                              </span>
                            ) : null}
                          </span>
                          {employee.english_name ? (
                            <small className="block truncate text-[11px] text-slate-400">{employee.english_name}</small>
                          ) : null}
                        </span>
                      </span>

                      <span className="min-w-0 border-l-2 border-slate-100 pl-3 lg:border-0 lg:pl-0">
                        <small className="mb-0.5 block text-[9px] font-black uppercase tracking-wider text-slate-400 lg:hidden">{tt("table.departmentPosition")}</small>
                        <strong className="block truncate text-xs font-bold text-slate-800">{employee.department || "-"}</strong>
                        <small className="block truncate text-[11px] text-slate-500">{employee.position || "-"}</small>
                      </span>

                      <span className="min-w-0 border-l-2 border-slate-100 pl-3 text-xs font-medium text-slate-600 lg:border-0 lg:pl-0">
                        <small className="mb-0.5 block text-[9px] font-black uppercase tracking-wider text-slate-400 lg:hidden">{tt("table.location")}</small>
                        <span className="block truncate">{locationText || "-"}</span>
                      </span>

                      <span className="flex flex-wrap items-center gap-1.5 border-l-2 border-slate-100 pl-3 lg:border-0 lg:pl-0">
                        <small className="w-full text-[9px] font-black uppercase tracking-wider text-slate-400 lg:hidden">{tt("table.equipment")}</small>
                        <span className={`inline-flex min-w-7 justify-center rounded-full px-2 py-0.5 text-[11px] font-black ${
                          employee.assets?.length ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-400"
                        }`}>
                          {employee.assets?.length || 0}
                        </span>
                        {previewAssets.map((asset) => (
                          <span
                            key={asset.id}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-mono text-[10px] font-bold ${assetChipTone(asset.asset_category)}`}
                          >
                            <AssetIcon category={asset.asset_category} size={11} />
                            {asset.asset_tag}
                          </span>
                        ))}
                        {extraAssets > 0 ? (
                          <span className="text-[10px] font-bold text-slate-500">+{extraAssets}</span>
                        ) : null}
                      </span>

                      <span className="inline-flex items-center justify-end gap-1 text-xs font-bold text-blue-700 opacity-80 transition group-hover:translate-x-0.5 group-hover:opacity-100">
                        <span>{tt("table.view")}</span>
                        <ChevronRight size={14} />
                      </span>
                    </button>
                  );
                }) : (
                  <p className="px-5 py-12 text-center text-sm font-semibold text-slate-400">{tt("table.noData")}</p>
                )}
              </div>

              {filteredEmployees.length > 0 ? (
                <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-4 py-2.5">
                  <p className="text-xs font-semibold text-slate-500">
                    {tt("pagination", { from: empFrom, to: empTo, count: filteredEmployees.length.toLocaleString() })}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((value) => Math.max(1, value - 1))}
                      className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <span className="min-w-[54px] text-center text-xs font-bold text-slate-700">{safePage} / {totalPages}</span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                      className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>
                </footer>
              ) : null}
            </>
          ) : (
            <>
              <div className="divide-y divide-slate-100 md:hidden">
                {visiblePoolAssets.length ? visiblePoolAssets.map((asset) => {
                  const groupLabel = tt(`poolGroups.${asset.pool_group}`) !== `poolGroups.${asset.pool_group}`
                    ? tt(`poolGroups.${asset.pool_group}`)
                    : asset.pool_group;
                  const ownerHint = [asset.owner_employee_code, asset.owner_name, asset.notes].map(clean).filter(Boolean).join(" · ");
                  const assetDetail = [asset.brand, asset.model].map(clean).filter(Boolean).join(" · ");
                  return (
                    <article key={asset.id} className="space-y-3 px-4 py-4 transition hover:bg-slate-50/80">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <span className={`inline-flex max-w-full items-center gap-1.5 rounded-lg border px-2 py-1 font-mono text-xs font-bold ${assetChipTone(asset.asset_category)}`}>
                            <AssetIcon category={asset.asset_category} size={13} />
                            <span className="truncate">{asset.asset_tag}</span>
                          </span>
                          <h3 className="mt-2 truncate text-sm font-black text-slate-950">
                            {asset.asset_name || asset.asset_category || "-"}
                          </h3>
                          <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-slate-500">
                            {[asset.asset_category, assetDetail, asset.serial_number && `S/N: ${asset.serial_number}`]
                              .map(clean)
                              .filter(Boolean)
                              .join(" · ") || "-"}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-700">
                          {getStatusLabel(asset.status)}
                        </span>
                      </div>

                      <dl className="grid grid-cols-2 gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs">
                        <div className="min-w-0">
                          <dt className="text-[9px] font-black uppercase tracking-wider text-slate-400">{tt("table.group")}</dt>
                          <dd className="mt-1"><AssetPoolBadge group={asset.pool_group} label={groupLabel} /></dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-[9px] font-black uppercase tracking-wider text-slate-400">{tt("table.location")}</dt>
                          <dd className="mt-1 truncate font-semibold text-slate-700">{asset.location || "-"}</dd>
                        </div>
                      </dl>

                      {ownerHint ? (
                        <div className="border-l-2 border-blue-200 pl-3">
                          <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">{tt("table.ownerHint")}</p>
                          <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-slate-600">{ownerHint}</p>
                        </div>
                      ) : null}
                    </article>
                  );
                }) : (
                  <p className="px-5 py-12 text-center text-sm font-semibold text-slate-400">{tt("table.noPoolData")}</p>
                )}
              </div>

              <div className="hidden overflow-x-auto md:block">
                <table className="min-w-[960px] text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-black uppercase tracking-[0.08em] text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 text-left">{tt("table.assetCode")}</th>
                      <th className="px-4 py-2.5 text-left">{tt("table.assetDetail")}</th>
                      <th className="px-4 py-2.5 text-left">{tt("table.group")}</th>
                      <th className="px-4 py-2.5 text-left">{tt("table.location")}</th>
                      <th className="px-4 py-2.5 text-left">{tt("table.status")}</th>
                      <th className="px-4 py-2.5 text-left">{tt("table.ownerHint")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visiblePoolAssets.length ? visiblePoolAssets.map((asset) => {
                      const groupLabel = tt(`poolGroups.${asset.pool_group}`) !== `poolGroups.${asset.pool_group}`
                        ? tt(`poolGroups.${asset.pool_group}`)
                        : asset.pool_group;
                      const ownerHint = [asset.owner_employee_code, asset.owner_name, asset.notes].map(clean).filter(Boolean).join(" · ");
                      return (
                        <tr key={asset.id} className="hover:bg-slate-50/70">
                          <td className="whitespace-nowrap px-4 py-2.5">
                            <span className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 font-mono text-xs font-bold ${assetChipTone(asset.asset_category)}`}>
                              <AssetIcon category={asset.asset_category} size={13} />
                              {asset.asset_tag}
                            </span>
                          </td>
                          <td className="px-4 py-2.5">
                            <p className="text-xs font-bold text-slate-900">{asset.asset_name || asset.asset_category || "-"}</p>
                            <p className="text-[11px] text-slate-500">
                              {[asset.asset_category, asset.brand, asset.model, asset.serial_number && `S/N: ${asset.serial_number}`]
                                .map(clean)
                                .filter(Boolean)
                                .join(" · ") || "-"}
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5">
                            <AssetPoolBadge group={asset.pool_group} label={groupLabel} />
                          </td>
                          <td className="px-4 py-2.5 text-xs text-slate-600">{asset.location || "-"}</td>
                          <td className="whitespace-nowrap px-4 py-2.5">
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                              {getStatusLabel(asset.status)}
                            </span>
                          </td>
                          <td className="max-w-xs truncate px-4 py-2.5 text-xs text-slate-500" title={ownerHint}>
                            {ownerHint || "-"}
                          </td>
                        </tr>
                      );
                    }) : (
                      <tr>
                        <td colSpan={6} className="px-5 py-12 text-center text-sm font-semibold text-slate-400">
                          {tt("table.noPoolData")}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {filteredPoolAssets.length > 0 ? (
                <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-4 py-2.5">
                  <p className="text-xs font-semibold text-slate-500">
                    {tt("pagination", { from: poolFrom, to: poolTo, count: filteredPoolAssets.length.toLocaleString() })}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safePoolPage <= 1}
                      onClick={() => setPoolPage((value) => Math.max(1, value - 1))}
                      className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <span className="min-w-[54px] text-center text-xs font-bold text-slate-700">{safePoolPage} / {poolTotalPages}</span>
                    <button
                      type="button"
                      disabled={safePoolPage >= poolTotalPages}
                      onClick={() => setPoolPage((value) => Math.min(poolTotalPages, value + 1))}
                      className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>
                </footer>
              ) : null}
            </>
          )}
        </section>
      </main>

      {/* Centered Read-Only Employee & Assets Popup */}
      {selectedEmployee ? (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-sm sm:p-5"
          role="dialog"
          aria-modal="true"
          onClick={(event) => { if (event.target === event.currentTarget) setSelectedEmployee(null); }}
        >
          <article className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:max-h-[88vh] sm:rounded-3xl">
            <header className="flex items-start justify-between gap-2.5 border-b border-slate-200 bg-slate-50/90 px-4 py-3.5 sm:gap-3 sm:px-5 sm:py-4">
              <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
                <EmployeeAvatar employee={selectedEmployee} size="h-12 w-12 sm:h-14 sm:w-14" rounded="rounded-xl sm:rounded-2xl" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="line-clamp-1 text-[9px] font-black uppercase tracking-[0.12em] text-blue-700 sm:text-[10px] sm:tracking-[0.16em]">{tt("modal.title")}</span>
                    <span className="hidden rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-500 sm:inline-flex">
                      {tt("modal.readOnlyTag")}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <h2 className="max-w-full truncate text-base font-black text-slate-950 sm:text-lg">{selectedEmployee.full_name}</h2>
                    <span className="rounded-md bg-blue-100 px-2 py-0.5 font-mono text-xs font-black text-blue-700">
                      {selectedEmployee.employee_code}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      normalized(selectedEmployee.employment_status) === "active"
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-200 text-slate-600"
                    }`}>
                      {selectedEmployee.employment_status || "Active"}
                    </span>
                  </div>
                  {selectedEmployee.english_name ? (
                    <p className="text-xs text-slate-400">{selectedEmployee.english_name}</p>
                  ) : null}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedEmployee(null)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-slate-100"
                aria-label={tt("modal.close")}
              >
                <X size={16} />
              </button>
            </header>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
              {/* Compact Profile Info Grid */}
              <dl className="grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs sm:grid-cols-4">
                <div>
                  <dt className="text-[10px] font-bold uppercase text-slate-400">{tt("modal.department")}</dt>
                  <dd className="mt-0.5 font-bold text-slate-800">{selectedEmployee.department || "-"}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold uppercase text-slate-400">{tt("modal.position")}</dt>
                  <dd className="mt-0.5 font-bold text-slate-800">{selectedEmployee.position || "-"}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold uppercase text-slate-400">{tt("modal.location")}</dt>
                  <dd className="mt-0.5 font-bold text-slate-800">{getEmployeeLocationText(selectedEmployee) || "-"}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold uppercase text-slate-400">{tt("modal.employmentType")}</dt>
                  <dd className="mt-0.5 font-bold text-slate-800">{selectedEmployee.employment_type || "-"}</dd>
                </div>
              </dl>

              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                  {tt("modal.assetCount", { count: (selectedEmployee.assets?.length || 0).toLocaleString() })}
                </h3>
              </div>

              {selectedEmployee.assets?.length ? (
                <div className="space-y-2.5">
                  {selectedEmployee.assets.map((asset) => {
                    const assetImage = asset.it_asset_attachments?.find((item) => item?.file_url)?.file_url;
                    const matchLabel = asset.match_method && tt(`matchMethods.${asset.match_method}`) !== `matchMethods.${asset.match_method}`
                      ? tt(`matchMethods.${asset.match_method}`)
                      : "";
                    return (
                      <section key={asset.id} className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
                        <div className="flex items-start gap-3">
                          {assetImage ? (
                            <img
                              src={assetImage}
                              alt={asset.asset_name || asset.asset_tag}
                              className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 object-cover"
                            />
                          ) : (
                            <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${assetChipTone(asset.asset_category)}`}>
                              <AssetIcon category={asset.asset_category} size={20} />
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-xs font-black text-blue-700">{asset.asset_tag}</span>
                                  {asset.asset_category ? (
                                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                                      {asset.asset_category}
                                    </span>
                                  ) : null}
                                </div>
                                <h4 className="mt-0.5 truncate text-sm font-black text-slate-950">
                                  {asset.asset_name || asset.asset_category || "IT Asset"}
                                </h4>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {matchLabel ? (
                                  <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                                    {matchLabel}
                                  </span>
                                ) : null}
                                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                  {getStatusLabel(asset.status)}
                                </span>
                              </div>
                            </div>

                            <dl className="mt-2.5 grid gap-2 border-t border-slate-100 pt-2 text-xs sm:grid-cols-3">
                              <div>
                                <dt className="text-[10px] text-slate-400">{tt("modal.brandModel")}</dt>
                                <dd className="font-semibold text-slate-700">
                                  {[asset.brand, asset.model].map(clean).filter(Boolean).join(" ") || "-"}
                                </dd>
                              </div>
                              <div>
                                <dt className="text-[10px] text-slate-400">{tt("modal.serial")}</dt>
                                <dd className="font-mono text-[11px] font-semibold text-slate-700">{asset.serial_number || "-"}</dd>
                              </div>
                              <div>
                                <dt className="text-[10px] text-slate-400">{tt("modal.location")}</dt>
                                <dd className="font-semibold text-slate-700">{asset.location || "-"}</dd>
                              </div>
                            </dl>
                          </div>
                        </div>
                      </section>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 p-10 text-center text-sm font-semibold text-slate-400">
                  <HardDrive size={26} className="mx-auto mb-2.5" />
                  {tt("modal.noAssets")}
                </div>
              )}
            </div>
          </article>
        </div>
      ) : null}
    </>
  );
}
