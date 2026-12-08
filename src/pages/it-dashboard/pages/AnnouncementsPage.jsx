import React, { useEffect, useRef, useState } from "react";
import {
  CalendarDays,
  Check,
  Eye,
  Film,
  ImagePlus,
  Loader2,
  Megaphone,
  PencilLine,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { supabase } from "../../../lib/supabaseClient";
import {
  ANNOUNCEMENT_PRIORITIES,
  ANNOUNCEMENT_ROLES,
  isAnnouncementActive,
  receiptKey,
  toLocalDateTime,
  validateAnnouncement,
} from "../../../lib/announcementUtils";
import {
  ANNOUNCEMENT_ACCEPT,
  announcementError,
  archiveAnnouncement,
  cleanupDeletedAnnouncementMedia,
  deleteAnnouncement,
  loadAnnouncements,
  loadAnnouncementStats,
  saveAnnouncement,
} from "../../../services/announcementService";
import AnnouncementModal, {
  AnnouncementOverlay,
} from "../../../components/announcements/AnnouncementModal";

const newForm = () => ({
  title: "",
  body: "",
  media_path: null,
  media_type: null,
  media_url: "",
  action_label: "",
  action_url: "",
  status: "draft",
  priority: "normal",
  target_roles: [],
  requires_ack: false,
  starts_at: toLocalDateTime(new Date()),
  ends_at: "",
});
const STATUS_LABELS = {
  draft: "ฉบับร่าง",
  published: "เผยแพร่",
  archived: "ปิดประกาศ",
};
const formatDate = (value) =>
  value
    ? new Date(value).toLocaleString("th-TH", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "ไม่กำหนด";

export default function AnnouncementsPage({ theme = "light" }) {
  const [authorized, setAuthorized] = useState(null);
  const [items, setItems] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [form, setForm] = useState(null);
  const [file, setFile] = useState(null);
  const [fileUrl, setFileUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [cleanupPending, setCleanupPending] = useState(0);
  const [retryingCleanup, setRetryingCleanup] = useState(false);
  const [preview, setPreview] = useState(null);
  const [formError, setFormError] = useState("");
  const [chooseRoles, setChooseRoles] = useState(false);
  const uploadRef = useRef(null);
  const alive = useRef(true);
  const dark = theme === "dark";
  const surface = dark
    ? "border-slate-700 bg-slate-900 text-slate-100"
    : "border-slate-200 bg-white text-slate-900";
  const muted = dark ? "text-slate-400" : "text-slate-500";
  const input = `min-h-11 w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 ${dark ? "border-slate-600 bg-slate-800 text-slate-100 [color-scheme:dark]" : "border-slate-200 bg-white text-slate-800"}`;
  const secondary = `inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${dark ? "border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`;
  const primary =
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#2b59b0] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#244a95] disabled:opacity-50";

  const refresh = async () => {
    setLoading(true);
    setError("");
    try {
      const [rows, reads, cleanup] = await Promise.all([
        loadAnnouncements({ admin: true }),
        loadAnnouncementStats(),
        cleanupDeletedAnnouncementMedia().catch(() => null),
      ]);
      if (alive.current) {
        setItems(rows);
        setReceipts(reads);
        if (cleanup) setCleanupPending(cleanup.pending);
      }
    } catch (error) {
      if (alive.current) setError(announcementError(error));
    } finally {
      if (alive.current) setLoading(false);
    }
  };
  useEffect(() => {
    alive.current = true;
    const check = async () => {
      const { data, error } = await supabase.rpc("is_it_announcement_admin");
      if (!alive.current) return;
      if (error) {
        setAuthorized(false);
        setError(announcementError(error));
        return;
      }
      setAuthorized(data === true);
      if (data === true) await refresh();
    };
    void check();
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (!file) {
      setFileUrl("");
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setFileUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const openForm = (item) => {
    setForm(
      item
        ? {
            ...item,
            starts_at: toLocalDateTime(item.starts_at),
            ends_at: toLocalDateTime(item.ends_at),
          }
        : newForm(),
    );
    setFile(null);
    setFormError("");
    setChooseRoles(Boolean(item?.target_roles?.length));
  };
  const closeForm = () => {
    if (!saving) {
      setForm(null);
      setFile(null);
      setFormError("");
    }
  };
  const update = (key, value) => {
    setFormError("");
    setForm((previous) => ({ ...previous, [key]: value }));
  };
  const previewForm = () => {
    const validation = validateAnnouncement(form);
    if (validation) {
      setFormError(validation);
      return;
    }
    setFormError("");
    setPreview({
      ...form,
      media_url: file ? fileUrl : form.media_url,
      media_type: file
        ? file.type.startsWith("video/")
          ? "video"
          : "image"
        : form.media_type,
    });
  };
  const save = async (status) => {
    if (saving) return;
    const next = {
      ...form,
      status,
      target_roles: chooseRoles ? form.target_roles : [],
    };
    const validation =
      validateAnnouncement(next) ||
      (chooseRoles && !next.target_roles.length
        ? "กรุณาเลือกบทบาทผู้รับอย่างน้อย 1 บทบาท"
        : "");
    if (validation) {
      setFormError(validation);
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      await saveAnnouncement(next, file);
      toast.success(
        status === "published" ? "เผยแพร่ประกาศแล้ว" : "บันทึกประกาศแล้ว",
      );
      setForm(null);
      setFile(null);
      await refresh();
      window.dispatchEvent(new Event("tdk:announcements-updated"));
    } catch (error) {
      setFormError(announcementError(error));
    } finally {
      setSaving(false);
    }
  };
  const archive = async (item) => {
    if (busyId) return;
    setBusyId(item.id);
    try {
      await archiveAnnouncement(item.id);
      toast.success("ปิดประกาศแล้ว สามารถเปิดแก้ไขเพื่อเผยแพร่ใหม่ได้");
      await refresh();
      window.dispatchEvent(new Event("tdk:announcements-updated"));
    } catch (error) {
      toast.error(announcementError(error));
    } finally {
      setBusyId("");
    }
  };
  const closeDelete = () => {
    if (!busyId) {
      setDeleteTarget(null);
      setDeleteError("");
    }
  };
  const remove = async () => {
    if (!deleteTarget || busyId) return;
    setBusyId(deleteTarget.id);
    setDeleteError("");
    try {
      const result = await deleteAnnouncement(deleteTarget);
      setItems((previous) =>
        previous.filter((item) => item.id !== deleteTarget.id),
      );
      setCleanupPending((previous) => Math.max(previous, result.pending));
      setDeleteTarget(null);
      toast.success("ลบประกาศถาวรแล้ว");
      window.dispatchEvent(new Event("tdk:announcements-updated"));
      await refresh();
    } catch (error) {
      setDeleteError(
        ["42P01", "42501", "PGRST205"].includes(String(error?.code))
          ? "ไม่สามารถลบได้ กรุณาให้ผู้ดูแลตรวจสิทธิ์และติดตั้ง database/20261208_it_announcements_delete.sql ก่อน"
          : announcementError(error),
      );
    } finally {
      setBusyId("");
    }
  };
  const retryCleanup = async () => {
    if (retryingCleanup || busyId) return;
    setRetryingCleanup(true);
    try {
      const result = await cleanupDeletedAnnouncementMedia();
      setCleanupPending(result.pending);
      if (!result.pending) toast.success("ล้างไฟล์ประกาศที่ลบแล้วเรียบร้อย");
    } catch (error) {
      toast.error(announcementError(error));
    } finally {
      setRetryingCleanup(false);
    }
  };
  const stats = new Map();
  for (const receipt of receipts) {
    const key = receiptKey(receipt);
    const current = stats.get(key) || { seen: 0, ack: 0 };
    current.seen = Number(receipt.seen_count);
    current.ack = Number(receipt.ack_count);
    stats.set(key, current);
  }
  const matchesStatus = (item, status) =>
    status === "all" ||
    (status === "active"
      ? isAnnouncementActive(item)
      : status === "scheduled"
        ? item.status === "published" && new Date(item.starts_at) > new Date()
        : item.status === status);
  const filtered = items.filter(
    (item) =>
      matchesStatus(item, filter) &&
      `${item.title} ${item.body}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  if (authorized === null)
    return (
      <div
        role="status"
        className={`flex items-center justify-center gap-2 py-12 ${muted}`}
      >
        <Loader2 size={20} className="animate-spin" />
        กำลังตรวจสอบสิทธิ์จัดการประกาศ...
      </div>
    );
  if (!authorized)
    return (
      <section className={`rounded-2xl border p-6 ${surface}`}>
        <ShieldCheck className="mb-3 text-blue-500" />
        <h2 className="text-lg font-bold">ศูนย์จัดการประกาศ IT</h2>
        <p className={`mt-2 text-sm ${muted}`}>
          {error ||
            "เฉพาะบัญชี Admin และ IT Support เท่านั้นที่สร้างและเผยแพร่ประกาศได้"}
        </p>
      </section>
    );

  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#153a82] via-[#2b59b0] to-indigo-500 p-5 text-white sm:p-7">
        <div
          aria-hidden="true"
          className="absolute -right-12 -top-20 h-64 w-64 rounded-full border-[40px] border-white/10"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold tracking-[.25em] text-blue-100">
              TDK • IT NEWSROOM
            </p>
            <h1 className="mt-2 text-2xl font-extrabold">ศูนย์ประกาศ IT</h1>
            <p className="mt-2 max-w-lg text-sm leading-6 text-blue-100">
              สื่อสารข่าวสาร IT ไปยังทุกบทบาท พร้อมรูปภาพ วิดีโอ
              และการยืนยันรับทราบ
            </p>
          </div>
          <button
            type="button"
            onClick={() => openForm()}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-[#2b59b0] shadow-lg transition hover:bg-blue-50"
          >
            <Plus size={18} />
            สร้างประกาศ
          </button>
        </div>
      </section>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "ประกาศทั้งหมด", count: items.length },
          {
            label: "กำลังแสดง",
            count: items.filter((item) => isAnnouncementActive(item)).length,
          },
          {
            label: "รอเผยแพร่ตามเวลา",
            count: items.filter((item) => matchesStatus(item, "scheduled"))
              .length,
          },
          {
            label: "ฉบับร่าง",
            count: items.filter((item) => item.status === "draft").length,
          },
        ].map((stat) => (
          <div key={stat.label} className={`rounded-2xl border p-4 ${surface}`}>
            <p className={`text-xs ${muted}`}>{stat.label}</p>
            <p className="mt-2 text-3xl font-bold tabular-nums text-blue-500">
              {stat.count}
            </p>
          </div>
        ))}
      </div>
      {cleanupPending > 0 ? (
        <div
          role="status"
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-sm ${dark ? "border-amber-600/40 bg-amber-500/10 text-amber-200" : "border-amber-200 bg-amber-50 text-amber-900"}`}
        >
          <p>
            ลบประกาศแล้ว แต่ยังมีไฟล์ของประกาศ {cleanupPending} รายการรอล้าง
            ระบบจะลองใหม่เมื่อรีเฟรชหน้านี้
          </p>
          <button
            type="button"
            onClick={retryCleanup}
            disabled={retryingCleanup || Boolean(busyId)}
            className={secondary}
          >
            <RefreshCw
              size={14}
              className={retryingCleanup ? "animate-spin" : ""}
            />
            {retryingCleanup ? "กำลังล้างไฟล์..." : "ลองล้างไฟล์อีกครั้ง"}
          </button>
        </div>
      ) : null}
      <section className={`rounded-2xl border p-4 sm:p-5 ${surface}`}>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-0 flex-1">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="ค้นหาหัวข้อหรือข้อความประกาศ..."
              aria-label="ค้นหาประกาศ"
              className={`${input} pl-9`}
            />
          </div>
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className={secondary}
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            รีเฟรช
          </button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {[
            ["all", "ทั้งหมด"],
            ["active", "กำลังแสดง"],
            ["scheduled", "ตั้งเวลา"],
            ["draft", "ฉบับร่าง"],
            ["archived", "ปิดประกาศ"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              aria-pressed={filter === value}
              className={`min-h-9 rounded-xl border px-3 py-2 text-xs font-semibold ${filter === value ? "border-[#2b59b0] bg-[#2b59b0] text-white" : dark ? "border-slate-600 text-slate-300" : "border-slate-200 text-slate-600"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {error ? (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900"
          >
            {error}
          </p>
        ) : null}
        {loading && !items.length ? (
          <p role="status" className={`py-12 text-center text-sm ${muted}`}>
            กำลังโหลดประกาศ...
          </p>
        ) : !filtered.length ? (
          <div
            className={`mt-4 rounded-2xl border border-dashed p-10 text-center ${muted}`}
          >
            <Megaphone size={32} className="mx-auto mb-3 opacity-50" />
            <p className="text-sm">
              {query || filter !== "all"
                ? "ไม่พบประกาศตามเงื่อนไข"
                : "เริ่มสร้างประกาศแรกเพื่อแจ้งข่าวสารให้ทุกคน"}
            </p>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {filtered.map((item) => {
              const counts = stats.get(receiptKey(item)) || { seen: 0, ack: 0 };
              return (
                <article
                  key={item.id}
                  className={`flex min-w-0 flex-col overflow-hidden rounded-2xl border ${surface}`}
                >
                  {item.media_url && item.media_type === "image" ? (
                    <img
                      src={item.media_url}
                      alt={item.title}
                      loading="lazy"
                      className="h-40 w-full bg-slate-50 object-contain"
                    />
                  ) : (
                    <div className="flex h-32 items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 text-blue-500">
                      {item.media_type === "video" ? (
                        <Film size={34} />
                      ) : (
                        <Megaphone size={34} />
                      )}
                    </div>
                  )}
                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex flex-wrap gap-2 text-[10px] font-bold">
                      <span className="rounded-full bg-blue-50 px-2 py-1 text-blue-700">
                        {isAnnouncementActive(item)
                          ? "กำลังแสดง"
                          : matchesStatus(item, "scheduled")
                            ? "ตั้งเวลาแล้ว"
                            : item.status === "published"
                              ? "สิ้นสุดแล้ว"
                              : STATUS_LABELS[item.status]}
                      </span>
                      <span
                        className={`rounded-full px-2 py-1 ${item.priority === "urgent" ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-600"}`}
                      >
                        {ANNOUNCEMENT_PRIORITIES[item.priority]}
                      </span>
                    </div>
                    <h3 className="mt-3 break-words text-base font-bold leading-7">
                      {item.title}
                    </h3>
                    <p
                      className={`mt-1 line-clamp-2 break-words text-xs leading-6 ${muted}`}
                    >
                      {item.body}
                    </p>
                    <p
                      className={`mt-3 inline-flex items-start gap-1.5 text-[11px] leading-5 ${muted}`}
                    >
                      <CalendarDays size={13} className="mt-1 shrink-0" />
                      {formatDate(item.starts_at)}
                      <br />
                      ถึง {formatDate(item.ends_at)}
                    </p>
                    <p
                      className={`mt-2 break-words text-xs leading-5 ${muted}`}
                    >
                      {item.target_roles.length
                        ? item.target_roles
                            .map(
                              (role) =>
                                ANNOUNCEMENT_ROLES.find(
                                  (entry) => entry.value === role,
                                )?.label || role,
                            )
                            .join(", ")
                        : "ทุกบทบาท"}{" "}
                      • เวอร์ชัน {item.version}
                    </p>
                    <div
                      className={`mt-3 flex flex-wrap gap-3 rounded-xl px-3 py-2 text-xs ${dark ? "bg-slate-800" : "bg-slate-50"}`}
                    >
                      <span>เปิดอ่าน {counts.seen} คน</span>
                      <span className="text-emerald-500">
                        รับทราบ {counts.ack} คน
                      </span>
                      {item.requires_ack ? (
                        <ShieldCheck size={14} className="text-blue-500" />
                      ) : null}
                    </div>
                    <div className="mt-auto grid grid-cols-2 gap-2 pt-4">
                      <button
                        type="button"
                        onClick={() => setPreview(item)}
                        className={secondary}
                      >
                        <Eye size={14} />
                        ดูตัวอย่าง
                      </button>
                      <button
                        type="button"
                        onClick={() => openForm(item)}
                        disabled={Boolean(busyId)}
                        className={secondary}
                      >
                        <PencilLine size={14} />
                        แก้ไข
                      </button>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
                      {item.status !== "archived" ? (
                        <button
                          type="button"
                          onClick={() => archive(item)}
                          disabled={Boolean(busyId)}
                          className={`min-h-9 rounded-lg px-3 py-2 text-xs font-medium hover:bg-slate-500/10 disabled:opacity-50 ${muted}`}
                        >
                          {busyId === item.id
                            ? "กำลังปิดประกาศ..."
                            : "ปิดประกาศ"}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteTarget(item);
                          setDeleteError("");
                        }}
                        disabled={Boolean(busyId)}
                        className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-rose-500 transition hover:bg-rose-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 disabled:opacity-50"
                      >
                        <Trash2 size={14} />
                        ลบถาวร
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {deleteTarget ? (
        <AnnouncementOverlay
          onClose={closeDelete}
          locked={Boolean(busyId)}
          titleId="announcement-delete-title"
        >
          <div
            className={`overflow-y-auto p-5 sm:p-6 ${dark ? "bg-slate-900 text-slate-100" : ""}`}
          >
            <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-500">
              <Trash2 size={24} />
            </div>
            <h2 id="announcement-delete-title" className="text-lg font-bold">
              ลบประกาศนี้ถาวร?
            </h2>
            <p className="mt-3 break-words text-sm font-semibold">
              {deleteTarget.title}
            </p>
            <p className={`mt-2 text-sm leading-7 ${muted}`}>
              ประกาศ รูปภาพหรือวิดีโอที่อัปโหลดไว้
              รวมถึงประวัติการเปิดอ่านและรับทราบจะถูกลบเพื่อคืนพื้นที่จัดเก็บ
              และไม่สามารถกู้คืนได้
            </p>
            <p className={`mt-2 text-xs leading-6 ${muted}`}>
              หากต้องการเก็บข้อมูลไว้ ให้เลือก “ปิดประกาศ” แทน
            </p>
            {deleteError ? (
              <p
                role="alert"
                className="mt-4 rounded-xl bg-rose-500/10 p-3 text-sm leading-6 text-rose-500"
              >
                {deleteError}
              </p>
            ) : null}
            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={closeDelete}
                disabled={Boolean(busyId)}
                className={secondary}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={remove}
                disabled={Boolean(busyId)}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-rose-700 disabled:opacity-50"
              >
                {busyId ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Trash2 size={16} />
                )}
                {busyId ? "กำลังลบ..." : "ยืนยันลบถาวร"}
              </button>
            </div>
          </div>
        </AnnouncementOverlay>
      ) : null}

      {form && !preview ? (
        <AnnouncementOverlay
          onClose={closeForm}
          locked={saving}
          titleId="announcement-editor"
          wide
        >
          <form
            className={`flex min-h-0 flex-col ${dark ? "bg-slate-900 text-slate-100" : ""}`}
            onSubmit={(event) => {
              event.preventDefault();
              void save(form.status);
            }}
          >
            <header
              className={`flex shrink-0 items-center justify-between gap-3 border-b p-5 ${dark ? "border-slate-700" : "border-slate-100"}`}
            >
              <div>
                <p className="text-[10px] font-bold tracking-[.2em] text-blue-500">
                  IT NEWSROOM • EDITOR
                </p>
                <h2 id="announcement-editor" className="mt-1 text-xl font-bold">
                  {form.id ? "แก้ไขประกาศ" : "สร้างประกาศใหม่"}
                </h2>
                <p className={`mt-1 text-xs ${muted}`}>
                  ทุกครั้งที่แก้ไขเนื้อหา
                  ระบบจะสร้างเวอร์ชันใหม่ให้ผู้รับเห็นอีกครั้ง
                </p>
              </div>
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                aria-label="ปิดหน้าสร้างประกาศ"
                className={secondary}
              >
                <X size={16} />
              </button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <fieldset disabled={saving} className="min-w-0 space-y-5 p-5">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold">
                    หัวข้อประกาศ *
                  </span>
                  <input
                    value={form.title}
                    onChange={(event) => update("title", event.target.value)}
                    maxLength={160}
                    required
                    className={input}
                    placeholder="เช่น แจ้งปิดปรับปรุงระบบเครือข่าย"
                  />
                </label>
                <div
                  className={`rounded-2xl border border-dashed p-4 ${dark ? "border-slate-600 bg-slate-800/50" : "border-blue-200 bg-blue-50/40"}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold">ภาพหรือวิดีโอประกอบ</p>
                      <p className={`mt-1 text-xs ${muted}`}>
                        รูป JPG / PNG / WebP / GIF ≤ 10 MB • วิดีโอ MP4 / WebM ≤
                        50 MB
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => uploadRef.current?.click()}
                      className={secondary}
                    >
                      <ImagePlus size={15} />
                      เลือกไฟล์
                    </button>
                    <input
                      ref={uploadRef}
                      type="file"
                      accept={ANNOUNCEMENT_ACCEPT}
                      className="hidden"
                      onChange={(event) => {
                        const selected = event.target.files?.[0];
                        if (selected) {
                          if (
                            !ANNOUNCEMENT_ACCEPT.split(",").includes(
                              selected.type,
                            ) ||
                            selected.size >
                              (selected.type.startsWith("video/") ? 50 : 10) *
                                1024 *
                                1024
                          ) {
                            setFormError(
                              "ชนิดหรือขนาดไฟล์ไม่รองรับ กรุณาตรวจคำแนะนำ",
                            );
                          } else {
                            setFile(selected);
                            setFormError("");
                          }
                        }
                        event.target.value = "";
                      }}
                    />
                  </div>
                  {file || form.media_path ? (
                    <div className="mt-4">
                      <div className="overflow-hidden rounded-xl bg-slate-950">
                        {(
                          file
                            ? file.type.startsWith("video/")
                            : form.media_type === "video"
                        ) ? (
                          <video
                            src={file ? fileUrl : form.media_url}
                            controls
                            muted
                            playsInline
                            preload="metadata"
                            className="max-h-48 w-full object-contain"
                          />
                        ) : (
                          <img
                            src={file ? fileUrl : form.media_url}
                            alt="สื่อประกาศ"
                            className="max-h-48 w-full object-contain"
                          />
                        )}
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-3">
                        <p className={`truncate text-xs ${muted}`}>
                          {file?.name || form.media_path}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setFile(null);
                            setForm((previous) => ({
                              ...previous,
                              media_path: null,
                              media_type: null,
                              media_url: "",
                            }));
                          }}
                          className="shrink-0 text-xs font-semibold text-rose-500"
                        >
                          นำสื่อออก
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold">
                    ข้อความประกาศ
                  </span>
                  <textarea
                    rows={5}
                    maxLength={12000}
                    value={form.body}
                    onChange={(event) => update("body", event.target.value)}
                    className={input}
                    placeholder="รายละเอียด สิ่งที่ต้องเตรียม และช่องทางติดต่อ IT..."
                  />
                </label>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label>
                    <span className="mb-1.5 block text-xs font-semibold">
                      ความสำคัญ
                    </span>
                    <select
                      value={form.priority}
                      onChange={(event) =>
                        update("priority", event.target.value)
                      }
                      className={input}
                    >
                      {Object.entries(ANNOUNCEMENT_PRIORITIES).map(
                        ([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                  <label>
                    <span className="mb-1.5 block text-xs font-semibold">
                      สถานะ
                    </span>
                    <select
                      value={form.status}
                      onChange={(event) => update("status", event.target.value)}
                      className={input}
                    >
                      {Object.entries(STATUS_LABELS).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span className="mb-1.5 block text-xs font-semibold">
                      เริ่มแสดง (เวลาบนอุปกรณ์นี้) *
                    </span>
                    <input
                      type="datetime-local"
                      value={form.starts_at}
                      onChange={(event) =>
                        update("starts_at", event.target.value)
                      }
                      className={input}
                      required
                    />
                  </label>
                  <label>
                    <span className="mb-1.5 block text-xs font-semibold">
                      สิ้นสุด (เว้นว่างเพื่อแสดงต่อเนื่อง)
                    </span>
                    <input
                      type="datetime-local"
                      value={form.ends_at}
                      min={form.starts_at}
                      onChange={(event) =>
                        update("ends_at", event.target.value)
                      }
                      className={input}
                    />
                  </label>
                </div>
                <section
                  className={`rounded-2xl border p-4 ${dark ? "border-slate-700" : "border-slate-200"}`}
                >
                  <p className="text-sm font-bold">บทบาทผู้รับประกาศ</p>
                  <div className="mt-3 flex flex-wrap gap-4 text-sm">
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="radio"
                        name="announcement-audience"
                        checked={!chooseRoles}
                        onChange={() => setChooseRoles(false)}
                      />
                      ทุกบทบาท
                    </label>
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="radio"
                        name="announcement-audience"
                        checked={chooseRoles}
                        onChange={() => setChooseRoles(true)}
                      />
                      เลือกเฉพาะบทบาท
                    </label>
                  </div>
                  {chooseRoles ? (
                    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {ANNOUNCEMENT_ROLES.map((role) => (
                        <label
                          key={role.value}
                          className="inline-flex items-center gap-2 text-xs"
                        >
                          <input
                            type="checkbox"
                            checked={form.target_roles.includes(role.value)}
                            onChange={(event) =>
                              update(
                                "target_roles",
                                event.target.checked
                                  ? [...form.target_roles, role.value]
                                  : form.target_roles.filter(
                                      (value) => value !== role.value,
                                    ),
                              )
                            }
                          />
                          {role.label}
                        </label>
                      ))}
                    </div>
                  ) : null}
                </section>
                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 ${dark ? "border-blue-500/30 bg-blue-500/10" : "border-blue-100 bg-blue-50/70"}`}
                >
                  <input
                    type="checkbox"
                    checked={form.requires_ack}
                    onChange={(event) =>
                      update("requires_ack", event.target.checked)
                    }
                    className="mt-1"
                  />
                  <span>
                    <span className="block text-sm font-bold">
                      ต้องกดรับทราบ
                    </span>
                    <span className={`mt-1 block text-xs leading-5 ${muted}`}>
                      ผู้รับต้องกดรับทราบก่อนปิดป้าย เหมาะสำหรับประกาศสำคัญ
                    </span>
                  </span>
                </label>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label>
                    <span className="mb-1.5 block text-xs font-semibold">
                      ข้อความปุ่มลิงก์ (ไม่บังคับ)
                    </span>
                    <input
                      maxLength={60}
                      value={form.action_label}
                      onChange={(event) =>
                        update("action_label", event.target.value)
                      }
                      className={input}
                      placeholder="เช่น อ่านคู่มือการใช้งาน"
                    />
                  </label>
                  <label>
                    <span className="mb-1.5 block text-xs font-semibold">
                      ลิงก์เพิ่มเติม (ไม่บังคับ)
                    </span>
                    <input
                      value={form.action_url}
                      onChange={(event) =>
                        update("action_url", event.target.value)
                      }
                      className={input}
                      placeholder="https://... หรือ /dashboard"
                    />
                  </label>
                </div>
              </fieldset>
            </div>
            <footer
              className={`shrink-0 border-t p-4 ${dark ? "border-slate-700 bg-slate-900" : "border-slate-100 bg-white"}`}
            >
              {formError ? (
                <p
                  role="alert"
                  className="mb-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700"
                >
                  {formError}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={previewForm}
                  disabled={saving}
                  className={secondary}
                >
                  <Eye size={15} />
                  ดูตัวอย่าง
                </button>
                <button
                  type="button"
                  onClick={() => save("draft")}
                  disabled={saving}
                  className={secondary}
                >
                  เก็บเป็นฉบับร่าง
                </button>
                <button type="submit" disabled={saving} className={primary}>
                  {saving ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Check size={16} />
                  )}
                  {saving
                    ? "กำลังบันทึก..."
                    : form.status === "published"
                      ? "บันทึกและเผยแพร่"
                      : "บันทึกประกาศ"}
                </button>
                {form.status !== "published" ? (
                  <button
                    type="button"
                    onClick={() => save("published")}
                    disabled={saving}
                    className={primary}
                  >
                    เผยแพร่ประกาศ
                  </button>
                ) : null}
              </div>
            </footer>
          </form>
        </AnnouncementOverlay>
      ) : null}
      {preview ? (
        <AnnouncementModal
          item={preview}
          preview
          onClose={() => setPreview(null)}
        />
      ) : null}
    </div>
  );
}
