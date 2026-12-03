// Prato: chama a IA (Claude) com a chave guardada no Netlify.
// Variáveis: ANTHROPIC_API_KEY, APP_CODE e (opcional) ANTHROPIC_MODEL.
const env = (k) => globalThis.Netlify?.env?.get(k) ?? "";
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8" } });

export default async (req) => {
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);
  const key = env("ANTHROPIC_API_KEY"), code = env("APP_CODE");
  if (!key || !code) return json({ error: "Configure ANTHROPIC_API_KEY e APP_CODE no Netlify." }, 500);
  if (req.headers.get("x-app-code") !== code) return json({ error: "Código de acesso incorreto." }, 401);
  let b;
  try { b = await req.json(); } catch { return json({ error: "Pedido inválido." }, 400); }
  const prompt = typeof b?.prompt === "string" ? b.prompt.slice(0, 20000) : "";
  if (!prompt) return json({ error: "Pedido sem texto." }, 400);
  const imgs = (Array.isArray(b.images) ? b.images : []).filter((s) => typeof s === "string" && s.length > 100).slice(0, 4);
  const content = [...imgs.map((data) => ({ type: "image", source: { type: "base64", media_type: "image/jpeg", data } })), { type: "text", text: prompt }];
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2026-10-21", "content-type": "application/json" },
    body: JSON.stringify({ model: env("ANTHROPIC_MODEL") || "claude-sonnet-5-5", max_tokens: 2000, stream: true, messages: [{ role: "user", content }] }),
  });
  if (!r.ok) return json({ error: "A API da IA recusou o pedido.", status: r.status, detail: (await r.text()).slice(0, 500) }, r.status === 429 ? 429 : 502);
  return new Response(r.body, { headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store" } });
};

export const config = { path: "/api/ia" };
