# Web Push Notifications

ระบบนี้รองรับการแจ้งเตือนข้อความแชทและ Ticket บน Desktop, Android และ iPhone/iPad ขณะเว็บอยู่เบื้องหลังหรือปิดอยู่ โดยใช้ Service Worker + Web Push + Supabase Edge Function

## เหตุการณ์ที่ส่งแจ้งเตือน

- ข้อความใหม่ในแชทส่วนตัวและแชทกลุ่ม (`chat_messages`)
- ข้อความใหม่ในแชทของ Ticket (`ticket_messages`)
- Ticket ใหม่สำหรับ IT Support, IT Manager และ Admin
- การเปลี่ยนสถานะ ผู้รับผิดชอบ หรือความสำคัญของ Ticket

ข้อความบนหน้าจอล็อกจะแสดงแบบไม่เปิดเผยเนื้อหาแชทเป็นค่าเริ่มต้น (`show_preview = false`) และการกดแจ้งเตือนจะเปิดห้องแชทหรือ Ticket ที่เกี่ยวข้อง

## 1. สร้าง VAPID keys

รันจากเครื่องผู้ดูแล (ทำครั้งเดียวต่อระบบ):

```bash
npx web-push generate-vapid-keys
```

เก็บ Private Key ไว้ใน Supabase Secrets เท่านั้น ห้ามใส่ใน `.env` ฝั่งเว็บหรือ commit ลง Git

เพิ่ม Public Key ใน `.env` ของ Vite:

```dotenv
VITE_VAPID_PUBLIC_KEY=PUBLIC_KEY_FROM_COMMAND
```

## 2. ติดตั้งฐานข้อมูล

รันไฟล์ต่อไปนี้ใน Supabase SQL Editor:

```text
database/20261207_web_push_notifications.sql
```

ตาราง `push_subscriptions` เปิด RLS และผู้ใช้มองเห็นได้เฉพาะอุปกรณ์ของตนเอง การลงทะเบียนใช้ RPC เพื่อย้าย endpoint มายังบัญชีที่ล็อกอินล่าสุดอย่างปลอดภัย

## 3. ตั้งค่าและ deploy Edge Function

สร้าง secret แบบสุ่มที่ยาวอย่างน้อย 32 ตัวอักษร แล้วตั้งค่า:

```bash
supabase secrets set VAPID_PUBLIC_KEY="..." VAPID_PRIVATE_KEY="..." VAPID_SUBJECT="mailto:it@example.com" WEBHOOK_SECRET="..."
supabase functions deploy push-notifications --no-verify-jwt
```

`SUPABASE_URL` และ `SUPABASE_SERVICE_ROLE_KEY` มีอยู่ใน Edge Function environment ของ Supabase อยู่แล้ว

## 4. สร้าง Database Webhooks

ใน Supabase Dashboard ไปที่ **Database > Webhooks** และสร้าง webhook ไปยัง Edge Function `push-notifications` ดังนี้:

| Table | Events |
| --- | --- |
| `chat_messages` | `INSERT` |
| `ticket_messages` | `INSERT` |
| `tickets` | `INSERT`, `UPDATE` |

ทุก webhook ต้องเพิ่ม HTTP header:

```text
x-webhook-secret: ค่าเดียวกับ WEBHOOK_SECRET
```

ตั้ง timeout อย่างน้อย 5 วินาทีเพื่อให้มีเวลาส่งไปหลายอุปกรณ์ Edge Function จะลบ subscription ที่ Push provider ตอบกลับว่า `404` หรือ `410` ให้อัตโนมัติ

## 5. วิธีเปิดใช้บนอุปกรณ์

- Desktop/Android: เปิดแชท แล้วกดไอคอนกระดิ่งบนหัวหน้าต่าง จากนั้นอนุญาต Notification
- iPhone/iPad: ใช้เมนู Share > Add to Home Screen, เปิดเว็บจากไอคอนบน Home Screen แล้วจึงกดกระดิ่ง (ต้องใช้ iOS/iPadOS 16.4 ขึ้นไป)
- ต้องใช้งานผ่าน HTTPS; `localhost` ใช้ทดสอบได้ตามข้อยกเว้นของเบราว์เซอร์

## ตรวจสอบ

1. เปิดแจ้งเตือนบนอุปกรณ์ผู้รับ
2. ล็อกหน้าจอหรือปิดหน้าเว็บ
3. ส่งข้อความจากอีกบัญชี หรือสร้าง/อัปเดต Ticket
4. ตรวจ Edge Function logs และ Database Webhook delivery history หากไม่เด้ง

หากหน้าเว็บกำลังมองเห็นอยู่ Service Worker จะไม่สร้าง system notification ซ้ำ เพราะ UI Realtime ในหน้าเว็บแสดงเหตุการณ์นั้นอยู่แล้ว
