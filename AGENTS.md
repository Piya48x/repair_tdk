# Repair TDK

ระบบภายในสำหรับแจ้งซ่อม IT จัดการทรัพย์สินและสต็อก ยืมโน้ตบุ๊ก จองห้อง และดูรายงาน ใช้ React, Vite, Tailwind CSS และ Supabase รันคำสั่งจากโฟลเดอร์ `repair_tdk` ซึ่งเป็น Git root

## เริ่มอ่านตามงาน

- เส้นทางและสิทธิ์: `src/App.jsx`, `src/components/ProtectedRoute.jsx`, `src/lib/roleAccess.js`
- งานแจ้งซ่อม: `src/pages/CreateTicket.jsx`, `src/pages/TicketHistory.jsx`, `src/pages/ITDashboard.jsx` และ `src/pages/it-dashboard/`
- ทรัพย์สิน สต็อก และบัญชีผู้ใช้: `src/pages/it-dashboard/pages/` และ `src/pages/it-dashboard/services/`
- ยืมโน้ตบุ๊กและจองห้อง: `src/pages/NotebookCenter.jsx`, `src/services/notebookBorrowService.js`, `src/pages/MeetingRoomBooking.jsx`
- รายงานและส่งออก: `src/pages/reports/`, `src/components/reports/`, `src/services/reportService.js` งาน Gatepass sync ดู `scripts/GATEPASS_AUTO_SYNC.md`
- Supabase: `src/lib/supabaseClient.js`, สคีมาเริ่มต้นใน `src/lib/schema.sql`, ไฟล์ SQL ตามฟีเจอร์ใน `database/` ส่วน API ประวัติงานซ่อมดู `cloudflare/ticket-history-api/README.md`
- ภาษาและสไตล์: `src/i18n/`, `src/index.css`, `tailwind.config.cjs` ใช้รูปแบบคำแปลและ UI ของหน้าที่แก้

## ทำงานและตรวจผล

- ใช้ `rg` หา route, component หรือตารางที่เกี่ยวข้องก่อน แล้วอ่านเฉพาะไฟล์และช่วงบรรทัดที่จำเป็น ข้าม `node_modules/`, `dist/`, logs และไฟล์ zip สำหรับงานแก้ source
- ตั้งค่าเครื่องตาม `README.md` ใช้ `npm install` เมื่อต้องลง dependencies และ `npm run dev` เพื่อรันในเครื่อง อย่าเปิดหรือพิมพ์ค่าใน `.env` เมื่อชื่อคีย์จากคู่มือหรือโค้ดเพียงพอ
- เมื่อต้องตรวจ build บน PowerShell ใช้ `npm.cmd run build -- --outDir (Join-Path ([IO.Path]::GetTempPath()) ('repair-tdk-' + [guid]::NewGuid()))` เพราะ `dist/` อยู่ใน Git และ build ปกติจะเขียนทับไฟล์ในนั้น
- ตรวจ `git status --short` ก่อนแก้ และเก็บขอบเขตการเปลี่ยนแปลงตามงาน หากแก้สิทธิ์หรือข้อมูล ให้ตรวจ route guard, role และ Supabase RLS ที่เกี่ยวข้อง
