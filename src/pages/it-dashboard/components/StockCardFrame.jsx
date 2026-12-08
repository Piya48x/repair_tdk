import React from "react";
import { FileImage } from "lucide-react";

// Shared image, typography and surfaces for stock, lot and issue history cards.
export default function StockCardFrame({ theme, image, title, category, code, badge, onPreview, children, actions }) {
  const dark = theme === "dark";
  return (
    <article className={`group flex min-w-0 flex-col overflow-hidden rounded-2xl border transition-shadow hover:shadow-lg ${dark ? "border-slate-700 bg-slate-900" : "border-slate-200 bg-white shadow-sm"}`}>
      <div className={`relative flex h-44 items-center justify-center border-b p-5 ${dark ? "border-slate-700 bg-slate-800/50" : "border-slate-100 bg-slate-50/80"}`}>
        {image ? (
          <button type="button" onClick={() => onPreview(image)} className="h-full w-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500" aria-label={`ดูรูป ${title}`}>
            <img src={image.file_url} alt={title || "อุปกรณ์"} loading="lazy" className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-105" />
          </button>
        ) : (
          <div className={`flex flex-col items-center gap-2 ${dark ? "text-slate-400" : "text-slate-500"}`}><FileImage size={36} strokeWidth={1.3} /><span className="text-xs">ยังไม่มีรูปอุปกรณ์</span></div>
        )}
        {badge ? <div className="absolute left-3 top-3">{badge}</div> : null}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className={`mb-1.5 text-xs font-medium ${dark ? "text-blue-300" : "text-blue-700"}`}>{category || "อุปกรณ์ IT"}</p>
        <h4 className={`min-h-[3rem] break-words text-sm font-bold leading-6 ${dark ? "text-slate-100" : "text-slate-900"}`}>{title || "ไม่ระบุชื่ออุปกรณ์"}</h4>
        <p className={`mt-1 break-all text-[11px] ${dark ? "text-slate-400" : "text-slate-500"}`}>{code || "ไม่ระบุรหัส"}</p>
        {children}
        <div className="mt-auto pt-4">{actions}</div>
      </div>
    </article>
  );
}
