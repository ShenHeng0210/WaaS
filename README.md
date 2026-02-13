# WaaS Shift MVP

`Next.js + Supabase` starter for:
- Shift scheduling
- On-site incident reporting
- Multi-company membership baseline
- Role-aware permissions (`owner/manager/member`)

## 1) Prerequisites

- Node.js LTS 20+ (recommended 22 LTS)
- A Supabase project

## 2) Configure Supabase

1. Open Supabase SQL editor and run `supabase/schema.sql`.
2. In Supabase Auth, enable Email/Password provider.
3. Copy `.env.example` to `.env.local`.
4. Fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`

## 3) Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## 4) Basic flow

1. Create account on `/login`.
2. Go to `/dashboard` and create your first company.
3. Share the company `Join Code` from `/dashboard` to let others join.
4. Add shifts on `/schedule`.
5. Submit incident reports on `/report`.
6. Export shifts/OT CSV from `/schedule` using:
   - `Export YYYY-MM CSV` (current month)
   - `Export all CSV`
7. Edit/delete shifts inline from the `Recent shifts` table.
8. Role rules:
   - `owner/manager`: full shift management + report delete
   - `member`: create reports + read-only for shift/report management
9. Owner can manage team roles (`manager/member`) from `/dashboard`.

## 5) Deploy free

Deploy to Vercel Hobby:
- Push repository to GitHub
- Import project in Vercel
- Set the same env vars in Vercel

## Notes

- Current MVP uses the first membership record as active company.
- Data visibility is protected with RLS.
- Storage bucket is private.
- If your database was created before recent updates, re-run `supabase/schema.sql`
  to apply latest policies (including role-based shift/report permissions).
