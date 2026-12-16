// Lê os produtos públicos de uma vitrine Vendizap e devolve num formato simples.
// Usado pela função /api/produtos e pelo script "npm run importar".

const WS = "https://app.vendizap.com/webservice";

export const SUBDOMINIO_PADRAO = "scarlatsemijoias";

function cabecalhos(subdominio) {
  return {
    "accept": "application/json, text/plain, */*",
    "content-type": "application/json;charset=UTF-8",
    "app-version": "999999",
    "platformos": "web",
    "device-id": "vdzp_dourali_catalogo",
    "referer": `https://${subdominio}.vendizap.com/`,
    "origin": `https://${subdominio}.vendizap.com`,
    "user-agent": "Mozilla/5.0 (Dourali catalogo)",
  };
}

async function post(caminho, corpo, subdominio) {
  const r = await fetch(WS + caminho, { method: "POST", headers: cabecalhos(subdominio), body: JSON.stringify(corpo) });
  if (!r.ok) throw new Error(`Vendizap ${caminho}: HTTP ${r.status}`);
  return r.json();
}

const oid = v => (v && typeof v === "object" ? v.$oid || v.id || "" : v || "");
const limpar = s => String(s || "").replace(/\s+/g, " ").trim();

export async function buscarProdutos(subdominio = SUBDOMINIO_PADRAO) {
  const loja = await post("/tabela/subdominio", { subdominio, dominioProprio: false }, subdominio);
  const idUsuario = loja.id;
  if (!idUsuario) throw new Error("Vitrine não encontrada");

  const corpoBase = {
    idUsuario, textoPesquisa: "", categoria: [],
    filtrosVitrine: { texto: "", precoMin: 0, precoMax: 0, variacoes: [] },
    isTabela: true, permiteCache: true, tipoCache: "geral", produtoURL: null, isMobile: false,
  };

  const brutos = new Map();
  let categorias = [];
  let total = 0;
  for (let pagina = 0; pagina < 200; pagina++) {
    const corpo = { ...corpoBase, paginaGerais: pagina, paginaPromocoes: pagina };
    if (pagina > 0) corpo.tipoListagem = "gerais";
    const d = await post("/Vitrine/carregarVitrine", corpo, subdominio);
    if (pagina === 0) { categorias = d.categorias || []; total = d.quantidadePaginacao || 0; }
    const listas = d.listas || {};
    const itens = [...(listas.listaGaleria || []), ...(pagina === 0 ? [...(listas.listaPromocoes || []), ...(listas.listaDestaques || [])] : [])];
    itens.forEach(p => { if (p && p._id && p.exibir !== false && !brutos.has(p._id)) brutos.set(p._id, p); });
    const fim = d.status?.fimGerais || !(listas.listaGaleria || []).length || (total && brutos.size >= total);
    if (fim) break;
  }

  // mapa de categorias (inclui subcategorias)
  const nomesCat = new Map();
  const ordemCat = [];
  const visitar = (lista, pai) => (lista || []).forEach(c => {
    const nome = limpar(c.nome);
    nomesCat.set(oid(c.id || c._id), pai ? `${pai} › ${nome}` : nome);
    if (!pai) ordemCat.push(nome);
    visitar(c.filhas, nome);
  });
  visitar(categorias);

  const produtos = [...brutos.values()].map(p => {
    const cats = (p.categorias || []).map(c => nomesCat.get(oid(c))).filter(Boolean);
    const imgs = (p.imagens || []).filter(i => i && (i.linkOriginal || i.link));
    return {
      id: p._id,
      codigo: limpar(p.codigo),
      nome: limpar(p.descricao),
      categoria: (cats[0] || "Outros").split(" › ")[0],
      detalhes: limpar(p.detalhes),
      imagens: imgs.map(i => i.linkOriginal || i.link),
      miniaturas: imgs.map(i => i.link || i.linkOriginal),
    };
  });

  return {
    origem: `https://${subdominio}.vendizap.com/`,
    atualizadoEm: new Date().toISOString(),
    categorias: ordemCat,
    total: produtos.length,
    produtos,
  };
}
