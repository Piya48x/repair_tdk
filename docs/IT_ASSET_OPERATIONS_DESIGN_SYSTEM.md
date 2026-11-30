# IT Asset Operations Design System

เอกสารนี้เป็นแนวทางกลางสำหรับ 4 เมนูในกลุ่ม IT Asset Operations:

- Asset Management / จัดการทรัพย์สิน
- พนักงานและอุปกรณ์ IT
- Asset QR Center / สร้างและสแกน
- Stock Audit / ตรวจ PC & Monitor

## หลักการ

- ใช้ TDK Blue `#2b59b0` เป็นสีหลักของหัวหน้าเพจ ปุ่มหลัก ลิงก์ และ focus state
- ใช้สีเขียว เหลือง แดง และม่วงเฉพาะความหมายของสถานะ ไม่ใช้เป็นสีประจำหน้า
- พื้นหลังหน้าใช้สีจาก Dashboard ส่วน surface ใช้ขาวใน Light Mode และ `#0f172a` ใน Dark Mode
- การ์ดหลักใช้มุม `rounded-2xl`, เส้นขอบ Slate และเงาบาง
- ช่องกรอกและปุ่มใช้มุม `rounded-xl` และความสูงประมาณ 40–44px
- ระยะห่างระหว่าง section ใช้ 16px (`space-y-4`)

## โครงหน้า

ทุกหน้าควรเรียงส่วนประกอบตามลำดับนี้:

1. Page header: icon, eyebrow, title, description และ actions
2. Summary cards: 4 ช่องเมื่อพื้นที่เพียงพอ
3. Search / filters / primary workflow
4. Data table, list หรือ workspace
5. Modal หรือ drawer สำหรับรายละเอียดและการแก้ไข

## CSS scope

ครอบ root ของหน้าด้วย class `asset-operations-page` และเพิ่ม `is-dark` เมื่อใช้ Dark Mode ตัวแปรและกฎกลางอยู่ใน `src/index.css` ภายใต้หัวข้อ `IT Asset Operations design system` เพื่อให้ทั้ง 4 หน้าเปลี่ยน theme พร้อมกันได้

## กติกาสำหรับงานถัดไป

- ห้ามเพิ่มสีประจำหน้าใหม่ หากไม่ได้สื่อสถานะ
- KPI card ใช้พื้น surface กลาง แล้วใส่สีเฉพาะ icon badge
- ปุ่มหลักหนึ่งกลุ่มควรมีปุ่มทึบเพียงหนึ่งปุ่ม ที่เหลือใช้ outline/secondary
- ตารางใช้ header สี Slate อ่อน แถว hover ใช้ Blue อ่อน
- ต้องตรวจ Light Mode, Dark Mode, หน้าจอ 1366px และ Mobile ก่อนส่งงาน
