# Turning on AI reflections

The app itself is already online (Netlify, deployed from this repo). This guide switches on the one
piece that needs a small server: the **Aura Worker** in `worker/`. It runs every AI feature (reflections,
check-in explanations, export summaries, reading suggestions, paper summaries and Wall moderation).
The code is in `worker/src/`, one file per feature in `worker/src/modes/`.

It runs on **Cloudflare Workers AI**:
- **Free:** every account gets 10,000 Neurons a day at no charge. With the default model that's a few
  hundred requests a day, and the Worker caps itself at 250 a day to stay inside it.
- **No API key:** the Worker reaches the AI through a built-in connection, so there's no key to create,
  store or leak.
- **Private:** Cloudflare doesn't keep what's sent once the answer is returned, and doesn't use it to
  train models. The Worker itself stores and logs nothing.

---

## Step 1: Create the Worker
1. Sign up at **dash.cloudflare.com** (free).
2. Go to **Workers & Pages → Create → Create Worker**. Name it `aura-reflect` and click **Deploy**.
   This makes an empty Worker; the real code goes up from your laptop in Step 5.

## Step 2: Connect it to Workers AI
1. In the Worker, open **Settings → Bindings → Add → Workers AI**.
2. Set the variable name to `AI` (capital letters) and save.

## Step 3: Settings
In **Settings → Variables and Secrets**, add:
- `ALLOWED_ORIGIN` (Text): `https://aura-test-fs5z.netlify.app` (no slash at the end)
- Optional: `PER_USER_DAILY` (default 10), `GLOBAL_DAILY` (default 250), `MODEL`
  (default `@cf/google/gemma-4-26b-a4b-it`, which handles Hindi well)
- Optional: `EVAL_KEY` (Secret), any random password, so `evals/eval_reflections.py` can run its 43
  cases without hitting the per-person limit. Set the same value in your terminal as `EVAL_KEY`.

- Optional, for Learn's book suggestions: `GOOGLE_BOOKS_KEY` (Secret) if Google's free shared quota
  ever runs short, and `REC_PROVIDER=gemini` plus `GEMINI_API_KEY` (Secret) to use Gemini's free tier
  for suggestions only (Google may use free-tier inputs to improve its products, so it's off by default).
- Recommended, for Learn's research papers: `OPENALEX_KEY` (Secret). OpenAlex needs a free API key
  since February 2026: make an account at openalex.org, verify your email, and copy the key from
  Settings → API key. Without it, research papers often come back empty.

A reflection uses about 14 of the 10,000 free neurons a day, so `GLOBAL_DAILY` up to about 650 stays
free. When it's reached, people see "Aura's free reflections are used up for today" and nothing is charged.

Recommended: **Storage & Databases → KV → Create namespace** called `aura-limits`, then in the Worker's
**Settings → Bindings → Add → KV namespace**, variable name `AURA_LIMITS`. This keeps the daily limits
reliable across restarts.

## Step 4: Get the tools on your laptop (once)
1. Install **Node.js** (the LTS version) from nodejs.org.
2. In a terminal, from the repository:
   ```bash
   cd worker
   npm install          # installs wrangler, Cloudflare's deploy tool, into worker/node_modules
   npx wrangler login   # opens Cloudflare in your browser; approve it there
   ```
3. If you made the `AURA_LIMITS` KV namespace, open it in the dashboard, copy its **ID**, and paste it
   into `worker/wrangler.toml` where the file says so (remove the `#` from those three lines).
   **Do this before deploying:** wrangler sets the Worker's bindings from `wrangler.toml`, so a KV
   binding that isn't listed there is dropped. Your Variables and Secrets are kept either way.

## Step 5: Deploy
```bash
cd worker
npx wrangler deploy
```
Wrangler joins all the files in `src/` into one and uploads it. Run the same command after any change.
To try it on your laptop first, `npx wrangler dev` runs it locally.

Can't install Node? `npx` needs it too, so ask Claude for a single bundled file instead, and paste
that into the dashboard's **Edit code** screen as before.

## Step 6: Connect the app
Copy your Worker's address (for example `https://aura-reflect.yourname.workers.dev`) and either send it to
Claude or put it in `app/js/base/config.js`:
```js
const REFLECT_URL="https://aura-reflect.yourname.workers.dev";
```
The address isn't a secret.

## Step 7: Test it
- Write an entry and tap **Reflect with Aura**. "Couldn't reflect" usually means `ALLOWED_ORIGIN` doesn't
  exactly match the site, or the Workers AI binding isn't named `AI`.
- Do a mood check-in (Support tab) and tap **Explain my result**.
- Run the eval: `python evals/eval_reflections.py https://aura-reflect.yourname.workers.dev`. It scores 43
  tricky entries and saves the results, so you can compare after any prompt or model change.

## Optional: use Claude instead
If Workers AI reflections aren't good enough, the same Worker can use Claude:
1. Create a key at **platform.claude.com → API keys**, and set a monthly spend limit.
2. Add `ANTHROPIC_API_KEY` (type **Secret**) and `PROVIDER` = `anthropic`. `MODEL` then defaults to `claude-haiku-5-5`.

Never paste the key into chat, the app or GitHub. It only goes into Cloudflare as a Secret.

## Before posting publicly
- Say clearly that it's an early test version, for adults 18+, and not a replacement for therapy.
- Mention that reflections and explanations are written by AI and only happen when someone taps the button.
- The doctor-alert rules, the Learn cards and the mood check-in wording haven't been reviewed by a clinician yet.
