import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRightLeft,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  HardDrive,
  Laptop,
  MapPin,
  Monitor,
  Plus,
  RefreshCw,
  Search,
  Upload,
  UserRound,
  UserRoundPlus,
  UserRoundX,
  UsersRound,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  fetchEmployeeAssetDirectory,
  fetchEmployeeLifecycleEvents,
  checkEmployeeLifecycleSchema,
  checkAssetAssignmentSchema,
  fetchAssignableItAssets,
  importEmployeeDirectoryWorkbook,
  isEmployeeDirectorySchemaError,
  manageEmployeeLifecycle,
  setItAssetAssignment,
  parseEmployeeDirectoryWorkbook,
} from "../services/employeeAssetDirectoryService";

const PAGE_SIZE = 50;
const cleanText = (value) => String(value ?? "").trim();

const ASSET_STATUS_LABELS = {
  in_use: "ใช้งาน",
  assigned: "มอบหมายแล้ว",
  spare: "สำรอง",
  available: "พร้อมใช้งาน",
  repair: "ส่งซ่อม",
  broken: "ชำรุด",
  lost: "สูญหาย",
  retired: "จำหน่าย",
};

function assetIcon(category, size = 20) {
  const value = cleanText(category).toLowerCase();
  if (/monitor|จอ/.test(value)) return <Monitor size={size} />;
  if (/notebook|laptop/.test(value)) return <Laptop size={size} />;
  return <HardDrive size={size} />;
}

function EmployeeAvatar({ employee, className = "h-14 w-14", textClassName = "text-lg" }) {
  if (employee.photo_url) {
    return <img src={employee.photo_url} alt={employee.full_name} title={employee.photo_source === "profile" ? "รูปจากโปรไฟล์จัดการสิทธิ์" : "รูปจากไฟล์ HR"} className={`${className} rounded-xl border border-slate-200 object-cover`} />;
  }
  const initials = cleanText(employee.full_name).replace(/^(นาย|นางสาว|นาง)\s*/, "").slice(0, 1) || "?";
  return (
    <span className={`${className} ${textClassName} flex shrink-0 items-center justify-center rounded-xl bg-blue-100 font-black text-blue-700`}>
      {initials}
    </span>
  );
}

const LIFECYCLE_ACTIONS = {
  transfer: {
    title: "ย้ายแผนก / ตำแหน่ง / สถานที่",
    description: "อัปเดตข้อมูลพนักงาน และเลือกซิงก์สถานที่ของอุปกรณ์ที่ใช้งานอยู่ได้",
    icon: ArrowRightLeft,
  },
  resignation: {
    title: "บันทึกพนักงานลาออก",
    description: "เปลี่ยนสถานะเป็น Inactive และเลือกคืนอุปกรณ์เข้าส่วนกลางได้",
    icon: UserRoundX,
  },
  replacement: {
    title: "เพิ่มคนใหม่มาแทน",
    description: "สร้างข้อมูลพนักงานคนใหม่ ปิดสถานะคนเดิม และโอนอุปกรณ์ที่เลือกให้ในรายการเดียว",
    icon: UserRoundPlus,
  },
};

const todayIso = () => {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
};

function EmployeeLifecycleModal({ employee, action, onClose, onSaved }) {
  const meta = LIFECYCLE_ACTIONS[action];
  const [saving, setSaving] = useState(false);
  const [selectedAssetIds, setSelectedAssetIds] = useState(() => employee.assets.map((asset) => asset.id));
  const [form, setForm] = useState(() => ({
    effective_date: todayIso(),
    department: employee.department || "",
    position: employee.position || "",
    line_production: employee.line_production || "",
    work_shift: employee.work_shift || "",
    work_location: employee.work_location || employee.assets[0]?.location || "",
    sync_assets: true,
    asset_action: employee.assets.length ? "release" : "keep",
    employee_code: "",
    full_name: "",
    english_name: "",
    employment_type: employee.employment_type || "",
    start_date: todayIso(),
    notes: "",
  }));

  if (!meta) return null;
  const ActionIcon = meta.icon;
  const setField = (key, value) => setForm((previous) => ({ ...previous, [key]: value }));
  const allSelected = employee.assets.length > 0 && selectedAssetIds.length === employee.assets.length;
  const showAssetPicker = employee.assets.length > 0
    && (action === "replacement" || (action === "resignation" && form.asset_action === "release") || (action === "transfer" && form.sync_assets));

  const toggleAllAssets = () => setSelectedAssetIds(allSelected ? [] : employee.assets.map((asset) => asset.id));
  const toggleAsset = (assetId) => setSelectedAssetIds((previous) => (
    previous.includes(assetId) ? previous.filter((id) => id !== assetId) : [...previous, assetId]
  ));

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (action === "replacement" && (!cleanText(form.employee_code) || !cleanText(form.full_name))) {
      toast.error("กรุณากรอกรหัสและชื่อพนักงานคนใหม่");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        employee_code: cleanText(form.employee_code).toUpperCase(),
        asset_ids: showAssetPicker ? selectedAssetIds : [],
      };
      const result = await manageEmployeeLifecycle(employee.id, action, payload);
      toast.success(action === "transfer" ? "บันทึกการย้ายเรียบร้อย" : action === "resignation" ? "บันทึกการลาออกเรียบร้อย" : "เพิ่มผู้รับช่วงและโอนอุปกรณ์เรียบร้อย");
      await onSaved?.(result);
    } catch (error) {
      console.error("Manage employee lifecycle error:", error);
      toast.error(error?.message || "บันทึกการเปลี่ยนแปลงพนักงานไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  };

  const inputClass = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
  const labelClass = "space-y-1.5 text-sm font-bold text-slate-700";

  return (
    <div className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/70 p-2.5 backdrop-blur-sm sm:p-4">
      <form onSubmit={handleSubmit} className="flex max-h-[calc(100dvh-1.25rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:max-h-[94vh]">
        <header className="flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3.5 sm:gap-4 sm:px-5 sm:py-4">
          <div className="flex gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><ActionIcon size={22} /></span>
            <div><h2 className="text-base font-black text-slate-950 sm:text-lg">{meta.title}</h2><p className="mt-1 line-clamp-2 text-xs text-slate-500 sm:text-sm">{meta.description}</p></div>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl p-2 text-slate-400 hover:bg-slate-200"><X size={20} /></button>
        </header>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
          <section className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <EmployeeAvatar employee={employee} className="h-12 w-12" />
            <div><p className="font-black text-slate-950">{employee.full_name}</p><p className="text-xs text-slate-500">{employee.employee_code} · {employee.department || "ไม่ระบุแผนก"}</p></div>
          </section>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}><span>วันที่มีผล</span><input type="date" required value={form.effective_date} onChange={(event) => setField("effective_date", event.target.value)} className={inputClass} /></label>

            {action === "transfer" ? (
              <>
                <label className={labelClass}><span>แผนกใหม่</span><input value={form.department} onChange={(event) => setField("department", event.target.value)} className={inputClass} /></label>
                <label className={labelClass}><span>ตำแหน่งใหม่</span><input value={form.position} onChange={(event) => setField("position", event.target.value)} className={inputClass} /></label>
                <label className={labelClass}><span>สายการผลิต</span><input value={form.line_production} onChange={(event) => setField("line_production", event.target.value)} className={inputClass} /></label>
                <label className={labelClass}><span>กะทำงาน</span><input value={form.work_shift} onChange={(event) => setField("work_shift", event.target.value)} className={inputClass} /></label>
                <label className={labelClass}><span>สถานที่ทำงานใหม่</span><input value={form.work_location} onChange={(event) => setField("work_location", event.target.value)} className={inputClass} /></label>
                <label className="flex items-center gap-2 self-end rounded-xl border border-blue-200 bg-blue-50 px-3 py-3 text-sm font-bold text-blue-800"><input type="checkbox" checked={form.sync_assets} onChange={(event) => setField("sync_assets", event.target.checked)} className="h-4 w-4" />ซิงก์แผนกและสถานที่ไปยังอุปกรณ์ที่เลือก</label>
              </>
            ) : null}

            {action === "resignation" ? (
              <label className={labelClass}><span>จัดการอุปกรณ์</span><select value={form.asset_action} onChange={(event) => setField("asset_action", event.target.value)} className={inputClass}><option value="release">คืนอุปกรณ์เข้าส่วนกลาง</option><option value="keep">คงข้อมูลผู้ถือครองไว้เพื่อตรวจสอบภายหลัง</option></select></label>
            ) : null}

            {action === "replacement" ? (
              <>
                <label className={labelClass}><span>รหัสพนักงานใหม่ *</span><input required value={form.employee_code} onChange={(event) => setField("employee_code", event.target.value)} className={inputClass} /></label>
                <label className={labelClass}><span>ชื่อ-นามสกุล *</span><input required value={form.full_name} onChange={(event) => setField("full_name", event.target.value)} className={inputClass} /></label>
                <label className={labelClass}><span>ชื่อภาษาอังกฤษ</span><input value={form.english_name} onChange={(event) => setField("english_name", event.target.value)} className={inputClass} /></label>
                <label className={labelClass}><span>วันที่เริ่มงาน</span><input type="date" value={form.start_date} onChange={(event) => setField("start_date", event.target.value)} className={inputClass} /></label>
                <label className={labelClass}><span>แผนก</span><input value={form.department} onChange={(event) => setField("department", event.target.value)} className={inputClass} /></label>
                <label className={labelClass}><span>ตำแหน่ง</span><input value={form.position} onChange={(event) => setField("position", event.target.value)} className={inputClass} /></label>
                <label className={labelClass}><span>ประเภทพนักงาน</span><input value={form.employment_type} onChange={(event) => setField("employment_type", event.target.value)} className={inputClass} /></label>
                <label className={labelClass}><span>สถานที่ทำงาน</span><input value={form.work_location} onChange={(event) => setField("work_location", event.target.value)} className={inputClass} /></label>
              </>
            ) : null}
          </div>

          {showAssetPicker ? (
            <section className="rounded-2xl border border-slate-200">
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3"><div><h3 className="font-black text-slate-900">เลือกอุปกรณ์</h3><p className="text-xs text-slate-500">เลือกแล้ว {selectedAssetIds.length} จาก {employee.assets.length} รายการ</p></div><button type="button" onClick={toggleAllAssets} className="rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-bold text-blue-700">{allSelected ? "ยกเลิกทั้งหมด" : "เลือกทั้งหมด"}</button></div>
              <div className="max-h-52 divide-y divide-slate-100 overflow-y-auto">
                {employee.assets.map((asset) => <label key={asset.id} className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-blue-50/40"><input type="checkbox" checked={selectedAssetIds.includes(asset.id)} onChange={() => toggleAsset(asset.id)} className="h-4 w-4 rounded border-slate-300 text-blue-600" /><span className="text-blue-700">{assetIcon(asset.asset_category, 18)}</span><span className="min-w-0 flex-1"><strong className="block text-sm text-slate-900">{asset.asset_tag}</strong><span className="block truncate text-xs text-slate-500">{asset.asset_name} · {asset.location || "ไม่ระบุสถานที่"}</span></span></label>)}
              </div>
            </section>
          ) : null}

          <label className={labelClass}><span>หมายเหตุ / เลขเอกสารอ้างอิง</span><textarea rows="3" value={form.notes} onChange={(event) => setField("notes", event.target.value)} className={`${inputClass} resize-none`} /></label>
        </div>

        <footer className="grid grid-cols-2 gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:flex sm:justify-end sm:px-5 sm:py-4"><button type="button" onClick={onClose} className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700">ยกเลิก</button><button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-black text-white hover:bg-blue-700 disabled:opacity-50 sm:px-5">{saving ? <RefreshCw size={17} className="animate-spin" /> : <CheckCircle2 size={17} />}ยืนยันบันทึก</button></footer>
      </form>
    </div>
  );
}

function AssetAssignmentModal({ employee, onClose, onSaved }) {
  const [assets, setAssets] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");

  useEffect(() => {
    let active = true;
    fetchAssignableItAssets()
      .then((rows) => { if (active) setAssets(rows); })
      .catch((error) => toast.error(error?.message || "โหลดรายการอุปกรณ์ไม่สำเร็จ"))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const filteredAssets = useMemo(() => {
    const query = cleanText(search).toLowerCase();
    return assets.filter((asset) => {
      if (cleanText(asset.owner_employee_code).toUpperCase() === cleanText(employee.employee_code).toUpperCase()) return false;
      if (["retired", "lost"].includes(cleanText(asset.status).toLowerCase())) return false;
      return !query || [asset.asset_tag, asset.asset_name, asset.serial_number, asset.location, asset.owner_name]
        .some((value) => cleanText(value).toLowerCase().includes(query));
    }).slice(0, 100);
  }, [assets, employee.employee_code, search]);

  const handleAssign = async (asset) => {
    const transferring = cleanText(asset.owner_employee_code) || asset.assignment_type === "employee";
    if (transferring && !window.confirm(`โอน ${asset.asset_tag} จาก ${asset.owner_name || "ผู้ใช้งานเดิม"} ให้ ${employee.full_name}?`)) return;
    setSavingId(asset.id);
    try {
      await setItAssetAssignment(asset.id, "employee", employee.id);
      toast.success(`${transferring ? "โอน" : "มอบหมาย"} ${asset.asset_tag} ให้ ${employee.full_name} แล้ว`);
      await onSaved?.();
    } catch (error) {
      console.error("Assign asset to employee error:", error);
      toast.error(error?.message || "มอบหมายอุปกรณ์ไม่สำเร็จ");
    } finally {
      setSavingId("");
    }
  };

  const typeLabels = { employee: "พนักงาน", shared: "ใช้ร่วมกัน", location: "ประจำสถานที่", stock: "Stock" };

  return (
    <div className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/70 p-2.5 backdrop-blur-sm sm:p-4">
      <div className="flex max-h-[calc(100dvh-1.25rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:max-h-[92vh]">
        <header className="flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3.5 sm:gap-4 sm:px-5 sm:py-4"><div className="min-w-0"><h2 className="text-base font-black text-slate-950 sm:text-lg">มอบหมาย / โอนอุปกรณ์</h2><p className="mt-1 truncate text-xs text-slate-500 sm:text-sm">เลือกอุปกรณ์ให้ {employee.full_name} ({employee.employee_code})</p></div><button type="button" onClick={onClose} className="shrink-0 rounded-xl p-2 text-slate-400 hover:bg-slate-200"><X size={20} /></button></header>
        <div className="border-b border-slate-200 p-4"><label className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3"><Search size={17} className="text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ค้นหา Asset Code, Serial, ชื่ออุปกรณ์ หรือสถานที่..." className="min-w-0 flex-1 py-2.5 text-sm outline-none" /></label></div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {loading ? <div className="py-16 text-center text-slate-500"><RefreshCw className="mx-auto mb-2 animate-spin" />กำลังโหลดอุปกรณ์...</div> : filteredAssets.length ? <div className="space-y-2">{filteredAssets.map((asset) => {
            const transferring = cleanText(asset.owner_employee_code) || asset.assignment_type === "employee";
            return <article key={asset.id} className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:flex-row sm:items-center"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">{assetIcon(asset.asset_category, 20)}</span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><strong className="text-sm text-slate-950">{asset.asset_tag}</strong><span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">{typeLabels[asset.assignment_type] || "ยังไม่จัดประเภท"}</span></div><p className="truncate text-xs font-semibold text-slate-700">{asset.asset_name}</p><p className="mt-1 truncate text-xs text-slate-500">{asset.location || "ไม่ระบุสถานที่"}{asset.owner_name ? ` · ผู้ใช้เดิม ${asset.owner_name}` : ""}</p></div><button type="button" disabled={savingId === asset.id} onClick={() => void handleAssign(asset)} className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-black text-white disabled:opacity-50 ${transferring ? "bg-amber-600 hover:bg-amber-700" : "bg-blue-600 hover:bg-blue-700"}`}>{savingId === asset.id ? <RefreshCw size={15} className="animate-spin" /> : <ArrowRightLeft size={15} />}{transferring ? "โอนอุปกรณ์" : "มอบหมาย"}</button></article>;
          })}</div> : <div className="py-16 text-center text-slate-400"><HardDrive className="mx-auto mb-2" size={34} />ไม่พบอุปกรณ์ตามคำค้นหา</div>}
        </div>
      </div>
    </div>
  );
}

function DetailModal({ employee, onClose, navigate, onChanged, lifecycleReady, assignmentReady }) {
  const [lifecycleAction, setLifecycleAction] = useState("");
  const [assetAssignmentOpen, setAssetAssignmentOpen] = useState(false);
  const [events, setEvents] = useState([]);

  useEffect(() => {
    let active = true;
    if (!lifecycleReady) return undefined;
    fetchEmployeeLifecycleEvents(employee.id)
      .then((rows) => { if (active) setEvents(rows); })
      .catch((error) => console.warn("Load employee lifecycle events warning:", error));
    return () => { active = false; };
  }, [employee.id, lifecycleReady]);

  const eventLabels = {
    new_hire: "เริ่มงาน / เพิ่มพนักงาน",
    transfer: "ย้ายแผนก ตำแหน่ง หรือสถานที่",
    resignation: "ลาออก",
    replacement: "มีพนักงานใหม่มารับช่วง",
    reactivation: "กลับเข้าทำงาน",
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/65 p-2.5 backdrop-blur-sm sm:p-4">
      <div className="flex max-h-[calc(100dvh-1.25rem)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:max-h-[94vh]">
        <header className="flex items-start justify-between gap-2.5 border-b border-slate-200 bg-slate-50 px-4 py-3.5 sm:gap-4 sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <EmployeeAvatar employee={employee} className="h-14 w-14 sm:h-20 sm:w-20" textClassName="text-lg sm:text-2xl" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="max-w-full truncate text-base font-black text-slate-950 sm:text-xl">{employee.full_name}</h2>
                <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-black text-blue-700">{employee.employee_code}</span>
                <span className={`rounded-full px-2.5 py-1 text-xs font-black ${cleanText(employee.employment_status).toLowerCase() === "active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-200 text-slate-600"}`}>{employee.employment_status || "Active"}</span>
              </div>
              <p className="mt-1 truncate text-xs font-semibold text-slate-600 sm:text-sm">{employee.position || "ไม่ระบุตำแหน่ง"}</p>
              <p className="mt-1 line-clamp-1 text-xs text-slate-500 sm:text-sm">{employee.department || "ไม่ระบุแผนก"} · {employee.employment_type || "ไม่ระบุประเภท"}{employee.work_location ? ` · ${employee.work_location}` : ""}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl p-2 text-slate-400 hover:bg-slate-200" aria-label="ปิด"><X size={20} /></button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          <section className="mb-5 rounded-2xl border border-blue-200 bg-blue-50/60 p-4">
            <div className="mb-3"><h3 className="font-black text-slate-950">จัดการสถานะพนักงาน</h3><p className="mt-1 text-xs text-slate-500">ทุกการเปลี่ยนแปลงจะถูกบันทึกเป็นประวัติ และรายการอุปกรณ์จะเปลี่ยนเฉพาะที่เลือก</p></div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {Object.entries(LIFECYCLE_ACTIONS).map(([action, meta]) => {
                const Icon = meta.icon;
                const disabled = !lifecycleReady || (action === "resignation" && cleanText(employee.employment_status).toLowerCase() !== "active");
                return <button key={action} type="button" disabled={disabled} onClick={() => setLifecycleAction(action)} className="flex items-center gap-2 rounded-xl border border-blue-200 bg-white px-3 py-2.5 text-left text-sm font-bold text-slate-800 shadow-sm hover:border-blue-400 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40"><Icon size={17} className="shrink-0 text-blue-600" />{meta.title}</button>;
              })}
              <button type="button" disabled={!assignmentReady || cleanText(employee.employment_status).toLowerCase() !== "active"} onClick={() => setAssetAssignmentOpen(true)} className="flex items-center gap-2 rounded-xl border border-blue-200 bg-white px-3 py-2.5 text-left text-sm font-bold text-slate-800 shadow-sm hover:border-blue-400 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40"><Plus size={17} className="shrink-0 text-blue-600" />มอบหมาย / โอนอุปกรณ์</button>
            </div>
            {!lifecycleReady ? <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">ต้องรันไฟล์ database/20261126_employee_lifecycle_management.sql ก่อน จึงจะใช้เมนูจัดการพนักงานได้</p> : null}
            {!assignmentReady ? <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">ต้องรันไฟล์ database/20261127_asset_assignment_management.sql ก่อน จึงจะมอบหมายหรือโอนอุปกรณ์ได้</p> : null}
          </section>

          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="font-black text-slate-950">อุปกรณ์ที่ใช้งานอยู่</h3>
              <p className="mt-1 text-sm text-slate-500">พบ {employee.assets.length.toLocaleString()} รายการจากทะเบียนสินทรัพย์</p>
            </div>
          </div>

          {employee.assets.length ? (
            <div className="grid gap-3 md:grid-cols-2">
              {employee.assets.map((asset) => {
                const image = asset.it_asset_attachments?.find((item) => item?.file_url)?.file_url;
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => navigate(`/asset-qr/${encodeURIComponent(asset.asset_tag)}`)}
                    className="flex gap-3 rounded-2xl border border-slate-200 p-3 text-left transition hover:border-blue-300 hover:bg-blue-50/40 sm:gap-4 sm:p-4"
                  >
                    {image ? (
                      <img src={image} alt={asset.asset_name} className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 object-cover sm:h-20 sm:w-20" />
                    ) : (
                      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500 sm:h-20 sm:w-20">{assetIcon(asset.asset_category, 26)}</span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <strong className="text-base text-slate-950">{asset.asset_tag}</strong>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">{ASSET_STATUS_LABELS[asset.status] || asset.status || "-"}</span>
                      </span>
                      <span className="mt-1 block truncate text-sm font-bold text-slate-700">{asset.asset_name}</span>
                      <span className="mt-1 block text-xs text-slate-500">{asset.asset_category || "อุปกรณ์ IT"} · {asset.brand || "-"} {asset.model || ""}</span>
                      <span className="mt-1 block text-xs text-slate-500">S/N {asset.serial_number || "-"}</span>
                      <span className="mt-2 flex items-center gap-1.5 text-xs text-slate-600"><MapPin size={13} />{asset.location || "ไม่ระบุสถานที่"}</span>
                      {asset.match_method === "unique_name" ? <span className="mt-2 block text-[11px] font-semibold text-amber-700">จับคู่จากชื่อที่ไม่ซ้ำ</span> : null}
                      {asset.match_method === "asset_note" ? <span className="mt-2 block text-[11px] font-semibold text-blue-700">จับคู่จาก EmpNo ในหมายเหตุ Asset</span> : null}
                      {asset.match_method === "verified_override" ? <span className="mt-2 block text-[11px] font-semibold text-emerald-700">จับคู่จากรหัสที่ตรวจแก้แล้ว</span> : null}
                      {asset.match_method === "verified_shared" ? <span className="mt-2 block text-[11px] font-semibold text-violet-700">อุปกรณ์ใช้ร่วมกัน</span> : null}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center text-slate-500">
              <HardDrive className="mx-auto mb-3 text-slate-300" size={36} />
              ยังไม่พบอุปกรณ์ที่ผูกด้วยรหัสพนักงานหรือชื่อ
            </div>
          )}

          <section className="mt-5 rounded-2xl border border-slate-200">
            <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3"><CalendarDays size={18} className="text-blue-600" /><div><h3 className="font-black text-slate-950">ประวัติการเปลี่ยนแปลงพนักงาน</h3><p className="text-xs text-slate-500">ใช้ตรวจสอบการย้ายงาน ลาออก และการรับช่วงอุปกรณ์</p></div></div>
            {events.length ? <div className="divide-y divide-slate-100">{events.map((item) => <div key={item.id} className="flex gap-3 px-4 py-3"><span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-blue-500" /><div className="min-w-0"><p className="text-sm font-bold text-slate-900">{eventLabels[item.event_type] || item.event_type}</p><p className="mt-0.5 text-xs text-slate-500">มีผลวันที่ {new Date(`${item.effective_date}T00:00:00`).toLocaleDateString("th-TH")} · อุปกรณ์ {item.asset_ids?.length || 0} รายการ</p>{item.notes ? <p className="mt-1 text-xs text-slate-600">{item.notes}</p> : null}</div></div>)}</div> : <p className="px-4 py-8 text-center text-sm text-slate-400">ยังไม่มีประวัติการเปลี่ยนแปลง</p>}
          </section>
        </div>
      </div>
      {lifecycleAction ? <EmployeeLifecycleModal employee={employee} action={lifecycleAction} onClose={() => setLifecycleAction("")} onSaved={async () => { setLifecycleAction(""); onClose(); await onChanged?.(); }} /> : null}
      {assetAssignmentOpen ? <AssetAssignmentModal employee={employee} onClose={() => setAssetAssignmentOpen(false)} onSaved={async () => { setAssetAssignmentOpen(false); onClose(); await onChanged?.(); }} /> : null}
    </div>
  );
}

export default function EmployeeAssetDirectoryPage({ theme = "light" }) {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const [employees, setEmployees] = useState([]);
  const [unmatchedAssets, setUnmatchedAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [schemaReady, setSchemaReady] = useState(true);
  const [lifecycleReady, setLifecycleReady] = useState(true);
  const [assignmentReady, setAssignmentReady] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [employmentType, setEmploymentType] = useState("");
  const [employmentStatus, setEmploymentStatus] = useState("Active");
  const [assetFilter, setAssetFilter] = useState("");
  const [page, setPage] = useState(1);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(null);
  const [lastImport, setLastImport] = useState(null);
  const isDark = theme === "dark";

  const loadData = async () => {
    setLoading(true);
    setErrorMessage("");
    try {
      const [result, lifecycleSchemaReady, assignmentSchemaReady] = await Promise.all([
        fetchEmployeeAssetDirectory(),
        checkEmployeeLifecycleSchema(),
        checkAssetAssignmentSchema(),
      ]);
      setEmployees(result.employees);
      setUnmatchedAssets(result.unmatchedAssets);
      setSchemaReady(true);
      setLifecycleReady(lifecycleSchemaReady);
      setAssignmentReady(assignmentSchemaReady);
      const focusCode = cleanText(window.sessionStorage.getItem("employeeAssetDirectoryFocusCode")).toUpperCase();
      if (focusCode) {
        const focusedEmployee = result.employees.find((employee) => cleanText(employee.employee_code).toUpperCase() === focusCode);
        if (focusedEmployee) setSelectedEmployee(focusedEmployee);
        window.sessionStorage.removeItem("employeeAssetDirectoryFocusCode");
      }
    } catch (error) {
      console.error("Load employee asset directory error:", error);
      if (isEmployeeDirectorySchemaError(error)) setSchemaReady(false);
      else setErrorMessage(error?.message || "โหลดรายชื่อพนักงานไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void loadData(); }, []);

  const filterOptions = useMemo(() => ({
    departments: [...new Set(employees.map((employee) => cleanText(employee.department)).filter(Boolean))].sort((a, b) => a.localeCompare(b, "th")),
    employmentTypes: [...new Set(employees.map((employee) => cleanText(employee.employment_type)).filter(Boolean))].sort((a, b) => a.localeCompare(b, "th")),
  }), [employees]);

  const filteredEmployees = useMemo(() => {
    const query = cleanText(search).toLowerCase();
    return employees.filter((employee) => {
      const matchesSearch = !query || [
        employee.employee_code,
        employee.full_name,
        employee.english_name,
        employee.department,
        employee.position,
        ...employee.assets.flatMap((asset) => [asset.asset_tag, asset.asset_name, asset.serial_number, asset.brand, asset.model]),
      ].some((value) => cleanText(value).toLowerCase().includes(query));
      const matchesDepartment = !department || employee.department === department;
      const matchesType = !employmentType || employee.employment_type === employmentType;
      const matchesStatus = !employmentStatus || cleanText(employee.employment_status).toLowerCase() === employmentStatus.toLowerCase();
      const matchesAssets = !assetFilter
        || (assetFilter === "assigned" && employee.assets.length > 0)
        || (assetFilter === "unassigned" && employee.assets.length === 0);
      return matchesSearch && matchesDepartment && matchesType && matchesStatus && matchesAssets;
    });
  }, [assetFilter, department, employees, employmentStatus, employmentType, search]);

  useEffect(() => { setPage(1); }, [assetFilter, department, employmentStatus, employmentType, search]);

  const totalPages = Math.max(1, Math.ceil(filteredEmployees.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleEmployees = filteredEmployees.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const assignedEmployees = employees.filter((employee) => employee.assets.length > 0).length;
  const assignedAssets = new Set(employees.flatMap((employee) => employee.assets.map((asset) => asset.id))).size;
  const hasActiveFilters = Boolean(search || department || employmentType || assetFilter || employmentStatus !== "Active");

  const resetFilters = () => {
    setSearch("");
    setDepartment("");
    setEmploymentType("");
    setEmploymentStatus("Active");
    setAssetFilter("");
  };

  const handleImportFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setImporting(true);
    setLastImport(null);
    try {
      setImportProgress({ stage: "parsing", completed: 0, total: 1 });
      const parsed = await parseEmployeeDirectoryWorkbook(file);
      const confirmed = window.confirm(
        `พบพนักงาน ${parsed.employees.length.toLocaleString()} คน และรูป ${parsed.photos.size.toLocaleString()} รูป\n\nยืนยันอัปเดตรายชื่อปัจจุบันหรือไม่? พนักงานเดิมที่ไม่อยู่ในไฟล์นี้จะเปลี่ยนเป็น Inactive`,
      );
      if (!confirmed) return;
      const result = await importEmployeeDirectoryWorkbook(file, setImportProgress, parsed);
      setLastImport(result);
      toast.success(`นำเข้าพนักงาน ${result.imported_count || result.parsedCount} คนแล้ว`);
      await loadData();
    } catch (error) {
      console.error("Import employee directory error:", error);
      if (isEmployeeDirectorySchemaError(error)) setSchemaReady(false);
      toast.error(error?.message || "นำเข้าไฟล์ HR ไม่สำเร็จ");
    } finally {
      setImporting(false);
      setImportProgress(null);
    }
  };

  const progressLabel = !importProgress ? "กำลังเตรียมข้อมูล..."
    : importProgress.stage === "parsing" ? "กำลังอ่านไฟล์ Excel และรูปพนักงาน..."
      : importProgress.stage === "photos" ? `กำลังอัปโหลดรูป ${importProgress.completed}/${importProgress.total}`
        : importProgress.stage === "saving" ? "กำลังบันทึกรายชื่อพนักงาน..."
          : "กำลังอัปเดตข้อมูล...";

  const shell = isDark ? "text-slate-100" : "text-slate-900";
  const panel = isDark ? "border-slate-700 bg-slate-900/70" : "border-slate-200 bg-white";
  const input = isDark ? "border-slate-700 bg-slate-950 text-slate-100" : "border-slate-300 bg-white text-slate-900";
  const muted = isDark ? "text-slate-400" : "text-slate-500";

  return (
    <div className={`asset-operations-page min-h-full ${isDark ? "is-dark" : ""} ${shell}`}>
      <section className={`relative overflow-hidden rounded-2xl border shadow-sm ${isDark ? "border-blue-900/60 bg-slate-900/80" : "border-blue-200 bg-white"}`}>
        <div className="h-1 bg-gradient-to-r from-blue-800 via-blue-600 to-cyan-400" />
        <div className={`absolute inset-x-0 top-1 h-24 opacity-70 ${isDark ? "bg-gradient-to-b from-blue-950/70 to-transparent" : "bg-gradient-to-b from-blue-50 to-transparent"}`} />
        <div className="relative flex flex-col gap-5 px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-start gap-3 sm:gap-4">
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl sm:h-12 sm:w-12 sm:rounded-2xl ${isDark ? "bg-blue-500/15 text-blue-300 ring-1 ring-blue-400/20" : "bg-blue-50 text-blue-700 ring-1 ring-blue-100"}`}><UsersRound size={24} /></span>
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-blue-500 sm:text-xs">People &amp; Assigned Assets</p>
              <h1 className="mt-1 text-xl font-black tracking-tight sm:text-2xl">พนักงานปัจจุบันและอุปกรณ์ IT</h1>
              <p className={`mt-1 max-w-2xl text-xs leading-5 sm:text-sm ${muted}`}>ค้นหาพนักงาน แล้วดู PC, Notebook, Monitor และอุปกรณ์ที่ผูกอยู่ในทะเบียนสินทรัพย์</p>
            </div>
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto sm:justify-end">
            <button type="button" onClick={() => void loadData()} disabled={loading || importing} className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition hover:border-blue-300 hover:text-blue-600 disabled:opacity-50 ${input}`} title="รีเฟรช" aria-label="รีเฟรชข้อมูล"><RefreshCw size={18} className={loading ? "animate-spin" : ""} /></button>
            <button type="button" onClick={() => fileInputRef.current?.click()} disabled={!schemaReady || importing} className="inline-flex h-10 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 text-xs font-black text-white shadow-sm transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 disabled:opacity-50 sm:flex-none sm:px-4 sm:text-sm">
              {importing ? <RefreshCw size={17} className="animate-spin" /> : <Upload size={17} />}
              <span className="truncate">{importing ? progressLabel : "นำเข้า/อัปเดตไฟล์ HR"}</span>
            </button>
            <input ref={fileInputRef} type="file" accept=".xlsx" className="hidden" onChange={handleImportFile} />
          </div>
        </div>
      </section>

      {!schemaReady ? (
        <section className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-900">
          <div className="flex items-start gap-3"><AlertCircle className="mt-0.5 shrink-0" /><div><h2 className="font-black">ยังไม่ได้เปิดใช้ฐานข้อมูล Employee Asset Directory</h2><p className="mt-1 text-sm">รันไฟล์ <code className="rounded bg-amber-100 px-1.5 py-0.5 font-bold">database/20261126_employee_asset_directory.sql</code> ใน Supabase SQL Editor แล้วกดรีเฟรช</p></div></div>
        </section>
      ) : null}

      {errorMessage ? <section className="mt-4 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm font-semibold text-rose-800">{errorMessage}</section> : null}
      {lastImport ? <section className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"><CheckCircle2 size={19} /><strong>นำเข้าสำเร็จ {lastImport.imported_count || lastImport.parsedCount} คน</strong><span>รูป {lastImport.uploadedPhotoCount}/{lastImport.embeddedPhotoCount}</span>{lastImport.photoFailures?.length ? <span className="font-semibold text-amber-700">รูปที่อัปโหลดไม่สำเร็จ {lastImport.photoFailures.length}</span> : null}</section> : null}

      {schemaReady && !loading && !errorMessage && employees.length === 0 ? (
        <section className="mt-4 rounded-2xl border border-blue-200 bg-white p-6 text-center shadow-sm">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600"><FileSpreadsheet size={28} /></span>
          <h2 className="mt-4 text-lg font-black text-slate-950">ยังไม่มีรายชื่อพนักงานใน Employee Directory</h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-500">นำเข้าไฟล์รายชื่อ Active จาก HR ก่อน ระบบจึงจะนำ EmpNo ใน Notes ของทะเบียนสินทรัพย์มาจับคู่กับชื่อพนักงานและแสดงอุปกรณ์ได้</p>
          <button type="button" onClick={() => fileInputRef.current?.click()} disabled={importing} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-black text-white hover:bg-blue-700 disabled:opacity-50">
            {importing ? <RefreshCw size={17} className="animate-spin" /> : <Upload size={17} />}
            {importing ? progressLabel : "เลือกไฟล์ HR และนำเข้ารายชื่อ"}
          </button>
          <p className="mt-3 text-xs text-slate-400">รองรับไฟล์ .xlsx ที่มีคอลัมน์ emp_code, full_name, department, position, employment_type และ status</p>
        </section>
      ) : null}

      <section className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
        {[
          { label: "พนักงาน Active", value: employees.filter((employee) => cleanText(employee.employment_status).toLowerCase() === "active").length, icon: UsersRound, color: "text-blue-600 bg-blue-50" },
          { label: "มีอุปกรณ์", value: assignedEmployees, icon: CheckCircle2, color: "text-emerald-600 bg-emerald-50" },
          { label: "อุปกรณ์ที่จับคู่", value: assignedAssets, icon: HardDrive, color: "text-violet-600 bg-violet-50" },
          { label: "ทะเบียนที่ยังจับคู่ไม่ได้", value: unmatchedAssets.length, icon: AlertCircle, color: "text-amber-600 bg-amber-50" },
        ].map((item) => <div key={item.label} className={`min-w-0 rounded-2xl border p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-4 ${panel}`}><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className={`text-[10px] font-bold leading-4 sm:text-xs ${muted}`}>{item.label}</p><p className="mt-1 text-xl font-black sm:text-2xl">{item.value.toLocaleString()}</p></div><span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-11 sm:w-11 ${item.color}`}><item.icon size={20} /></span></div></div>)}
      </section>

      <section className={`mt-4 rounded-2xl border p-3 shadow-sm sm:p-4 ${panel}`}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <div><h2 className="text-sm font-black">ค้นหาและกรองพนักงาน</h2><p className={`mt-0.5 text-xs ${muted}`}>พบ {filteredEmployees.length.toLocaleString()} จาก {employees.length.toLocaleString()} คน</p></div>
          {hasActiveFilters ? <button type="button" onClick={resetFilters} className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition hover:border-blue-300 hover:text-blue-600 ${input}`}><X size={14} />ล้างตัวกรอง</button> : null}
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-[repeat(4,minmax(0,1fr))_minmax(18rem,1.5fr)]">
          <select value={department} onChange={(event) => setDepartment(event.target.value)} className={`min-w-0 rounded-xl border px-3 py-2.5 text-sm font-semibold outline-none focus:border-blue-500 ${input}`}><option value="">ทุกแผนก</option>{filterOptions.departments.map((value) => <option key={value}>{value}</option>)}</select>
          <select value={employmentType} onChange={(event) => setEmploymentType(event.target.value)} className={`min-w-0 rounded-xl border px-3 py-2.5 text-sm font-semibold outline-none focus:border-blue-500 ${input}`}><option value="">ทุกประเภท</option>{filterOptions.employmentTypes.map((value) => <option key={value}>{value}</option>)}</select>
          <select value={employmentStatus} onChange={(event) => setEmploymentStatus(event.target.value)} className={`min-w-0 rounded-xl border px-3 py-2.5 text-sm font-semibold outline-none focus:border-blue-500 ${input}`}><option value="">ทุกสถานะพนักงาน</option><option value="Active">Active</option><option value="Inactive">Inactive</option></select>
          <select value={assetFilter} onChange={(event) => setAssetFilter(event.target.value)} className={`min-w-0 rounded-xl border px-3 py-2.5 text-sm font-semibold outline-none focus:border-blue-500 ${input}`}><option value="">สถานะอุปกรณ์ทั้งหมด</option><option value="assigned">มีอุปกรณ์</option><option value="unassigned">ยังไม่มีอุปกรณ์</option></select>
          <label className={`flex min-w-0 items-center gap-2 rounded-xl border px-3 sm:col-span-2 lg:col-span-4 2xl:col-span-1 ${input}`}><Search size={17} className="shrink-0 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ค้นหาชื่อ รหัสพนักงาน Asset Code หรือ Serial..." className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none" /></label>
        </div>
      </section>

      <section className={`mt-4 overflow-hidden rounded-2xl border ${panel}`}>
        <div className="divide-y divide-slate-100 lg:hidden">
          {loading ? (
            <div className={`px-4 py-16 text-center ${muted}`}><RefreshCw className="mx-auto mb-2 animate-spin" />กำลังโหลดข้อมูล...</div>
          ) : visibleEmployees.length ? visibleEmployees.map((employee) => (
            <button
              key={employee.id}
              type="button"
              onClick={() => setSelectedEmployee(employee)}
              className={`group block w-full p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-400 ${isDark ? "border-slate-800 hover:bg-slate-800/60" : "border-slate-100 hover:bg-blue-50/60"}`}
            >
              <span className="flex min-w-0 items-start gap-3">
                <EmployeeAvatar employee={employee} className="h-12 w-12" textClassName="text-base" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-2">
                    <span className="min-w-0">
                      <strong className="block truncate text-sm font-black">{employee.full_name}</strong>
                      {employee.english_name ? <small className={`mt-0.5 block truncate text-xs ${muted}`}>{employee.english_name}</small> : null}
                    </span>
                    <span className="shrink-0 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 font-mono text-[10px] font-black text-blue-700">{employee.employee_code}</span>
                  </span>

                  <span className="mt-3 grid grid-cols-2 gap-2">
                    <span className={`min-w-0 rounded-xl p-2.5 ${isDark ? "bg-slate-800" : "bg-slate-50"}`}>
                      <small className={`block text-[9px] font-black uppercase tracking-wider ${muted}`}>แผนก / ตำแหน่ง</small>
                      <span className="mt-1 block truncate text-xs font-bold">{employee.department || "ไม่ระบุแผนก"}</span>
                      <small className={`mt-0.5 block truncate text-[11px] ${muted}`}>{employee.position || "ไม่ระบุตำแหน่ง"}</small>
                    </span>
                    <span className={`min-w-0 rounded-xl p-2.5 ${isDark ? "bg-slate-800" : "bg-slate-50"}`}>
                      <small className={`block text-[9px] font-black uppercase tracking-wider ${muted}`}>ประเภท / อุปกรณ์</small>
                      <span className="mt-1 block truncate text-xs font-bold">{employee.employment_type || "-"}</span>
                      <small className={`mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold ${employee.assets.length ? "text-emerald-600" : muted}`}><HardDrive size={12} />{employee.assets.length} รายการ</small>
                    </span>
                  </span>
                </span>
              </span>
              <span className="mt-3 flex items-center justify-end gap-1 text-xs font-bold text-blue-600">ดูรายละเอียด <ChevronRight size={14} className="transition group-hover:translate-x-0.5" /></span>
            </button>
          )) : (
            <div className={`px-4 py-16 text-center ${muted}`}><UserRound className="mx-auto mb-2 text-slate-300" size={34} />ไม่พบพนักงานตามตัวกรอง</div>
          )}
        </div>

        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full min-w-[920px] text-sm">
            <thead className={isDark ? "bg-slate-800 text-slate-300" : "bg-slate-50 text-slate-600"}><tr><th className="px-4 py-3 text-left">รูป</th><th className="px-4 py-3 text-left">รหัส</th><th className="px-4 py-3 text-left">ชื่อ</th><th className="px-4 py-3 text-left">แผนก / ตำแหน่ง</th><th className="px-4 py-3 text-left">ประเภท</th><th className="px-4 py-3 text-center">อุปกรณ์</th></tr></thead>
            <tbody className={isDark ? "divide-y divide-slate-800" : "divide-y divide-slate-100"}>
              {loading ? <tr><td colSpan="6" className={`px-4 py-16 text-center ${muted}`}><RefreshCw className="mx-auto mb-2 animate-spin" />กำลังโหลดข้อมูล...</td></tr> : visibleEmployees.length ? visibleEmployees.map((employee) => (
                <tr key={employee.id} onClick={() => setSelectedEmployee(employee)} className={isDark ? "cursor-pointer hover:bg-slate-800/60" : "cursor-pointer hover:bg-blue-50/50"}>
                  <td className="px-4 py-3"><EmployeeAvatar employee={employee} /></td>
                  <td className="px-4 py-3 font-mono font-bold">{employee.employee_code}</td>
                  <td className="px-4 py-3"><button type="button" className="rounded-xl border border-blue-200 bg-white px-3 py-1.5 text-left font-black text-slate-900 shadow-sm">{employee.full_name}</button>{employee.english_name ? <p className={`mt-1 text-xs ${muted}`}>{employee.english_name}</p> : null}</td>
                  <td className="px-4 py-3"><p className="font-black">{employee.department || "ไม่ระบุแผนก"}</p><p className={`mt-1 text-xs ${muted}`}>{employee.position || "ไม่ระบุตำแหน่ง"}</p></td>
                  <td className="px-4 py-3">{employee.employment_type || "-"}</td>
                  <td className="px-4 py-3 text-center"><span className={`inline-flex min-w-10 items-center justify-center rounded-full px-2.5 py-1 text-xs font-black ${employee.assets.length ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{employee.assets.length}</span></td>
                </tr>
              )) : <tr><td colSpan="6" className={`px-4 py-16 text-center ${muted}`}><UserRound className="mx-auto mb-2 text-slate-300" size={34} />ไม่พบพนักงานตามตัวกรอง</td></tr>}
            </tbody>
          </table>
        </div>

        <footer className={`flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <p className={`text-xs sm:text-sm ${muted}`}>แสดง {visibleEmployees.length} จาก {filteredEmployees.length.toLocaleString()} คน</p>
          <div className="flex items-center gap-2"><button type="button" aria-label="หน้าก่อนหน้า" disabled={safePage <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} className={`rounded-lg border p-2 disabled:opacity-40 ${input}`}><ChevronLeft size={16} /></button><span className="min-w-16 text-center text-xs font-bold sm:text-sm">หน้า {safePage}/{totalPages}</span><button type="button" aria-label="หน้าถัดไป" disabled={safePage >= totalPages} onClick={() => setPage((value) => Math.min(totalPages, value + 1))} className={`rounded-lg border p-2 disabled:opacity-40 ${input}`}><ChevronRight size={16} /></button></div>
        </footer>
      </section>

      {selectedEmployee ? <DetailModal employee={selectedEmployee} onClose={() => setSelectedEmployee(null)} navigate={navigate} onChanged={loadData} lifecycleReady={lifecycleReady} assignmentReady={assignmentReady} /> : null}
    </div>
  );
}
