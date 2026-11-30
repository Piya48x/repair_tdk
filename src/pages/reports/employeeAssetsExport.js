import { detectCoreAssetCategory } from "../it-dashboard/services/employeeAssetDirectoryService";

const COLORS = {
  navy: "FF173B80",
  blue: "FF2B59B0",
  emerald: "FF059669",
  amber: "FFD97706",
  rose: "FFE11D48",
  violet: "FF7C3AED",
  slate900: "FF0F172A",
  slate700: "FF334155",
  slate500: "FF64748B",
  slate200: "FFE2E8F0",
  slate100: "FFF1F5F9",
  blue50: "FFEFF6FF",
  white: "FFFFFFFF",
};

const COPY = {
  th: {
    overviewSheet: "Overview",
    employeeSheet: "Employee & Assets",
    poolSheet: "Shared Stock & Unmatched",
    title: "EMPLOYEE & IT ASSET OVERVIEW",
    subtitle: "รายงานภาพรวมพนักงานและอุปกรณ์ IT (สำหรับผู้บริหาร · อ่านอย่างเดียว)",
    generatedAt: "วันที่จัดทำ",
    preparedBy: "จัดทำโดย",
    activeEmployees: "พนักงาน Active",
    withEquipment: "มีอุปกรณ์",
    withoutEquipment: "ยังไม่มีอุปกรณ์",
    assignedAssets: "อุปกรณ์ผูกพนักงาน",
    assignedPc: "PC ที่มอบหมาย",
    assignedNotebook: "Notebook ที่มอบหมาย",
    assignedMonitor: "Monitor ที่มอบหมาย",
    sharedAssets: "อุปกรณ์ใช้ร่วมกัน",
    locationAssets: "อุปกรณ์ประจำสถานที่",
    stockAssets: "อุปกรณ์ Stock",
    unmatchedAssets: "ยังจับคู่พนักงานไม่ได้",
    departmentSummary: "สรุปตามแผนก (จากข้อมูลที่กรอง)",
    filterContext: "เงื่อนไขตัวกรอง",
    department: "แผนก",
    employeesCount: "จำนวนพนักงาน",
    assetsCount: "จำนวนอุปกรณ์",
    search: "คำค้นหา",
    location: "สถานที่",
    position: "ตำแหน่ง",
    status: "สถานะพนักงาน",
    ownership: "สถานะอุปกรณ์",
    all: "ทั้งหมด",
    none: "ไม่มี",
    empColumns: [
      "ลำดับ",
      "รหัสพนักงาน",
      "ชื่อ-นามสกุล",
      "ชื่อภาษาอังกฤษ",
      "แผนก",
      "ตำแหน่ง",
      "สถานที่",
      "สถานะ",
      "จำนวนอุปกรณ์",
      "รหัสทรัพย์สินที่ถือครอง",
      "รายละเอียดอุปกรณ์ทั้งหมด",
    ],
    poolColumns: [
      "ลำดับ",
      "กลุ่มอุปกรณ์",
      "Asset Code",
      "ชื่ออุปกรณ์",
      "หมวดหมู่",
      "ยี่ห้อ / รุ่น",
      "Serial Number",
      "สถานที่",
      "สถานะ",
      "ผู้ถือครองเดิม / หมายเหตุ",
    ],
    groups: {
      shared: "ใช้ร่วมกัน (Shared)",
      location: "ประจำสถานที่ (Location)",
      stock: "Stock",
      unmatched: "ยังจับคู่พนักงานไม่ได้",
      unassigned: "ยังไม่จัดประเภท",
    },
    pdfTitle: "ภาพรวมพนักงานและอุปกรณ์ IT (Management Reports · Read-Only)",
    pdfPoolTitle: "อุปกรณ์ใช้ร่วมกัน, ประจำสถานที่, Stock และรอจับคู่พนักงาน",
    pdfPage: "หน้า",
    pdfOf: "จาก",
  },
  en: {
    overviewSheet: "Overview",
    employeeSheet: "Employee & Assets",
    poolSheet: "Shared Stock & Unmatched",
    title: "EMPLOYEE & IT ASSET OVERVIEW",
    subtitle: "Read-only management report of employees and assigned IT equipment",
    generatedAt: "Generated at",
    preparedBy: "Prepared by",
    activeEmployees: "Active employees",
    withEquipment: "With equipment",
    withoutEquipment: "Without equipment",
    assignedAssets: "Assigned assets",
    assignedPc: "Assigned PC",
    assignedNotebook: "Assigned Notebook",
    assignedMonitor: "Assigned Monitor",
    sharedAssets: "Shared assets",
    locationAssets: "Location assets",
    stockAssets: "Stock assets",
    unmatchedAssets: "Unmatched assets",
    departmentSummary: "Department breakdown (filtered)",
    filterContext: "Applied filters",
    department: "Department",
    employeesCount: "Employees",
    assetsCount: "Assets",
    search: "Search",
    location: "Location",
    position: "Position",
    status: "Employee status",
    ownership: "Equipment filter",
    all: "All",
    none: "None",
    empColumns: [
      "No.",
      "Employee Code",
      "Full Name",
      "English Name",
      "Department",
      "Position",
      "Location",
      "Status",
      "Equipment Count",
      "Assigned Asset Codes",
      "Equipment Details",
    ],
    poolColumns: [
      "No.",
      "Group",
      "Asset Code",
      "Asset Name",
      "Category",
      "Brand / Model",
      "Serial Number",
      "Location",
      "Status",
      "Owner Hint / Notes",
    ],
    groups: {
      shared: "Shared",
      location: "Location",
      stock: "Stock",
      unmatched: "Unmatched",
      unassigned: "Unclassified",
    },
    pdfTitle: "Employee & IT Asset Overview (Management Reports · Read-Only)",
    pdfPoolTitle: "Shared, Location, Stock & Unmatched IT Assets",
    pdfPage: "Page",
    pdfOf: "of",
  },
};

const asText = (value) => String(value ?? "").trim();

function timestampPart(date = new Date()) {
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`;
}

export function getEmployeeLocationText(employee) {
  const workLocation = asText(employee?.work_location);
  if (workLocation) return workLocation;
  const assetLocations = [...new Set((employee?.assets || []).map((asset) => asText(asset.location)).filter(Boolean))];
  return assetLocations.join(", ");
}

function formatAssetSummary(asset) {
  const tag = asText(asset.asset_tag) || "-";
  const category = asText(asset.asset_category) || detectCoreAssetCategory(asset).toUpperCase();
  const name = asText(asset.asset_name);
  const serial = asText(asset.serial_number);
  const parts = [tag, category && `(${category})`, name, serial && `S/N:${serial}`].filter(Boolean);
  return parts.join(" ");
}

function styleTableHeader(row) {
  row.height = 24;
  row.eachCell((cell) => {
    cell.font = { name: "Aptos", size: 10, bold: true, color: { argb: COLORS.white } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.blue } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = { bottom: { style: "medium", color: { argb: COLORS.navy } } };
  });
}

function setThinBorders(sheet, fromRow, toRow, fromCol, toCol) {
  for (let row = fromRow; row <= toRow; row += 1) {
    for (let col = fromCol; col <= toCol; col += 1) {
      sheet.getCell(row, col).border = {
        top: { style: "thin", color: { argb: COLORS.slate200 } },
        left: { style: "thin", color: { argb: COLORS.slate200 } },
        bottom: { style: "thin", color: { argb: COLORS.slate200 } },
        right: { style: "thin", color: { argb: COLORS.slate200 } },
      };
    }
  }
}

export async function downloadEmployeeAssetsExcel({
  employees = [],
  poolAssets = [],
  summary = {},
  filters = {},
  language = "th",
  preparedBy = "Management Reports",
}) {
  const [{ default: ExcelJSModule, ...restExcel }, fileSaverModule] = await Promise.all([
    import("exceljs"),
    import("file-saver"),
  ]);
  const ExcelJS = ExcelJSModule || restExcel.default || restExcel;
  const saveAs = fileSaverModule.saveAs || fileSaverModule.default;
  const copy = COPY[language] || COPY.en;
  const generatedAt = new Date();

  const workbook = new ExcelJS.Workbook();
  workbook.creator = asText(preparedBy) || "TDK IT Service Hub";
  workbook.created = generatedAt;
  workbook.modified = generatedAt;

  // Sheet 1: Overview
  const overviewSheet = workbook.addWorksheet(copy.overviewSheet, {
    properties: { tabColor: { argb: COLORS.emerald } },
    views: [{ state: "frozen", ySplit: 4, showGridLines: false }],
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 1 },
  });

  overviewSheet.mergeCells("A1:H1");
  overviewSheet.getCell("A1").value = copy.title;
  overviewSheet.getCell("A1").font = { name: "Aptos Display", size: 20, bold: true, color: { argb: COLORS.white } };
  overviewSheet.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.navy } };
  overviewSheet.getCell("A1").alignment = { vertical: "middle", horizontal: "left" };
  overviewSheet.getRow(1).height = 36;

  overviewSheet.mergeCells("A2:H2");
  overviewSheet.getCell("A2").value = copy.subtitle;
  overviewSheet.getCell("A2").font = { name: "Aptos", size: 10.5, color: { argb: COLORS.slate700 } };
  overviewSheet.getCell("A2").fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.blue50 } };
  overviewSheet.getCell("A2").alignment = { vertical: "middle", horizontal: "left" };
  overviewSheet.getRow(2).height = 24;

  overviewSheet.mergeCells("A3:D3");
  overviewSheet.getCell("A3").value = `${copy.generatedAt}: ${generatedAt.toLocaleString()}`;
  overviewSheet.mergeCells("E3:H3");
  overviewSheet.getCell("E3").value = `${copy.preparedBy}: ${asText(preparedBy) || "TDK Management Reports"}`;
  ["A3", "E3"].forEach((addr) => {
    overviewSheet.getCell(addr).font = { name: "Aptos", size: 9, italic: true, color: { argb: COLORS.slate500 } };
  });

  const kpis = [
    [copy.activeEmployees, summary.active || 0, COLORS.blue],
    [copy.withEquipment, summary.withAssets || 0, COLORS.emerald],
    [copy.withoutEquipment, summary.withoutAssets || 0, COLORS.amber],
    [copy.assignedAssets, summary.assignedAssets || 0, COLORS.violet],
    [copy.assignedPc, summary.assignedPc || 0, COLORS.blue],
    [copy.assignedNotebook, summary.assignedNotebook || 0, COLORS.blue],
    [copy.assignedMonitor, summary.assignedMonitor || 0, COLORS.blue],
    [copy.unmatchedAssets, summary.unmatched || 0, COLORS.rose],
  ];

  kpis.forEach(([label, val, color], idx) => {
    const rowBlock = idx < 4 ? 5 : 8;
    const colStart = (idx % 4) * 2 + 1;
    overviewSheet.mergeCells(rowBlock, colStart, rowBlock, colStart + 1);
    overviewSheet.mergeCells(rowBlock + 1, colStart, rowBlock + 1, colStart + 1);
    const labelCell = overviewSheet.getCell(rowBlock, colStart);
    labelCell.value = label;
    labelCell.font = { name: "Aptos", size: 9.5, bold: true, color: { argb: color } };
    labelCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.slate100 } };

    const valueCell = overviewSheet.getCell(rowBlock + 1, colStart);
    valueCell.value = Number(val || 0);
    valueCell.numFmt = "#,##0";
    valueCell.font = { name: "Aptos Display", size: 20, bold: true, color: { argb: color } };
    valueCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.white } };
    setThinBorders(overviewSheet, rowBlock, rowBlock + 1, colStart, colStart + 1);
  });
  overviewSheet.getRow(6).height = 28;
  overviewSheet.getRow(9).height = 28;

  // Pool summary line
  overviewSheet.mergeCells("A11:B11");
  overviewSheet.getCell("A11").value = `${copy.sharedAssets}: ${Number(summary.shared || 0).toLocaleString()}`;
  overviewSheet.mergeCells("C11:D11");
  overviewSheet.getCell("C11").value = `${copy.locationAssets}: ${Number(summary.location || 0).toLocaleString()}`;
  overviewSheet.mergeCells("E11:F11");
  overviewSheet.getCell("E11").value = `${copy.stockAssets}: ${Number(summary.stock || 0).toLocaleString()}`;
  overviewSheet.mergeCells("G11:H11");
  overviewSheet.getCell("G11").value = `${copy.unmatchedAssets}: ${Number(summary.unmatched || 0).toLocaleString()}`;
  ["A11", "C11", "E11", "G11"].forEach((addr) => {
    overviewSheet.getCell(addr).font = { name: "Aptos", size: 10, bold: true, color: { argb: COLORS.slate700 } };
    overviewSheet.getCell(addr).fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.blue50 } };
  });
  setThinBorders(overviewSheet, 11, 11, 1, 8);

  // Department Breakdown & Filter Context
  const deptMap = new Map();
  employees.forEach((emp) => {
    const dept = asText(emp.department) || "-";
    const current = deptMap.get(dept) || { employees: 0, withAssets: 0, assets: 0 };
    current.employees += 1;
    const count = emp.assets?.length || 0;
    if (count > 0) current.withAssets += 1;
    current.assets += count;
    deptMap.set(dept, current);
  });
  const deptEntries = [...deptMap.entries()].sort((a, b) => b[1].employees - a[1].employees);

  overviewSheet.mergeCells("A13:D13");
  overviewSheet.getCell("A13").value = copy.departmentSummary;
  overviewSheet.getCell("A13").font = { name: "Aptos", size: 11, bold: true, color: { argb: COLORS.white } };
  overviewSheet.getCell("A13").fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.navy } };

  overviewSheet.mergeCells("F13:H13");
  overviewSheet.getCell("F13").value = copy.filterContext;
  overviewSheet.getCell("F13").font = { name: "Aptos", size: 11, bold: true, color: { argb: COLORS.white } };
  overviewSheet.getCell("F13").fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.navy } };
  overviewSheet.getRow(13).height = 24;

  [copy.department, copy.employeesCount, copy.withEquipment, copy.assetsCount].forEach((header, idx) => {
    overviewSheet.getCell(14, idx + 1).value = header;
  });
  [copy.filterContext, "", ""].forEach((header, idx) => {
    overviewSheet.getCell(14, idx + 6).value = header;
  });
  styleTableHeader(overviewSheet.getRow(14));
  overviewSheet.getCell(14, 5).fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.white } };
  overviewSheet.getCell(14, 5).border = {};

  deptEntries.forEach(([dept, stats], idx) => {
    const r = 15 + idx;
    overviewSheet.getCell(r, 1).value = dept;
    overviewSheet.getCell(r, 2).value = stats.employees;
    overviewSheet.getCell(r, 3).value = stats.withAssets;
    overviewSheet.getCell(r, 4).value = stats.assets;
    [2, 3, 4].forEach((col) => {
      overviewSheet.getCell(r, col).numFmt = "#,##0";
      overviewSheet.getCell(r, col).alignment = { horizontal: "right", vertical: "middle" };
    });
  });
  if (deptEntries.length) setThinBorders(overviewSheet, 14, 14 + deptEntries.length, 1, 4);

  const filterList = [
    [copy.search, asText(filters.search) || copy.none],
    [copy.department, filters.department && filters.department !== "all" ? filters.department : copy.all],
    [copy.location, filters.location && filters.location !== "all" ? filters.location : copy.all],
    [copy.position, filters.position && filters.position !== "all" ? filters.position : copy.all],
    [copy.status, filters.employmentStatus && filters.employmentStatus !== "all" ? filters.employmentStatus : copy.all],
    [copy.ownership, filters.ownershipLabel || copy.all],
  ];
  filterList.forEach(([label, val], idx) => {
    const r = 15 + idx;
    overviewSheet.getCell(r, 6).value = label;
    overviewSheet.getCell(r, 6).font = { name: "Aptos", size: 9.5, bold: true, color: { argb: COLORS.slate700 } };
    overviewSheet.getCell(r, 6).fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.slate100 } };
    overviewSheet.mergeCells(r, 7, r, 8);
    overviewSheet.getCell(r, 7).value = val;
  });
  setThinBorders(overviewSheet, 14, 14 + filterList.length, 6, 8);

  [24, 14, 14, 14, 4, 18, 18, 18].forEach((width, idx) => {
    overviewSheet.getColumn(idx + 1).width = width;
  });

  // Sheet 2: Employee & Assets
  const empSheet = workbook.addWorksheet(copy.employeeSheet, {
    properties: { tabColor: { argb: COLORS.blue } },
    views: [{ state: "frozen", xSplit: 3, ySplit: 4, topLeftCell: "D5", showGridLines: false }],
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  empSheet.mergeCells("A1:K1");
  empSheet.getCell("A1").value = copy.title;
  empSheet.getCell("A1").font = { name: "Aptos Display", size: 16, bold: true, color: { argb: COLORS.white } };
  empSheet.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.navy } };
  empSheet.getRow(1).height = 30;
  empSheet.mergeCells("A2:K2");
  empSheet.getCell("A2").value = `${copy.generatedAt}: ${generatedAt.toLocaleString()}`;
  empSheet.getCell("A2").font = { name: "Aptos", size: 9.5, italic: true, color: { argb: COLORS.slate500 } };

  const empHeaderRow = empSheet.getRow(4);
  copy.empColumns.forEach((colName, idx) => {
    empHeaderRow.getCell(idx + 1).value = colName;
  });
  styleTableHeader(empHeaderRow);

  employees.forEach((emp, idx) => {
    const r = 5 + idx;
    const row = empSheet.getRow(r);
    const assetTags = (emp.assets || []).map((a) => asText(a.asset_tag)).filter(Boolean).join(", ");
    const assetDetails = (emp.assets || []).map(formatAssetSummary).join(" | ");
    row.values = [
      idx + 1,
      asText(emp.employee_code),
      asText(emp.full_name),
      asText(emp.english_name),
      asText(emp.department),
      asText(emp.position),
      getEmployeeLocationText(emp),
      asText(emp.employment_status) || "Active",
      emp.assets?.length || 0,
      assetTags,
      assetDetails,
    ];
    row.height = Math.max(22, Math.min(80, 18 + (emp.assets?.length || 0) * 10));
    row.eachCell((cell, colNum) => {
      cell.font = { name: "Aptos", size: 9.5, color: { argb: COLORS.slate900 } };
      cell.alignment = {
        vertical: "middle",
        horizontal: [1, 9].includes(colNum) ? "center" : "left",
        wrapText: [10, 11].includes(colNum),
      };
    });
  });
  if (employees.length) {
    setThinBorders(empSheet, 4, 4 + employees.length, 1, copy.empColumns.length);
  }
  empSheet.autoFilter = { from: "A4", to: `K${Math.max(4, 4 + employees.length)}` };
  [7, 14, 24, 22, 18, 20, 18, 12, 13, 28, 48].forEach((w, idx) => {
    empSheet.getColumn(idx + 1).width = w;
  });
  empSheet.getColumn(2).numFmt = "@";

  // Sheet 3: Shared, Location, Stock & Unmatched
  const poolSheet = workbook.addWorksheet(copy.poolSheet, {
    properties: { tabColor: { argb: COLORS.amber } },
    views: [{ state: "frozen", ySplit: 4, showGridLines: false }],
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  poolSheet.mergeCells("A1:J1");
  poolSheet.getCell("A1").value = copy.pdfPoolTitle;
  poolSheet.getCell("A1").font = { name: "Aptos Display", size: 15, bold: true, color: { argb: COLORS.white } };
  poolSheet.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.navy } };
  poolSheet.getRow(1).height = 30;
  poolSheet.mergeCells("A2:J2");
  poolSheet.getCell("A2").value = `${copy.generatedAt}: ${generatedAt.toLocaleString()}`;
  poolSheet.getCell("A2").font = { name: "Aptos", size: 9.5, italic: true, color: { argb: COLORS.slate500 } };

  const poolHeaderRow = poolSheet.getRow(4);
  copy.poolColumns.forEach((colName, idx) => {
    poolHeaderRow.getCell(idx + 1).value = colName;
  });
  styleTableHeader(poolHeaderRow);

  poolAssets.forEach((asset, idx) => {
    const r = 5 + idx;
    const row = poolSheet.getRow(r);
    const ownerHint = [asset.owner_employee_code, asset.owner_name, asset.notes].map(asText).filter(Boolean).join(" · ");
    row.values = [
      idx + 1,
      copy.groups[asset.pool_group] || asset.pool_group || "-",
      asText(asset.asset_tag),
      asText(asset.asset_name),
      asText(asset.asset_category),
      [asset.brand, asset.model].map(asText).filter(Boolean).join(" "),
      asText(asset.serial_number),
      asText(asset.location),
      asText(asset.status),
      ownerHint,
    ];
    row.height = 22;
    row.eachCell((cell, colNum) => {
      cell.font = { name: "Aptos", size: 9.5, color: { argb: COLORS.slate900 } };
      cell.alignment = { vertical: "middle", horizontal: colNum === 1 ? "center" : "left", wrapText: colNum === 10 };
    });
  });
  if (poolAssets.length) {
    setThinBorders(poolSheet, 4, 4 + poolAssets.length, 1, copy.poolColumns.length);
  }
  poolSheet.autoFilter = { from: "A4", to: `J${Math.max(4, 4 + poolAssets.length)}` };
  [7, 22, 16, 26, 15, 22, 20, 20, 14, 34].forEach((w, idx) => {
    poolSheet.getColumn(idx + 1).width = w;
  });
  poolSheet.getColumn(3).numFmt = "@";
  poolSheet.getColumn(7).numFmt = "@";

  const buffer = await workbook.xlsx.writeBuffer();
  const fileName = `employee-it-assets-${timestampPart(generatedAt)}.xlsx`;
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  saveAs(blob, fileName);
  return { fileName, count: employees.length };
}

export async function downloadEmployeeAssetsPdf({
  employees = [],
  poolAssets = [],
  summary = {},
  filters = {},
  language = "th",
}) {
  const [{ jsPDF }, autoTableModule, fontsModule] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
    import("../../assets/fonts/SarabunFonts"),
  ]);
  const autoTable = autoTableModule.default || autoTableModule;
  const { SarabunRegular, SarabunBold } = fontsModule;
  // Sarabun supports Thai + Latin; fallback to English labels for Korean UI.
  const copy = language === "th" ? COPY.th : COPY.en;
  const generatedAt = new Date();

  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  doc.addFileToVFS("Sarabun-Regular.ttf", SarabunRegular);
  doc.addFileToVFS("Sarabun-Bold.ttf", SarabunBold);
  doc.addFont("Sarabun-Regular.ttf", "Sarabun", "normal");
  doc.addFont("Sarabun-Bold.ttf", "Sarabun", "bold");
  doc.setFont("Sarabun", "normal");

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;

  // Header
  doc.setFillColor(23, 59, 128);
  doc.rect(0, 0, pageWidth, 18, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("Sarabun", "bold");
  doc.setFontSize(14);
  doc.text("TDK INDUSTRIAL · MANAGEMENT REPORTS (READ-ONLY)", margin, 8);
  doc.setFont("Sarabun", "normal");
  doc.setFontSize(10);
  doc.text(copy.pdfTitle, margin, 14);
  doc.setFontSize(8.5);
  doc.text(`${copy.generatedAt}: ${generatedAt.toLocaleString()}`, pageWidth - margin, 14, { align: "right" });

  // KPI summary row
  const kpiItems = [
    [copy.activeEmployees, summary.active || 0],
    [copy.withEquipment, summary.withAssets || 0],
    [copy.withoutEquipment, summary.withoutAssets || 0],
    [copy.assignedPc, summary.assignedPc || 0],
    [copy.assignedNotebook, summary.assignedNotebook || 0],
    [copy.assignedMonitor, summary.assignedMonitor || 0],
    [`${copy.sharedAssets}/${copy.locationAssets}/Stock`, `${summary.shared || 0}/${summary.location || 0}/${summary.stock || 0}`],
    [copy.unmatchedAssets, summary.unmatched || 0],
  ];
  const boxWidth = (pageWidth - margin * 2 - 14) / 8;
  kpiItems.forEach(([label, val], idx) => {
    const x = margin + idx * (boxWidth + 2);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(x, 22, boxWidth, 14, 1.5, 1.5, "FD");
    doc.setFont("Sarabun", "normal");
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text(String(label), x + 2, 26.5, { maxWidth: boxWidth - 4 });
    doc.setFont("Sarabun", "bold");
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(typeof val === "number" ? val.toLocaleString() : String(val), x + 2, 33);
  });

  // Active filters line
  const filterSummary = [
    filters.department && filters.department !== "all" ? `${copy.department}: ${filters.department}` : null,
    filters.location && filters.location !== "all" ? `${copy.location}: ${filters.location}` : null,
    filters.position && filters.position !== "all" ? `${copy.position}: ${filters.position}` : null,
    filters.search ? `${copy.search}: "${filters.search}"` : null,
  ].filter(Boolean).join("  |  ") || `${copy.filterContext}: ${copy.all}`;
  doc.setFont("Sarabun", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(filterSummary, margin, 41.5, { maxWidth: pageWidth - margin * 2 });

  const empRows = employees.map((emp, idx) => [
    idx + 1,
    asText(emp.employee_code),
    [asText(emp.full_name), asText(emp.english_name)].filter(Boolean).join("\n"),
    [asText(emp.department), asText(emp.position)].filter(Boolean).join(" · ") || "-",
    getEmployeeLocationText(emp) || "-",
    emp.assets?.length || 0,
    (emp.assets || []).map(formatAssetSummary).join("\n") || "-",
  ]);

  autoTable(doc, {
    startY: 44,
    margin: { left: margin, right: margin, bottom: 14 },
    head: [[
      copy.empColumns[0],
      copy.empColumns[1],
      copy.empColumns[2],
      `${copy.department} / ${copy.position}`,
      copy.location,
      copy.empColumns[8],
      copy.empColumns[10],
    ]],
    body: empRows,
    styles: {
      font: "Sarabun",
      fontSize: 8,
      cellPadding: 2,
      textColor: [15, 23, 42],
      valign: "top",
    },
    headStyles: {
      font: "Sarabun",
      fontStyle: "bold",
      fillColor: [43, 89, 176],
      textColor: [255, 255, 255],
      fontSize: 8.5,
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 10, halign: "center" },
      1: { cellWidth: 22, fontStyle: "bold" },
      2: { cellWidth: 42 },
      3: { cellWidth: 44 },
      4: { cellWidth: 28 },
      5: { cellWidth: 18, halign: "center" },
      6: { cellWidth: "auto" },
    },
  });

  if (poolAssets.length > 0) {
    doc.addPage();
    doc.setFont("Sarabun", "bold");
    doc.setFontSize(12);
    doc.setTextColor(23, 59, 128);
    doc.text(copy.pdfPoolTitle, margin, 16);

    autoTable(doc, {
      startY: 20,
      margin: { left: margin, right: margin, bottom: 14 },
      head: [[
        copy.poolColumns[0],
        copy.poolColumns[1],
        copy.poolColumns[2],
        copy.poolColumns[3],
        copy.poolColumns[4],
        copy.poolColumns[6],
        copy.poolColumns[7],
        copy.poolColumns[8],
        copy.poolColumns[9],
      ]],
      body: poolAssets.map((asset, idx) => [
        idx + 1,
        copy.groups[asset.pool_group] || asset.pool_group || "-",
        asText(asset.asset_tag),
        [asText(asset.asset_name), asText(asset.brand), asText(asset.model)].filter(Boolean).join(" "),
        asText(asset.asset_category) || "-",
        asText(asset.serial_number) || "-",
        asText(asset.location) || "-",
        asText(asset.status) || "-",
        [asText(asset.owner_employee_code), asText(asset.owner_name), asText(asset.notes)].filter(Boolean).join(" · ") || "-",
      ]),
      styles: { font: "Sarabun", fontSize: 8, cellPadding: 2, textColor: [15, 23, 42] },
      headStyles: { font: "Sarabun", fontStyle: "bold", fillColor: [43, 89, 176], textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        0: { cellWidth: 10, halign: "center" },
        1: { cellWidth: 32 },
        2: { cellWidth: 26, fontStyle: "bold" },
        5: { cellWidth: 30 },
      },
    });
  }

  const totalPages = doc.internal.getNumberOfPages();
  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);
    const pageHeight = doc.internal.pageSize.getHeight();
    doc.setFont("Sarabun", "normal");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text("TDK Industrial · Management Reports (Read-Only)", margin, pageHeight - 6);
    doc.text(`${copy.pdfPage} ${page} ${copy.pdfOf} ${totalPages}`, pageWidth - margin, pageHeight - 6, { align: "right" });
  }

  const fileName = `employee-it-assets-${timestampPart(generatedAt)}.pdf`;
  doc.save(fileName);
  return { fileName, count: employees.length };
}
