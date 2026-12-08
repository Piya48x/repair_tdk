import React from "react";
import { CheckCircle2, Clock3, Package, Paperclip } from "lucide-react";
import StockCardFrame from "./StockCardFrame";

const numberFormat = new Intl.NumberFormat("th-TH");

export default function StockIssueHistoryCard({ log, item, image, requesterName, requesterAvatar, fallbackAvatar, dateLabel, theme, onPreview, onEvidence }) {
  const dark = theme === "dark";
  const muted = dark ? "text-slate-400" : "text-slate-500";
  const attachments = Array.isArray(log.issue_attachments) ? log.issue_attachments : [];
  return (
    <StockCardFrame theme={theme} image={image} title={log.item_name_snapshot || item?.item_name} category={item?.category_th || item?.category_en || item?.item_category || "ประวัติการเบิกอุปกรณ์"} code={log.stock_code_snapshot} onPreview={onPreview}
      badge={<span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${dark ? "border-blue-500/30 bg-slate-900 text-blue-300" : "border-blue-200 bg-blue-50 text-blue-700"}`}><CheckCircle2 size={13} />บันทึกการเบิกแล้ว</span>}
      actions={<button type="button" onClick={() => onEvidence(attachments)} disabled={!attachments.length} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2b59b0] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#244a95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"><Paperclip size={16} />{attachments.length ? `ดูหลักฐาน ${numberFormat.format(attachments.length)} ไฟล์` : "ไม่มีหลักฐานแนบ"}</button>}
    >
      <div className={`mt-4 flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 ${dark ? "border-slate-700 bg-slate-800/60" : "border-slate-100 bg-slate-50"}`}>
        <div><p className={`text-xs ${muted}`}>จำนวนที่เบิก</p><p className={`mt-1 text-3xl font-bold tabular-nums ${dark ? "text-slate-100" : "text-slate-900"}`}>{numberFormat.format(Number(log.quantity || 0))} <span className={`text-xs font-medium ${muted}`}>{log.unit_snapshot || "ชิ้น"}</span></p></div>
        <Package size={22} className={muted} />
      </div>
      <div className={`mt-3 flex items-center gap-2 text-xs ${muted}`}><Clock3 size={14} className="shrink-0" /><span>{dateLabel}</span></div>
      <div className={`mt-3 flex items-center gap-3 border-t pt-3 ${dark ? "border-slate-700" : "border-slate-100"}`}>
        <img src={requesterAvatar} alt="" onError={(event) => { if (event.currentTarget.src !== fallbackAvatar) event.currentTarget.src = fallbackAvatar; }} className="h-10 w-10 shrink-0 rounded-full border border-slate-200 bg-white object-cover" />
        <div className="min-w-0"><p className={`break-words text-sm font-semibold ${dark ? "text-slate-100" : "text-slate-900"}`}>{requesterName}</p><p className={`mt-0.5 break-words text-xs ${muted}`}>{log.requester_emp_id || "ไม่ระบุรหัส"}{log.requester_department ? ` • ${log.requester_department}` : ""}</p></div>
      </div>
      <details className={`mt-3 border-t pt-3 text-xs ${dark ? "border-slate-700 text-slate-400" : "border-slate-100 text-slate-500"}`}>
        <summary className="cursor-pointer rounded py-1 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">วัตถุประสงค์และรายละเอียด</summary>
        <dl className="mt-2 space-y-2 pb-1 leading-5">
          <div><dt className="font-semibold">วัตถุประสงค์</dt><dd className="whitespace-pre-wrap break-words">{log.purpose || "ไม่ระบุ"}</dd></div>
          {log.notes ? <div><dt className="font-semibold">หมายเหตุ</dt><dd className="whitespace-pre-wrap break-words">{log.notes}</dd></div> : null}
          <div><dt className="font-semibold">ผู้บันทึก</dt><dd>{log.issued_by_name || "ไม่ระบุ"}</dd></div>
        </dl>
      </details>
    </StockCardFrame>
  );
}
