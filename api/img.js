// Função da Vercel: repassa as fotos dos produtos pela mesma origem do site,
// para o navegador poder desenhá-las no canvas e gerar a imagem para download.
// Só aceita imagens dos servidores da Vendizap.

const HOSTS_PERMITIDOS = [/(^|\.)vendizap\.com(\.br)?$/i, /\.amazonaws\.com$/i, /\.cloudfront\.net$/i];

export default async function handler(req, res) {
  const u = req.query.u;
  let alvo;
  try { alvo = new URL(u); } catch { return res.status(400).send("url inválida"); }
  if (alvo.protocol !== "https:" || !HOSTS_PERMITIDOS.some(r => r.test(alvo.hostname))) {
    return res.status(403).send("host não permitido");
  }
  try {
    const r = await fetch(alvo, { headers: { "User-Agent": "Mozilla/5.0 (Dourali catalogo)" } });
    const tipo = r.headers.get("content-type") || "";
    if (!r.ok || !tipo.startsWith("image/")) return res.status(502).send("falha ao buscar imagem");
    const buf = Buffer.from(await r.arrayBuffer());
    res.setHeader("Content-Type", tipo);
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=604800, immutable");
    return res.status(200).send(buf);
  } catch {
    return res.status(502).send("falha ao buscar imagem");
  }
}
