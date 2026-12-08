# Phatcha Auth Reset (Vite + React + Supabase + Tailwind)

## Setup

1. Install deps:
```bash
npm install
```

2. Create `.env` with:
```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=public-anon-key
VITE_VAPID_PUBLIC_KEY=public-web-push-vapid-key
```

3. Add Redirect URL in Supabase Auth settings:
   - http://localhost:5173/reset-password

4. Run dev:
```bash
npm run dev
```

## Push notifications

การตั้งค่าแจ้งเตือนแชทและ Ticket สำหรับ Desktop/หน้าจอล็อกมือถือ ดู [docs/PUSH_NOTIFICATIONS.md](docs/PUSH_NOTIFICATIONS.md)
