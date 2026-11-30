import { supabase } from "../../../lib/supabaseClient";
import { fetchProfilesWithCompatibility } from "../../../lib/profileSchemaCompat";
import { R2_FILE_SCOPES, uploadR2File } from "../../../services/ticketHistoryStorageService";

export const EMPLOYEE_DIRECTORY_BUCKET = "employee-directory-photos";

const cleanText = (value) => String(value ?? "").trim();

const VERIFIED_ASSET_EMPLOYEE_CODES = new Map([
  ["CPUTDK0008", ["0375", "0443"]],
  ["CPUTDK0009", ["4360"]],
  ["CPUTDK0048", ["4539"]],
  ["MTDK0048", ["4539"]],
  ["CPUTDK0054", ["4561"]],
  ["MTDK0108", ["4561"]],
  ["CPUTDK0039", ["4593"]],
  ["MTDK0043", ["4593"]],
  ["MTDK0032", ["4430"]],
  ["MTDK0041", ["4534"]],
]);

const MANUAL_REVIEW_ASSET_TAGS = new Set(["MTDK0103", "MTDK0044", "CPUTDK0031"]);

const ASSET_CATEGORY_KEYWORDS = {
  pc: [
    "pc",
    "desktop",
    "computer",
    "workstation",
    "all in one",
    "aoi",
    "คอม",
    "คอมพิวเตอร์",
    "เดสก์ท็อป",
    "เดสกทอป",
    "พีซี",
  ],
  notebook: [
    "notebook",
    "laptop",
    "macbook",
    "โน้ตบุ๊ก",
    "โน๊ตบุ๊ก",
    "โน้ตบุ๊ค",
    "โน๊ตบุ๊ค",
    "แล็ปท็อป",
    "แลปทอป",
  ],
  monitor: ["monitor", "display", "screen", "จอ", "จอมอนิเตอร์", "มอนิเตอร์", "moniter"],
  printer: ["printer", "print", "เครื่องพิมพ์", "พรินเตอร์", "ปริ้นเตอร์", "ปริ้น"],
};

export function detectCoreAssetCategory(asset) {
  const categorySource = cleanText(asset?.asset_category)
    .toLowerCase()
    .replace(/[_-]/g, " ")
    .replace(/\s+/g, " ");
  for (const [key, keywords] of Object.entries(ASSET_CATEGORY_KEYWORDS)) {
    if (categorySource && keywords.some((keyword) => categorySource.includes(keyword))) {
      return key;
    }
  }
  const detailSource = `${cleanText(asset?.asset_name)} ${cleanText(asset?.model)}`
    .toLowerCase()
    .replace(/[_-]/g, " ")
    .replace(/\s+/g, " ");
  for (const [key, keywords] of Object.entries(ASSET_CATEGORY_KEYWORDS)) {
    if (detailSource && keywords.some((keyword) => detailSource.includes(keyword))) {
      return key;
    }
  }
  return "other";
}

const normalizeHeader = (value) => cleanText(value)
  .toLowerCase()
  .replace(/[\s/-]+/g, "_")
  .replace(/[^a-z0-9_]/g, "");

export const normalizeEmployeeCode = (value) => cleanText(value).toUpperCase().replace(/\s+/g, "");

const employeeCodeKey = (value) => {
  const code = normalizeEmployeeCode(value);
  return /^\d+$/.test(code) ? code.replace(/^0+(?=\d)/, "") : code;
};

const normalizePersonName = (value) => cleanText(value)
  .normalize("NFKC")
  .toLowerCase()
  .replace(/^(นาย|นางสาว|นาง|mr\.?|mrs\.?|miss|ms\.?)\s*/i, "")
  .replace(/[^a-z0-9ก-๙]+/gi, "");

function extractEmployeeCodesFromAssetNotes(notes) {
  const matches = cleanText(notes).matchAll(
    /\bEMP(?:LOYEE)?[\s.:#=/_-]*(?:NO|NUMBER|CODE)?[\s.:#=/_-]*(\d{1,8})\b/gi,
  );
  return [...new Set(
    [...matches].map((match) => normalizeEmployeeCode(match[1])).filter(Boolean),
  )];
}

export function resolveAssetEmployee(asset, employees = []) {
  if (!asset || !Array.isArray(employees) || employees.length === 0) return null;

  const byCode = new Map(
    employees
      .map((employee) => [employeeCodeKey(employee?.employee_code), employee])
      .filter(([code]) => Boolean(code)),
  );
  const ownerCode = employeeCodeKey(asset.owner_employee_code);
  if (ownerCode && byCode.has(ownerCode)) {
    return { employee: byCode.get(ownerCode), matchMethod: "employee_code", isPersisted: true };
  }

  const noteMatches = extractEmployeeCodesFromAssetNotes(asset.notes)
    .map((code) => byCode.get(employeeCodeKey(code)))
    .filter(Boolean);
  const uniqueNoteMatches = [...new Map(noteMatches.map((employee) => [employee.id, employee])).values()];
  if (uniqueNoteMatches.length === 1) {
    return { employee: uniqueNoteMatches[0], matchMethod: "asset_note", isPersisted: false };
  }

  const candidateNames = [asset.owner_name, asset.asset_name]
    .map(normalizePersonName)
    .filter(Boolean);
  for (const candidateName of candidateNames) {
    const nameMatches = employees.filter((employee) => (
      [employee.full_name, employee.english_name]
        .map(normalizePersonName)
        .filter(Boolean)
        .includes(candidateName)
    ));
    if (nameMatches.length === 1) {
      return { employee: nameMatches[0], matchMethod: "unique_name", isPersisted: false };
    }
  }

  return null;
}

const normalizeDepartment = (value) => cleanText(value)
  .replace(/\s+/g, " ")
  .toUpperCase();

const toIsoDate = (value, textValue = "") => {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  const text = cleanText(textValue || value);
  if (!text) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const match = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  return match ? `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}` : "";
};

const mimeTypeForExtension = (extension) => {
  if (extension === "png") return "image/png";
  if (extension === "webp") return "image/webp";
  return "image/jpeg";
};

const safePhotoExtension = (extension) => {
  const normalized = cleanText(extension).toLowerCase().replace("jpg", "jpeg");
  return ["jpeg", "png", "webp"].includes(normalized) ? normalized : "jpeg";
};

function buildHeaderMap(worksheet) {
  const headers = new Map();
  worksheet.getRow(1).eachCell({ includeEmpty: true }, (cell, columnNumber) => {
    const header = normalizeHeader(cell.text || cell.value);
    if (header) headers.set(header, columnNumber);
  });
  return headers;
}

function readCell(row, headers, key) {
  const columnNumber = headers.get(key);
  if (!columnNumber) return { value: "", text: "" };
  const cell = row.getCell(columnNumber);
  return { value: cell.value, text: cleanText(cell.text ?? cell.value) };
}

export async function parseEmployeeDirectoryWorkbook(file) {
  if (!file || !/\.xlsx$/i.test(file.name || "")) {
    throw new Error("กรุณาเลือกไฟล์รายชื่อพนักงาน .xlsx");
  }

  const excelJsModule = await import("exceljs");
  const ExcelJS = excelJsModule.default || excelJsModule;
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await file.arrayBuffer());
  const worksheet = workbook.worksheets[0];
  if (!worksheet) throw new Error("ไม่พบ Worksheet ในไฟล์รายชื่อพนักงาน");

  const headers = buildHeaderMap(worksheet);
  const requiredHeaders = ["emp_code", "full_name", "department", "position", "employment_type", "status"];
  const missingHeaders = requiredHeaders.filter((header) => !headers.has(header));
  if (missingHeaders.length) {
    throw new Error(`ไฟล์ HR ขาดคอลัมน์ ${missingHeaders.join(", ")}`);
  }

  const rowPhotos = new Map();
  for (const image of worksheet.getImages()) {
    const nativeRow = Number(image?.range?.tl?.nativeRow);
    const media = workbook.model.media?.[image.imageId];
    if (!Number.isInteger(nativeRow) || !media?.buffer) continue;
    const extension = safePhotoExtension(media.extension);
    rowPhotos.set(nativeRow + 1, {
      blob: new Blob([media.buffer], { type: mimeTypeForExtension(extension) }),
      extension,
    });
  }

  const employees = [];
  const photos = new Map();
  const seenCodes = new Set();

  for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber += 1) {
    const row = worksheet.getRow(rowNumber);
    const employeeCode = normalizeEmployeeCode(readCell(row, headers, "emp_code").text);
    const fullName = readCell(row, headers, "full_name").text.replace(/\s+/g, " ");
    if (!employeeCode && !fullName) continue;
    if (!employeeCode || !fullName) throw new Error(`แถว ${rowNumber}: ต้องมี emp_code และ full_name`);
    if (seenCodes.has(employeeCode)) throw new Error(`แถว ${rowNumber}: รหัสพนักงาน ${employeeCode} ซ้ำในไฟล์`);
    seenCodes.add(employeeCode);

    const startDate = readCell(row, headers, "start_date");
    const endDate = readCell(row, headers, "end_date");
    const employee = {
      employee_code: employeeCode,
      full_name: fullName,
      english_name: readCell(row, headers, "english_name").text.replace(/\s+/g, " "),
      department: normalizeDepartment(readCell(row, headers, "department").text),
      line_production: cleanText(readCell(row, headers, "line_production").text),
      work_shift: cleanText(readCell(row, headers, "work_shift").text),
      position: cleanText(readCell(row, headers, "position").text),
      employment_type: cleanText(readCell(row, headers, "employment_type").text),
      employment_status: cleanText(readCell(row, headers, "status").text) || "Active",
      start_date: toIsoDate(startDate.value, startDate.text),
      end_date: toIsoDate(endDate.value, endDate.text),
      source_file: file.name,
      source_row: rowNumber,
    };
    employees.push(employee);
    if (rowPhotos.has(rowNumber)) photos.set(employeeCode, rowPhotos.get(rowNumber));
  }

  if (!employees.length) throw new Error("ไม่พบรายชื่อพนักงานในไฟล์");
  return { employees, photos, fileName: file.name };
}

async function uploadEmployeePhotos(photos, onProgress) {
  const entries = [...photos.entries()];
  const uploaded = new Map();
  const failures = [];
  let completed = 0;
  let cursor = 0;

  const worker = async () => {
    while (cursor < entries.length) {
      const index = cursor;
      cursor += 1;
      const [employeeCode, photo] = entries[index];
      try {
        const file = new File([photo.blob], `${employeeCode}.${photo.extension}`, {
          type: mimeTypeForExtension(photo.extension),
        });
        const result = await uploadR2File({
          scope: R2_FILE_SCOPES.EMPLOYEE_PHOTOS,
          recordKey: employeeCode,
          kind: "directory",
          file,
        });
        uploaded.set(employeeCode, result.permanentUrl);
      } catch (error) {
        failures.push({ employeeCode, message: error?.message || String(error) });
      }
      completed += 1;
      onProgress?.({ stage: "photos", completed, total: entries.length });
    }
  };

  await Promise.all(Array.from({ length: Math.min(6, entries.length) }, () => worker()));
  return { uploaded, failures };
}

export async function importEmployeeDirectoryWorkbook(file, onProgress, parsedWorkbook = null) {
  onProgress?.({ stage: "parsing", completed: 0, total: 1 });
  const parsed = parsedWorkbook || await parseEmployeeDirectoryWorkbook(file);
  onProgress?.({ stage: "parsed", completed: parsed.employees.length, total: parsed.employees.length });

  const photoResult = await uploadEmployeePhotos(parsed.photos, onProgress);
  const rows = parsed.employees.map((employee) => ({
    ...employee,
    photo_path: photoResult.uploaded.get(employee.employee_code) || null,
  }));

  onProgress?.({ stage: "saving", completed: 0, total: rows.length });
  const { data, error } = await supabase.rpc("import_employee_directory", {
    p_rows: rows,
    p_source_file: parsed.fileName,
  });
  if (error) throw error;
  onProgress?.({ stage: "complete", completed: rows.length, total: rows.length });

  return {
    ...(data || {}),
    parsedCount: rows.length,
    embeddedPhotoCount: parsed.photos.size,
    uploadedPhotoCount: photoResult.uploaded.size,
    photoFailures: photoResult.failures,
  };
}

async function fetchAllRows(table, select, orderBy) {
  const pageSize = 1000;
  const rows = [];
  for (let from = 0; ; from += pageSize) {
    let query = supabase.from(table).select(select).range(from, from + pageSize - 1);
    if (orderBy) query = query.order(orderBy, { ascending: true });
    const { data, error } = await query;
    if (error) throw error;
    const page = Array.isArray(data) ? data : [];
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

async function addSignedPhotoUrls(employees) {
  const directUrls = new Set(
    employees
      .map((employee) => cleanText(employee.photo_path))
      .filter((value) => /^https?:\/\//i.test(value)),
  );
  const paths = [...new Set(
    employees
      .map((employee) => cleanText(employee.photo_path))
      .filter((value) => value && !directUrls.has(value)),
  )];
  const signedByPath = new Map();
  for (let index = 0; index < paths.length; index += 100) {
    const batch = paths.slice(index, index + 100);
    const { data, error } = await supabase.storage
      .from(EMPLOYEE_DIRECTORY_BUCKET)
      .createSignedUrls(batch, 60 * 60);
    if (error) throw error;
    (data || []).forEach((item, itemIndex) => {
      if (item?.signedUrl) signedByPath.set(batch[itemIndex], item.signedUrl);
    });
  }
  return employees.map((employee) => ({
    ...employee,
    photo_url: directUrls.has(cleanText(employee.photo_path))
      ? cleanText(employee.photo_path)
      : signedByPath.get(cleanText(employee.photo_path)) || "",
  }));
}

async function fetchProfilePhotoDirectory() {
  const { data, error } = await fetchProfilesWithCompatibility(supabase, {
    columns: ["employee_code", "full_name", "avatar_url", "id_card_url", "is_active"],
    orderBy: "full_name",
    ascending: true,
  });
  if (error) {
    console.warn("Load profile photos for employee directory warning:", error);
    return [];
  }
  return Array.isArray(data) ? data : [];
}

function applyProfilePhotos(employees, profiles) {
  const profileByCode = new Map();
  profiles.forEach((profile) => {
    const codeKey = employeeCodeKey(profile.employee_code);
    const avatarUrl = cleanText(profile.avatar_url || profile.id_card_url);
    if (codeKey && avatarUrl && !profileByCode.has(codeKey)) profileByCode.set(codeKey, avatarUrl);
  });

  return employees.map((employee) => {
    const profilePhotoUrl = profileByCode.get(employeeCodeKey(employee.employee_code)) || "";
    return {
      ...employee,
      hr_photo_url: employee.photo_url || "",
      profile_photo_url: profilePhotoUrl,
      photo_url: profilePhotoUrl || employee.photo_url || "",
      photo_source: profilePhotoUrl ? "profile" : employee.photo_url ? "hr_excel" : "",
    };
  });
}

function joinEmployeesWithAssets(employees, assets) {
  const byCode = new Map();
  const nameGroups = new Map();

  employees.forEach((employee) => {
    byCode.set(employeeCodeKey(employee.employee_code), employee);
    [employee.full_name, employee.english_name].forEach((name) => {
      const nameKey = normalizePersonName(name);
      if (!nameKey) return;
      const group = nameGroups.get(nameKey) || [];
      if (!group.some((item) => item.id === employee.id)) group.push(employee);
      nameGroups.set(nameKey, group);
    });
  });

  const assetsByEmployeeId = new Map(employees.map((employee) => [employee.id, []]));
  const unmatchedAssets = [];
  const sharedAssets = [];
  const locationAssets = [];
  const stockAssets = [];
  const unassignedAssets = [];

  assets.forEach((asset) => {
    const assetTag = normalizeEmployeeCode(asset.asset_tag);
    const assignmentType = cleanText(asset.assignment_type).toLowerCase();
    if (assignmentType === "shared") {
      sharedAssets.push({ ...asset, pool_group: "shared" });
      return;
    }
    if (assignmentType === "location") {
      locationAssets.push({ ...asset, pool_group: "location" });
      return;
    }
    if (assignmentType === "stock") {
      stockAssets.push({ ...asset, pool_group: "stock" });
      return;
    }
    if (assignmentType && assignmentType !== "employee") {
      unassignedAssets.push({ ...asset, pool_group: assignmentType });
      return;
    }
    if (MANUAL_REVIEW_ASSET_TAGS.has(assetTag)) {
      unmatchedAssets.push({ ...asset, match_issue: "manual_review", pool_group: "unmatched" });
      return;
    }

    const verifiedCodes = VERIFIED_ASSET_EMPLOYEE_CODES.get(assetTag) || [];
    const ownerCode = normalizeEmployeeCode(asset.owner_employee_code);
    const noteCodes = extractEmployeeCodesFromAssetNotes(asset.notes);
    const validNoteCodes = noteCodes.filter((code) => byCode.has(employeeCodeKey(code)));
    // A manager-updated owner code is authoritative. EmpNo in legacy notes is
    // still used as a fallback for assets that have not been normalized yet.
    const candidateCodes = ownerCode
      ? [ownerCode]
      : verifiedCodes.length
        ? verifiedCodes
        : validNoteCodes.length
          ? validNoteCodes
          : [];
    const codeMatches = [...new Map(candidateCodes
      .map((code) => byCode.get(employeeCodeKey(code)))
      .filter(Boolean)
      .map((employee) => [employee.id, employee])).values()];
    const nameMatches = nameGroups.get(normalizePersonName(asset.owner_name)) || [];
    const matchedEmployees = codeMatches.length ? codeMatches : nameMatches.length === 1 ? nameMatches : [];

    if (!matchedEmployees.length) {
      if (cleanText(asset.owner_employee_code) || cleanText(asset.owner_name) || assignmentType === "employee") {
        unmatchedAssets.push({ ...asset, pool_group: "unmatched" });
      } else {
        const assetStatus = cleanText(asset.status).toLowerCase();
        if (["spare", "available", "stock", "ready"].includes(assetStatus)) {
          stockAssets.push({ ...asset, pool_group: "stock" });
        } else if (cleanText(asset.location)) {
          locationAssets.push({ ...asset, pool_group: "location" });
        } else {
          unassignedAssets.push({ ...asset, pool_group: "unassigned" });
        }
      }
      return;
    }

    matchedEmployees.forEach((employee) => {
      assetsByEmployeeId.get(employee.id)?.push({
        ...asset,
        resolved_employee_code: employee.employee_code,
        resolved_owner_name: employee.full_name,
        match_method: ownerCode
          ? "employee_code"
          : verifiedCodes.length
          ? verifiedCodes.length > 1 ? "verified_shared" : "verified_override"
          : codeMatches.length ? "asset_note"
            : "unique_name",
      });
    });
  });

  return {
    employees: employees.map((employee) => ({
      ...employee,
      assets: (assetsByEmployeeId.get(employee.id) || []).sort((a, b) => cleanText(a.asset_tag).localeCompare(cleanText(b.asset_tag))),
    })),
    unmatchedAssets,
    sharedAssets,
    locationAssets,
    stockAssets,
    unassignedAssets,
    allAssets: assets,
  };
}

async function fetchDirectoryAssets() {
  const withAssignmentType = "id, asset_tag, asset_name, asset_category, brand, model, serial_number, status, assignment_type, location, factory, building, floor, room, department, owner_name, owner_employee_code, notes, last_verified_at, updated_at, it_asset_attachments(file_url)";
  try {
    return await fetchAllRows("it_assets", withAssignmentType, "asset_tag");
  } catch (error) {
    const code = String(error?.code || "").toUpperCase();
    const message = `${error?.message || ""} ${error?.details || ""}`.toLowerCase();
    if (["42703", "PGRST204"].includes(code) || message.includes("assignment_type")) {
      const withoutAssignmentType = withAssignmentType.replace("assignment_type, ", "");
      return fetchAllRows("it_assets", withoutAssignmentType, "asset_tag");
    }
    throw error;
  }
}

export async function fetchEmployeeAssetDirectory() {
  const [employeeRows, assets, profiles] = await Promise.all([
    fetchAllRows("employee_directory", "*", "employee_code"),
    fetchDirectoryAssets(),
    fetchProfilePhotoDirectory(),
  ]);
  const employeesWithHrPhotos = await addSignedPhotoUrls(employeeRows);
  const employees = applyProfilePhotos(employeesWithHrPhotos, profiles);
  return joinEmployeesWithAssets(employees, assets);
}

export async function manageEmployeeLifecycle(employeeId, action, payload = {}) {
  const { data, error } = await supabase.rpc("manage_employee_lifecycle", {
    p_employee_id: employeeId || null,
    p_action: action,
    p_payload: payload,
  });
  if (error) throw error;
  return data || {};
}

export async function fetchActiveEmployeeDirectoryOptions() {
  const { data, error } = await supabase
    .from("employee_directory")
    .select("id, employee_code, full_name, english_name, department, position, work_location, employment_status, photo_path")
    .ilike("employment_status", "active")
    .order("employee_code", { ascending: true });
  if (error) throw error;
  const employees = Array.isArray(data) ? data : [];
  let employeesWithHrPhotos = employees.map((employee) => ({
    ...employee,
    photo_url: /^https?:\/\//i.test(cleanText(employee.photo_path)) ? cleanText(employee.photo_path) : "",
  }));
  try {
    employeesWithHrPhotos = await addSignedPhotoUrls(employees);
  } catch (photoError) {
    console.warn("Load HR employee photos for asset assignment warning:", photoError);
  }
  const profiles = await fetchProfilePhotoDirectory();
  return applyProfilePhotos(employeesWithHrPhotos, profiles);
}

export async function fetchAssignableItAssets() {
  const { data, error } = await supabase
    .from("it_assets")
    .select("id, asset_tag, asset_name, asset_category, brand, model, serial_number, status, assignment_type, location, department, owner_name, owner_employee_code")
    .order("asset_tag", { ascending: true });
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

export async function setItAssetAssignment(assetId, assignmentType, employeeId = null) {
  const { data, error } = await supabase.rpc("set_it_asset_assignment", {
    p_asset_id: assetId,
    p_assignment_type: assignmentType,
    p_employee_id: employeeId,
  });
  if (error) throw error;
  return data;
}

export async function fetchEmployeeLifecycleEvents(employeeId) {
  if (!employeeId) return [];
  const { data, error } = await supabase
    .from("employee_directory_events")
    .select("id, employee_id, event_type, effective_date, from_data, to_data, asset_ids, related_employee_id, notes, created_at")
    .eq("employee_id", employeeId)
    .order("effective_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

export async function checkEmployeeLifecycleSchema() {
  const { error } = await supabase
    .from("employee_directory_events")
    .select("id")
    .limit(1);
  if (!error) return true;
  if (isEmployeeDirectorySchemaError(error)) return false;
  throw error;
}

export async function checkAssetAssignmentSchema() {
  const { error } = await supabase
    .from("it_assets")
    .select("assignment_type")
    .limit(1);
  if (!error) return true;
  const code = String(error?.code || "").toUpperCase();
  if (["42703", "PGRST204", "PGRST205"].includes(code)) return false;
  throw error;
}

export function isEmployeeDirectorySchemaError(error) {
  const code = String(error?.code || "").toUpperCase();
  const message = `${error?.message || ""} ${error?.details || ""}`.toLowerCase();
  return ["42P01", "42703", "42883", "PGRST202", "PGRST204", "PGRST205"].includes(code)
    || message.includes("employee_directory")
    || message.includes("import_employee_directory")
    || message.includes("manage_employee_lifecycle")
    || message.includes("set_it_asset_assignment");
}
