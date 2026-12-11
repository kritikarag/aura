# Turning on sign-in and sync

Sync is optional for users and off until you set it up. Without it, Aura works exactly as before.
It takes about 20 minutes, and it's free while you're testing.

**How it protects people:** journal data is encrypted on the phone with a key made from the
person's *sync passphrase*. The passphrase and the key never leave their phone. Supabase (and you)
only ever store scrambled text, plus the person's email for sign-in.

## 1. Create the Supabase project
1. Sign up at [supabase.com](https://supabase.com) and create a **New project**.
2. Pick the region closest to your users (for India, **Mumbai**).
3. Save the database password somewhere safe. Aura doesn't need it.

## 2. Create the tables
1. Open **SQL Editor → New query**.
2. Paste everything from [`supabase.sql`](supabase.sql) and press **Run**.

This creates two tables (`vaults` and `items`), switches on row-level security so each person can
only ever reach their own rows, and adds the "delete my account" function.

## 3. Set up email sign-in with a code
Aura signs people in with a 6-digit code instead of a link, because links often open in a different
browser than the installed app.
1. **Authentication → Sign In / Providers → Email:** make sure it's enabled.
2. **Authentication → Email Templates:** in both **Magic Link** and **Confirm signup**, add this line
   to the email body: `Your Aura sign-in code is {{ .Token }}`
3. **Authentication → URL Configuration:** set **Site URL** to `https://aura-test-fs5z.netlify.app`
   and add the same address under **Redirect URLs**.

> Supabase's built-in email sender is meant for testing and only sends a small number of emails an
> hour. Before inviting lots of testers, connect your own email sender (SMTP) under
> **Authentication → Emails → SMTP Settings**.

## 4. Connect the app
1. **Project Settings → API:** copy the **Project URL** and the **anon / publishable key**.
2. Put them at the top of the script in `index.html`:
   ```js
   const SUPABASE_URL="https://xxxx.supabase.co";
   const SUPABASE_ANON_KEY="eyJ...";
   ```
   (Or send both to Claude.) The anon key is designed to be public, because row-level security
   protects the data. **Never share the `service_role` key** with anyone or put it in the app.

## 5. Optional: "Continue with Google"
1. In Google Cloud Console, create an **OAuth client ID** (Web application) and add
   `https://<your-project>.supabase.co/auth/v1/callback` as an authorised redirect URI.
2. In Supabase, **Authentication → Sign In / Providers → Google:** turn it on and paste the client ID and secret.
3. In `index.html`, set `const SYNC_GOOGLE=true;`.

## Things to know
- **Free projects pause after a week with no activity.** That's fine while testing. Once real people rely
  on sync, move to Supabase Pro.
- **A forgotten passphrase can't be recovered,** by design. The person's phone keeps everything, and
  "Start over with a new passphrase" erases the cloud copy and uploads the phone's data again.
- **"Delete my account and cloud copy"** removes the sign-in and every row the person owns.
  Data on their phone is left alone.
