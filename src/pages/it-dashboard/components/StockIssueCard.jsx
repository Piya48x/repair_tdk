import React from "react";
import { ArrowUpRight, Clock3, MapPin, Package, Paperclip, PencilLine, Trash2 } from "lucide-react";
import StockCardFrame from "./StockCardFrame";

const quantityFormat = new Intl.NumberFormat("th-TH");

export default function StockIssueCard({ item, image, evidence, entryMeta, issueSummary, latestIssueLabel, availabilityLabel, availabilityClass, theme, onPreview, onHistory, onIssue, mode = "issue", onEdit, onDelete, deleting = false }) {
  const dark = theme === "dark";
  const quantity = Number(item.quantity_on_hand || 0);
  const unit = item.unit || "ชิ้น";
  const muted = dark ? "text-slate-400" : "text-slate-500";
  const border = dark ? "border-slate-700" : "border-slate-100";
  const receive = mode === "receive";
  const secondaryButton = `inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-medium transition disabled:opacity-40 ${dark ? "border-slate-700 text-slate-300 hover:bg-slate-800" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`;

  return (
    <StockCardFrame theme={theme} image={image} title={item.item_name} category={item.category_th || item.category_en || item.item_category} code={item.reference_item_code || item.stock_code} onPreview={onPreview}
      badge={<span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${availabilityClass}`}>{availabilityLabel}</span>}
      actions={<>
        <button type="button" onClick={() => receive ? onEdit(item) : onIssue(item)} disabled={receive ? deleting : quantity <= 0} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2b59b0] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#244a95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500">
          {receive ? <><PencilLine size={16} />แก้ไข / ตรวจ lot</> : <>{quantity <= 0 ? "สินค้าหมด ยังเบิกไม่ได้" : "เบิกอุปกรณ์"}{quantity > 0 ? <ArrowUpRight size={17} /> : null}</>}
        </button>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {receive ? <button type="button" onClick={() => onDelete(item)} disabled={deleting} className={`${secondaryButton} text-rose-500`}><Trash2 size={14} />{deleting ? "กำลังลบ..." : "ลบรายการ"}</button> : <button type="button" onClick={() => onHistory(item)} className={secondaryButton}><Clock3 size={14} />ประวัติเบิก</button>}
          <button type="button" onClick={() => evidence && onPreview(evidence)} disabled={!evidence} className={secondaryButton}><Paperclip size={14} />{evidence ? "ดูหลักฐาน" : "ไม่มีหลักฐาน"}</button>
        </div>
      </>}
    >
        <div className={`mt-4 flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 ${quantity <= 0 ? dark ? "border-rose-500/25 bg-rose-500/10" : "border-rose-100 bg-rose-50" : dark ? "border-slate-700 bg-slate-800/60" : "border-slate-100 bg-slate-50"}`}>
          <div>
            <p className={`text-xs ${muted}`}>คงเหลือพร้อมเบิก</p>
            <p className={`mt-1 text-3xl font-bold tabular-nums ${quantity <= 0 ? "text-rose-500" : dark ? "text-slate-100" : "text-slate-900"}`}>{quantityFormat.format(quantity)} <span className={`text-xs font-medium ${muted}`}>{unit}</span></p>
          </div>
          <div className={`text-right text-xs ${muted}`}><Package size={19} className="mb-1 ml-auto" /><p>ขั้นต่ำ {quantityFormat.format(Number(item.minimum_quantity || 0))} {unit}</p></div>
        </div>

        <div className={`mt-3 flex min-w-0 items-center gap-2 text-xs ${muted}`}><MapPin size={14} className="shrink-0" /><span className="break-words">ที่เก็บ: {item.location || "ยังไม่ระบุ"}</span></div>
        {receive ? <div className={`mt-3 rounded-xl border px-3 py-2.5 text-xs leading-5 ${dark ? "border-blue-500/20 bg-blue-500/10 text-blue-200" : "border-blue-100 bg-blue-50/60 text-blue-800"}`}><p className="font-semibold">รับเข้า {entryMeta.dateLabel} • {entryMeta.timeLabel} น.</p><p className="mt-0.5 break-all">lot: {item.lot_number || "ไม่ระบุ"}</p><p className="break-all">อ้างอิง: {entryMeta.sourceLabel}</p></div> : null}
        <details className={`mt-3 border-t pt-3 text-xs ${border} ${muted}`}>
          <summary className={`cursor-pointer rounded py-1 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${dark ? "text-slate-300" : "text-slate-600"}`}>รายละเอียด lot และการเบิก</summary>
          <dl className="mt-2 space-y-2 pb-1 leading-5">
            <div><dt className="font-semibold">รหัส stock / lot</dt><dd className="break-all">{item.stock_code || "-"}{item.lot_number ? ` / ${item.lot_number}` : ""}</dd></div>
            <div><dt className="font-semibold">นำเข้าระบบ</dt><dd>{entryMeta.dateLabel} • {entryMeta.timeLabel} น.</dd></div>
            <div><dt className="font-semibold">เลขอ้างอิง</dt><dd className="break-all">{entryMeta.sourceLabel}</dd></div>
            <div><dt className="font-semibold">เบิกล่าสุด</dt><dd>{latestIssueLabel}</dd></div>
            <div><dt className="font-semibold">เบิกสะสม</dt><dd>{quantityFormat.format(issueSummary?.totalIssued || 0)} {unit} • {quantityFormat.format(issueSummary?.issueCount || 0)} ครั้ง</dd></div>
          </dl>
        </details>

    </StockCardFrame>
  );
}
