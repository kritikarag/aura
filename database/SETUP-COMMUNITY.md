# Switching on the community Wall

The Wall is free to run: it uses your Supabase free project (the same one as sync) and your free
Cloudflare Worker (for the AI safety check). It takes about 15 minutes. Do the sync setup first
([SETUP-SYNC.md](SETUP-SYNC.md)) and the Worker setup ([worker/SETUP.md](../worker/SETUP.md)).

Nothing secret ever goes into the app or GitHub. The only secret is a random password shared between
your database and your Worker.

## 1. Make the community secret

Make up a long random password, for example by mashing 40 letters and numbers, or using a password
manager's generator. Keep it somewhere safe. You'll paste it in two places below.

## 2. Create the tables (Supabase)

1. Supabase → your project → **SQL Editor** → **New query**.
2. Paste everything from [`community.sql`](community.sql) and click **Run**.
3. New query, paste this with your secret in place of the dots, and run it:

   ```sql
   insert into community_secret (secret) values ('...your secret...');
   ```

## 3. Make yourself the moderator

1. Open Aura, go to the **Wall** tab once it's on (or Settings → sync) and sign in with your email.
2. In Supabase → SQL Editor, run this with your email:

   ```sql
   insert into moderators select id from auth.users where email = 'you@example.com';
   ```

From then on you'll see a **Review queue** at the top of the Wall: anything reported or held back
appears there with **Show it**, **Remove** and **Ban the writer**.

## 4. Give the Worker what it needs (Cloudflare)

Cloudflare → Workers & Pages → **aura-reflect** → **Settings** → **Variables and Secrets** → **Add**:

| Type   | Name                | Value                                                        |
| ------ | ------------------- | ------------------------------------------------------------ |
| Text   | `SUPABASE_URL`      | your Supabase project URL (Settings → API)                   |
| Text   | `SUPABASE_ANON_KEY` | the **anon public** key (never the `service_role` key)       |
| Secret | `COMMUNITY_SECRET`  | the secret from step 1                                        |

Click **Deploy**.

## 5. Switch it on in the app

In `app/js/base/config.js` set `const COMMUNITY = true;`. (Or tell Claude and it will do it.)

## Your few minutes a day as moderator

- Open the Wall and check the **Review queue**.
- **Show it** if a report was a mistake, **Remove** if it breaks the rules, **Ban the writer** for
  cruelty, harassment, selling things or trying to contact people privately.
- Indian IT rules expect a platform like this to name someone people can complain to and to act on
  complaints within about a day. Put a contact email in the app's footer or Help screen (for
  example a free address just for Aura) and check it with the queue.

## How it keeps people safe

- **Every post, reply and status is checked before it appears.** Phone numbers, emails, links and
  social handles are refused outright. Then the AI sorts each message into ok, crisis, unsafe,
  unkind (replies only) or unsure.
- **Crisis posts stay private.** If a post sounds like someone may be in danger, it's saved so only
  they can see it, and they're shown Tele-MANAS (14416) and 112 straight away. A reply in crisis
  isn't saved at all. A list of crisis phrases backs up the AI, so it can't miss the obvious ones.
- **Unsure means review.** If the AI can't decide, or is unavailable, the post waits in your queue.
- **Three reports hide anything** until you look.
- **Nobody can see who wrote what.** The database never lets the app read the author, only a
  random nickname like "Quiet Fern". Posting goes through the Worker with a secret, so nobody can
  skip the safety check by talking to the database directly.
- **Limits:** 10 posts and 30 replies per person per day, and the AI checks share the Worker's free
  daily allowance with reflections.

## Costs

Free on Supabase's free plan and Cloudflare's free plan at launch size. Supabase's free plan pauses
a project after a week with no activity; any visit wakes it. Each AI check uses a few neurons of the
10,000 free each day.
