// Mode "screen": a plain-words explanation of a PHQ-9 or GAD-7 result. The score and band come from
// fixed rules in the app; the AI only explains them, and never sees the journal.

import { answer, replyLang } from "./answer.js";

function buildScreen(body) {
  const type = body.type === "gad7" ? "GAD-7 (anxiety symptoms)" : "PHQ-9 (depression symptoms)";
  const score = Math.max(0, Math.min(27, parseInt(body.score, 10) || 0));
  const band = String(body.band || "").slice(0, 40);
  const items = Array.isArray(body.items)
    ? body.items
        .slice(0, 9)
        .map(
          i =>
            `- ${String(i.q || "").slice(0, 200)}: ${String(i.a || "").slice(0, 40)} (${parseInt(i.v, 10) || 0})`,
        )
        .join("\n")
    : "";
  const diff = String(body.difficulty || "").slice(0, 60);
  return `Questionnaire: ${type}
Score: ${score} (band: ${band})
selfHarm: ${body.selfHarm === true}
How much these problems get in the way: ${diff || "not answered"}
Answers:
${items}`;
}

export const screen = (body, ctx) =>
  answer("screen", `Reply in ${replyLang(body)}.\n\n${buildScreen(body)}`, ctx);
