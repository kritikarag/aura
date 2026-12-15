// Safety checks that run before anything is shown or published.
// CRISIS and CONTACT are fixed rules the AI can't overrule; moderate() asks the AI about the rest.

import { MOD_RULES } from "./prompts.js";
import { textOf } from "./models.js";

// Phone numbers, emails, links and social handles: people asking to move off the platform.
export const CONTACT =
  /(\+?91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b|[\w.+-]+@[\w-]+\.[a-z]{2,}|https?:\/\/|www\.|\b(insta(gram)?|snap(chat)?|telegram|whats\s?app|dm me|text me|call me)\b|(^|\s)@[a-z0-9_.]{3,}/i;

// A backstop the AI can't overrule: these always count as crisis.
export const CRISIS =
  /\b(kill myself|end (my life|it all)|suicid|want to die|wanna die|don'?t want to (live|be alive|be here)|self[- ]?harm|cut(ting)? myself|no reason to live|better off without me|marna chahta|marna chahti|mar jaun)/i;

export async function moderate(env, kind, text) {
  if (CONTACT.test(text)) return "contact";
  if (CRISIS.test(text)) return "crisis";
  const model = env.MODEL || "@cf/google/gemma-4-26b-a4b-it";
  try {
    const res = await env.AI.run(model, {
      messages: [
        { role: "system", content: MOD_RULES },
        { role: "user", content: `Type: ${kind}\nMessage: ${text}` },
      ],
      max_completion_tokens: 10,
      max_tokens: 10,
      temperature: 0,
      chat_template_kwargs: { enable_thinking: false },
    });
    const word = (textOf(res)
      .toLowerCase()
      .match(/\b(ok|crisis|unsafe|unkind|unsure)\b/) || [])[1];
    if (word === "unkind" && kind !== "reply") return "ok";
    return word || "unsure";
  } catch (e) {
    return "unsure"; // if the AI is unavailable, hold it for a moderator rather than publish blind
  }
}
