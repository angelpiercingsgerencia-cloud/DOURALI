// Função da Vercel: devolve a lista atualizada de produtos da vitrine de origem.
// A resposta fica em cache na Vercel por 6 horas.
import { buscarProdutos } from "./_vendizap.js";

export default async function handler(req, res) {
  try {
    const dados = await buscarProdutos();
    if (!dados.produtos.length) throw new Error("lista vazia");
    res.setHeader("Cache-Control", "public, s-maxage=21600, stale-while-revalidate=86400");
    return res.status(200).json(dados);
  } catch (e) {
    return res.status(502).json({ erro: String(e.message || e) });
  }
}
