// Mode "summary": a short overview of chosen journal entries for a therapist (Export for my therapist).

import { json } from "../http.js";
import { answer, replyLang } from "./answer.js";

export function summary(body, ctx) {
  const ents = String(body.entries || "")
    .slice(0, 12000)
    .trim();
  if (!ents) return json({ error: "empty" }, 400, ctx.h);
  const scores = String(body.scores || "").slice(0, 1500);
  const range = String(body.range || "").slice(0, 80);
  return answer(
    "summary",
    `Reply in ${replyLang(body)}.

Period: ${range}
Mood check-in scores in this period:
${scores || "(none)"}

Journal entries:
${ents}`,
    ctx,
  );
}
