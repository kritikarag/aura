// Daily caps. Each counter lives for a day in KV (AURA_LIMITS), so a person, or everyone together,
// can't use more than the free allowance. Without KV, counts are kept in memory for this instance.

const mem = new Map(); // fallback counter if no KV is bound

export async function bump(env, key, limit) {
  if (env.AURA_LIMITS) {
    const n = parseInt((await env.AURA_LIMITS.get(key)) || "0", 10);
    if (n >= limit) return false;
    await env.AURA_LIMITS.put(key, String(n + 1), { expirationTtl: 60 * 60 * 26 });
    return true;
  }
  const n = mem.get(key) || 0;
  if (n >= limit) return false;
  mem.set(key, n + 1);
  return true;
}

// A number setting from the Worker's variables, with a default.
export const setting = (env, name, fallback) => parseInt(env[name] || String(fallback), 10);
