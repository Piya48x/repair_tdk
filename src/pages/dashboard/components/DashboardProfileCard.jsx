import React from "react";
import { Building2, ExternalLink, Hash, Mail, Phone, Settings, ShieldCheck, User } from "lucide-react";

export default function DashboardProfileCard({ profile, avatarUrl, roleLabel, isDarkTheme, labels, onViewImage, onViewDetails, containerClassName = "" }) {
  const muted = isDarkTheme ? "text-slate-400" : "text-slate-500";
  const fields = [
    { key: "department", icon: Building2, label: labels.department, value: profile?.department || labels.notSpecified },
    { key: "employee", icon: Hash, label: labels.employeeId, value: profile?.employee_code || labels.notSpecified },
    { key: "phone", icon: Phone, label: labels.phone, value: profile?.phone || labels.noPhone },
    { key: "email", icon: Mail, label: labels.email, value: profile?.email || labels.noEmail },
  ];

  return (
    <section aria-label={labels.profileAlt} data-dashboard-profile className={`flex min-w-0 flex-col overflow-hidden rounded-[28px] border shadow-lg ${isDarkTheme ? "border-slate-700 bg-slate-900" : "border-blue-100 bg-white"} ${containerClassName}`}>
      <div className="relative h-16 shrink-0 overflow-hidden bg-gradient-to-br from-[#163e86] via-[#2b59b0] to-indigo-500 sm:h-24">
        <div aria-hidden="true" className="absolute -right-6 -top-14 h-40 w-40 rounded-full border-[18px] border-white/10" />
        <div aria-hidden="true" className="absolute bottom-1 right-4 text-4xl font-black tracking-tight text-white/10">TDK</div>
        <div className="relative flex items-center justify-between gap-3 px-4 pt-3 sm:px-6"><span className="text-[9px] font-bold tracking-[.14em] text-blue-100">EMPLOYEE PROFILE</span><span className="inline-flex max-w-[50%] items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[9px] font-semibold text-white"><ShieldCheck size={12} className="shrink-0" /><span className="truncate">{roleLabel}</span></span></div>
      </div>

      <div className="relative flex flex-col px-4 pb-4 sm:px-6 sm:pb-5">
        <div className="-mt-6 mb-3 flex justify-center sm:-mt-9">
          <button type="button" onClick={onViewImage} disabled={!avatarUrl} aria-label={labels.profileAlt} className={`group relative h-20 w-20 shrink-0 overflow-hidden rounded-3xl border-[6px] shadow-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 disabled:cursor-default sm:h-28 sm:w-28 ${isDarkTheme ? "border-slate-800 bg-slate-800" : "border-white bg-blue-50"}`}>
            {avatarUrl ? <><img src={avatarUrl} alt={labels.profileAlt} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" /><span className="absolute inset-0 flex items-center justify-center bg-slate-950/35 text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100"><ExternalLink size={19} /></span></> : <span className={`flex h-full w-full items-center justify-center ${isDarkTheme ? "text-slate-400" : "text-blue-400"}`}><User size={36} strokeWidth={1.5} /></span>}
          </button>
        </div>

        <div className="mb-4 text-center">
          <h2 className={`break-words text-base font-black sm:text-xl ${isDarkTheme ? "text-slate-100" : "text-slate-900"}`}>{profile?.full_name || labels.noName}</h2>
          <p className={`mt-1 break-words text-xs font-bold uppercase tracking-widest ${isDarkTheme ? "text-blue-300" : "text-blue-700"}`}>{profile?.position || labels.employee}</p>
        </div>

        <dl className="grid grid-cols-2 gap-2">
          {fields.map(({ key, icon: Icon, label, value }) => (
            <div key={key} className={`flex min-w-0 items-center gap-2.5 rounded-xl p-2.5 ${key === "department" || key === "email" ? "col-span-2" : ""} ${isDarkTheme ? "bg-slate-800/80" : "bg-[#EEF3FF]/70"}`}>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#2b59b0] to-[#244a95] text-white"><Icon size={15} /></span>
              <div className="min-w-0"><dt className={`text-[10px] font-bold uppercase ${muted}`}>{label}</dt><dd className={`mt-0.5 break-words text-xs font-bold leading-5 [overflow-wrap:anywhere] ${isDarkTheme ? "text-slate-200" : "text-slate-700"}`}>{value}</dd></div>
            </div>
          ))}
        </dl>

        <div className="flex justify-end pt-3">
          <button type="button" onClick={onViewDetails} aria-label={labels.profileShow} title={labels.profileShow} className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${isDarkTheme ? "border-slate-600 bg-slate-900 text-slate-100 hover:bg-slate-800" : "border-slate-200 bg-white text-[#2b59b0] hover:bg-blue-50"}`}><Settings size={14} /></button>
        </div>
      </div>
    </section>
  );
}
