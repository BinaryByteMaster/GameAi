# Putting GameAkashic AI online (free plans)

Website: **Vercel** (Hobby, free). API: **Render** (free web service, Singapore). Database and sign-in: the existing **Supabase** project.

Render's free API goes to sleep after 15 minutes with no visits; the next visit wakes it in about a minute.
Never paste keys or passwords into chat or commit them; enter them only in the Vercel, Render and Supabase dashboards.

## 1. API on Render
1. Sign up at render.com with GitHub and allow access to the `gameai` repository.
2. New > Blueprint, pick the repository and branch `claude/project-thread-sr0e68`. Render reads `render.yaml`.
3. When asked for the secret values:
   - `DATABASE_URL`: Supabase dashboard > Connect > **Session pooler** connection string (IPv4; Render can't use the direct IPv6 address). Replace `[YOUR-PASSWORD]` with the database password.
   - `SUPABASE_SECRET_KEY`: Supabase > Project Settings > API Keys > secret key.
   - `CORS_ORIGINS`: the Vercel address from step 2 (you can set it after step 2 and redeploy).
4. When it's live, `https://<your-api>.onrender.com/api/v1/health/live` shows `{"status":"ok"}`.

## 2. Website on Vercel
1. Sign up at vercel.com with GitHub, Add New > Project, pick `gameai`.
2. Root Directory: `frontend`. Production branch: `claude/project-thread-sr0e68` (Settings > Git).
3. Environment variables:
   - `NEXT_PUBLIC_API_URL` = the Render address, e.g. `https://gameakashic-api.onrender.com`
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://fknmvbcnrgznqnxcdhvw.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = the publishable key (starts with `sb_publishable_`)
4. Deploy. Then put the Vercel address in Render's `CORS_ORIGINS`.

## 3. Sign-in settings
- Supabase > Authentication > URL Configuration: Site URL = the Vercel address; add `https://<vercel-address>/**` to Redirect URLs (keep `http://localhost:3000/**` for the laptop).
- Facebook app > Basic: Privacy Policy URL `https://<vercel-address>/privacy`, Terms URL `/terms`, User data deletion > Data deletion instructions URL `/data-deletion`. Add the Vercel domain to App Domains.
- Google Cloud > OAuth consent screen: add the Vercel domain and the privacy and terms links.
