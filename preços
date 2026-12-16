// Função da Vercel: preços do catálogo, iguais para todos os visitantes.
//   GET  /api/precos                      → preços atuais (público)
//   POST /api/precos {acao:"entrar", senha}           → confere a senha do admin
//   POST /api/precos {acao:"salvar", senha, precos, edicoes} → grava os preços
// Os dados ficam no Vercel Blob (BLOB_READ_WRITE_TOKEN) e a senha em ADMIN_SENHA.
import { put, get } from "@vercel/blob";
import { createHash, timingSafeEqual } from "node:crypto";

const ARQUIVO = "dourali/precos.json";

function senhaConfere(senha) {
  const certa = process.env.ADMIN_SENHA || "";
  if (!certa || typeof senha !== "string" || !senha) return false;
  const a = createHash("sha256").update(senha).digest();
  const b = createHash("sha256").update(certa).digest();
  return timingSafeEqual(a, b);
}

async function lerDados() {
  try {
    const r = await get(ARQUIVO, { access: "private", useCache: false });
    if (!r || r.statusCode !== 200) return null;
    return JSON.parse(await new Response(r.stream).text());
  } catch (e) {
    if (e && e.name === "BlobNotFoundError") return null;
    throw e;
  }
}

function limparPrecos(entrada) {
  const saida = {};
  if (!entrada || typeof entrada !== "object") return saida;
  for (const [id, v] of Object.entries(entrada)) {
    if (!/^[a-zA-Z0-9_-]{1,40}$/.test(id)) continue;
    const n = Number(v);
    if (Number.isFinite(n) && n >= 0 && n < 1e7) saida[id] = Math.round(n * 100) / 100;
  }
  return saida;
}

function limparEdicoes(entrada) {
  const saida = {};
  if (!entrada || typeof entrada !== "object") return saida;
  for (const [id, e] of Object.entries(entrada)) {
    if (!/^[a-zA-Z0-9_-]{1,40}$/.test(id) || !e || typeof e !== "object") continue;
    const item = {};
    if (typeof e.nome === "string" && e.nome.trim()) item.nome = e.nome.trim().slice(0, 200);
    if (typeof e.codigo === "string") item.codigo = e.codigo.trim().slice(0, 40);
    if (Object.keys(item).length) saida[id] = item;
  }
  return saida;
}

export default async function handler(req, res) {
  try {
    if (req.method === "GET") {
      const dados = (await lerDados()) || { precos: {}, edicoes: {}, atualizadoEm: null };
      res.setHeader("Cache-Control", "public, s-maxage=15, stale-while-revalidate=60");
      return res.status(200).json(dados);
    }

    if (req.method !== "POST") return res.status(405).json({ erro: "método não permitido" });

    const corpo = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    if (!process.env.ADMIN_SENHA) return res.status(500).json({ erro: "ADMIN_SENHA não configurada na Vercel" });
    if (!senhaConfere(corpo.senha)) return res.status(401).json({ erro: "senha incorreta" });

    if (corpo.acao === "entrar") return res.status(200).json({ ok: true });

    if (corpo.acao === "salvar") {
      const dados = {
        precos: limparPrecos(corpo.precos),
        edicoes: limparEdicoes(corpo.edicoes),
        atualizadoEm: new Date().toISOString(),
      };
      const json = JSON.stringify(dados);
      await put(ARQUIVO, json, { access: "private", allowOverwrite: true, contentType: "application/json", cacheControlMaxAge: 60 });
      // cópia de histórico, para recuperar uma versão anterior se precisar
      await put(`dourali/historico/${dados.atualizadoEm.replace(/[:.]/g, "-")}.json`, json, { access: "private", contentType: "application/json" });
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json({ ok: true, atualizadoEm: dados.atualizadoEm, total: Object.keys(dados.precos).length });
    }

    return res.status(400).json({ erro: "ação inválida" });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ erro: "falha no servidor" });
  }
}
