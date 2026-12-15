// Small HTTP helpers: who may call the Worker (CORS), JSON replies, and the caller's address.

export function cors(env, origin) {
  const ok = origin && origin === env.ALLOWED_ORIGIN;
  return {
    "Access-Control-Allow-Origin": ok ? origin : "null",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Eval-Key",
    Vary: "Origin",
  };
}

export function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}

export const ipOf = request => request.headers.get("CF-Connecting-IP") || "unknown";
