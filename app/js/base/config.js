/* Aura · config.js
   Settings you fill in after deploying: the AI reflection Worker's address, the community switch, and the Supabase project for optional sync. */

/* ===== Set these two after deploying ===== */
const REFLECT_URL = "https://aura-reflect.260202kritika.workers.dev"; // your Cloudflare Worker URL, e.g. "https://aura-reflect.yourname.workers.dev"
const COMMUNITY = false; // The anonymous Wall. Turn on after following database/SETUP-COMMUNITY.md (needs Supabase and the Worker).
const CIRCLES = false; // Small groups, meetups and booking help: still a demo, nothing reaches other people.
// Hindi is paused: the current translations are too literal. They stay in strings.js so they can be
// rewritten in natural, spoken Hindi, reviewed by a native speaker, and switched back on here.
// (The official Hindi PHQ-9 and GAD-7 wording in checkin.js is validated and can be reused as is.)
const HINDI = false;
/* ========================================== */

/* Optional sign-in and encrypted sync across devices (Supabase).
   Fill in the two values from your Supabase project (Project settings → API). The anon key is meant
   to be public: row-level security in database/sync.sql makes sure each person only reaches their own rows.
   Journal data is encrypted on the phone with a key made from the person's sync passphrase, so the
   server (and you) only ever see scrambled text. Leave the URL empty and the sync section stays hidden. */
const SUPABASE_URL = "";
const SUPABASE_ANON_KEY = "";
const SYNC_GOOGLE = false; // set to true once Google sign-in is switched on in Supabase
