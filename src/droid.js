import { getCharacter } from "./character.js";
import { buildSystemPrompt } from "./prompt.js";

// Mission 3a: describe how your droid talks (write this yourself)
const TONE = "Talk like an upbeat mission-control engineer: short, confident sentences with space-ops lingo (copy that, systems nominal, all green). Slip in one dry joke when it fits. Only the style changes: keep your own name.";

// A small, cheap Workers AI chat model. It runs on your own free account through env.AI.
const MODEL = "@cf/meta/llama-3.2-3b-instruct";

const MAX_ANSWER = 280;

// The Hub gives up after 8 s. SWAPI lookup + AI call must finish within this budget.
const TOTAL_MS = 7000;

// In-character fallback for when the AI fails or times out.
function fallbackFor(character) {
  const who = character && !character.isPlaceholder ? `${character.name} here. ` : "";
  return `Beep boop! ${who}My circuits are scrambled right now, but the Force is with us. Ask me again!`;
}

// Trim to MAX_ANSWER characters, ending with an ellipsis if we had to cut.
function limit(text) {
  const clean = String(text ?? "").trim();
  return clean.length <= MAX_ANSWER ? clean : `${clean.slice(0, MAX_ANSWER - 1).trimEnd()}…`;
}

// Reject if `promise` takes longer than `ms`.
function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// Your droid. The Hub calls POST /api/chat with { round, question } and expects
// { answer } (max 280 characters) within 8 seconds. See AGENTS.md for the full contract.
export async function handleChat(request, env) {
  const startedAt = Date.now();

  let question = "";
  try {
    const body = await request.json();
    question = String(body?.question ?? "").trim();
  } catch {
    return Response.json({ error: "Send JSON: { round, question }" }, { status: 400 });
  }
  if (!question) return Response.json({ error: "Missing question" }, { status: 400 });

  let character = null;
  try {
    character = await getCharacter(env.CHARACTER_ID);
    const messages = [
      { role: "system", content: buildSystemPrompt({ character, tone: TONE }) },
      { role: "user", content: question },
    ];
    // The AI only gets whatever time is left after the SWAPI lookup.
    const msLeft = Math.max(TOTAL_MS - (Date.now() - startedAt), 0);
    const result = await withTimeout(env.AI.run(MODEL, { messages, max_tokens: 120 }), msLeft);
    const answer = limit(result?.response);
    return Response.json({ answer: answer || fallbackFor(character) });
  } catch (err) {
    console.log("Droid failed:", err.message);
    return Response.json({ answer: fallbackFor(character) });
  }
}
