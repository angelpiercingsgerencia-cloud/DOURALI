/* Dourali — catálogo com preços locais e download de imagens */
(() => {
  "use strict";

  const LS_PRECOS = "dourali:precos:v1";
  const LS_EDICOES = "dourali:edicoes:v1";
  const LS_OPCOES = "dourali:opcoes:v1";
  const POR_PAGINA = 60;

  const $ = (s, el = document) => el.querySelector(s);
  const ler = (k, padrao) => { try { return JSON.parse(localStorage.getItem(k)) ?? padrao; } catch { return padrao; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { aviso("Não foi possível salvar neste navegador."); } };

  let base = { atualizadoEm: null, origem: "", produtos: [] };
  let precos = ler(LS_PRECOS, {});
  let edicoes = ler(LS_EDICOES, {});
  let opcoes = Object.assign({ mostrarMarca: false, nomeLoja: "Dourali", formato: "retrato" }, ler(LS_OPCOES, {}));

  const estado = { categoria: "", busca: "", filtroPreco: "todos", limite: POR_PAGINA, editar: false, selecionar: false, sel: new Set() };

  /* ---------- utilidades de preço ---------- */
  const fmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  const fmtPreco = v => fmt.format(v);
  function lerValor(txt) {
    if (txt == null) return null;
    let s = String(txt).trim().replace(/[R$\s]/g, "");
    if (!s) return null;
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    const n = Number(s);
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN;
  }
  const valorParaCampo = v => v == null ? "" : v.toFixed(2).replace(".", ",");

  /* ---------- produto com edições aplicadas ---------- */
  function ver(p) {
    const e = edicoes[p.id] || {};
    return {
      ...p,
      nome: e.nome ?? p.nome,
      codigo: e.codigo ?? p.codigo ?? "",
      preco: precos[p.id] ?? null,
    };
  }

  function salvarPreco(id, v) {
    if (v == null) delete precos[id]; else precos[id] = v;
    gravar(LS_PRECOS, precos);
  }

  /* ---------- imagens ---------- */
  // Alternativa pela função /api/img (mesma origem), caso a foto não libere uso no canvas.
  const viaProxy = url => url ? "/api/img?u=" + encodeURIComponent(url) : "";
  const miniatura = p => (p.miniaturas && p.miniaturas[0]) || (p.imagens[0] || "").replace("/vendizap-produtos/", "/vendizap-produtos-thumbs/");

  /* ---------- aviso ---------- */
  let avisoTimer;
  function aviso(msg) {
    const el = $("#aviso");
    el.textContent = msg;
    el.classList.add("on");
    clearTimeout(avisoTimer);
    avisoTimer = setTimeout(() => el.classList.remove("on"), 2600);
  }

  /* ---------- filtros ---------- */
  const normalizar = s => (s || "").toString().normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

  function filtrados() {
    const termo = normalizar(estado.busca);
    return base.produtos.map(ver).filter(p => {
      if (estado.categoria && p.categoria !== estado.categoria) return false;
      if (estado.filtroPreco === "com" && p.preco == null) return false;
      if (estado.filtroPreco === "sem" && p.preco != null) return false;
      if (termo && !normalizar(p.nome + " " + p.codigo).includes(termo)) return false;
      return true;
    });
  }

  /* ---------- render ---------- */
  function categoriasLista() {
    const cont = new Map();
    base.produtos.forEach(p => cont.set(p.categoria, (cont.get(p.categoria) || 0) + 1));
    const ordem = base.categorias && base.categorias.length ? base.categorias : [...cont.keys()].sort();
    return ordem.filter(c => cont.has(c)).map(c => [c, cont.get(c)]);
  }

  function renderCategorias() {
    const nav = $("#categorias");
    const cats = categoriasLista();
    nav.innerHTML = "";
    const mk = (rotulo, valor, n) => {
      const b = document.createElement("button");
      b.className = "chip" + (estado.categoria === valor ? " ativo" : "");
      b.innerHTML = `${esc(rotulo)}<small>${n}</small>`;
      b.onclick = () => { estado.categoria = valor; estado.limite = POR_PAGINA; renderCategorias(); render(); window.scrollTo({ top: 0, behavior: "smooth" }); };
      nav.appendChild(b);
    };
    mk("Todos", "", base.produtos.length);
    cats.forEach(([c, n]) => mk(c, c, n));

    const sel = $("#massaCategoria");
    sel.innerHTML = `<option value="">Todas as categorias</option>` + cats.map(([c, n]) => `<option value="${esc(c)}">${esc(c)} (${n})</option>`).join("");
  }

  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const icoBaixar = `<svg viewBox="0 0 24 24"><path d="M11 3h2v9.17l3.59-3.58L18 10l-6 6-6-6 1.41-1.41L11 12.17V3zM5 18h14v2H5z"/></svg>`;

  function render() {
    const lista = filtrados();
    const grade = $("#grade");
    $("#tituloLista").textContent = estado.categoria || "Todos os produtos";
    const comPreco = lista.filter(p => p.preco != null).length;
    $("#contagem").textContent = `${lista.length} produto${lista.length === 1 ? "" : "s"} · ${comPreco} com preço`;
    document.body.classList.toggle("selecionando", estado.selecionar);

    const visiveis = lista.slice(0, estado.limite);
    grade.innerHTML = visiveis.map(p => `
      <article class="card${estado.sel.has(p.id) ? " sel" : ""}" data-id="${esc(p.id)}">
        <span class="card-check"></span>
        <button class="card-foto" data-acao="abrir" aria-label="Abrir ${esc(p.nome)}">
          <img loading="lazy" src="${esc(miniatura(p))}" alt="${esc(p.nome)}" />
        </button>
        <div class="card-corpo">
          <p class="card-nome">${esc(p.nome)}</p>
          ${p.codigo ? `<span class="card-cod">Cód. ${esc(p.codigo)}</span>` : ""}
          <div class="card-rodape">
            ${estado.editar
              ? `<input class="card-preco-input" data-acao="preco" inputmode="decimal" placeholder="R$ 0,00" value="${esc(valorParaCampo(p.preco))}" aria-label="Preço de ${esc(p.nome)}" />`
              : (p.preco != null ? `<span class="card-preco">${fmtPreco(p.preco)}</span>` : `<span class="card-preco sem">sem preço</span>`)}
            <button class="btn-baixar" data-acao="baixar" title="Baixar imagem" aria-label="Baixar imagem de ${esc(p.nome)}">${icoBaixar}</button>
          </div>
        </div>
      </article>`).join("");

    $("#vazio").hidden = lista.length > 0;
    $("#vazio").textContent = base.produtos.length ? "Nenhum produto encontrado com esses filtros." : "Nenhum produto carregado. Confira o arquivo data/produtos.json.";
    $("#maisBtn").hidden = lista.length <= estado.limite;
    $("#maisBtn").textContent = `Ver mais produtos (${lista.length - estado.limite} restantes)`;
    atualizarSelecao();
  }

  function atualizarSelecao() {
    $("#barraSelecao").hidden = !estado.selecionar;
    $("#selContagem").textContent = `${estado.sel.size} selecionado${estado.sel.size === 1 ? "" : "s"}`;
  }

  /* ---------- eventos da grade ---------- */
  $("#grade").addEventListener("click", e => {
    const card = e.target.closest(".card");
    if (!card) return;
    const id = card.dataset.id;
    const acao = e.target.closest("[data-acao]")?.dataset.acao;
    if (acao === "preco") return;
    if (acao === "baixar") { e.stopPropagation(); baixarUm(id); return; }
    if (estado.selecionar) {
      estado.sel.has(id) ? estado.sel.delete(id) : estado.sel.add(id);
      card.classList.toggle("sel");
      atualizarSelecao();
      return;
    }
    if (acao === "abrir") abrirDetalhe(id);
  });

  $("#grade").addEventListener("change", e => {
    if (e.target.dataset.acao !== "preco") return;
    const id = e.target.closest(".card").dataset.id;
    const v = lerValor(e.target.value);
    if (Number.isNaN(v)) { aviso("Preço inválido. Use, por exemplo, 49,90"); e.target.value = valorParaCampo(precos[id] ?? null); return; }
    salvarPreco(id, v);
    e.target.value = valorParaCampo(v);
    $("#contagem").textContent = $("#contagem").textContent; // contagem atualiza no próximo render
  });
  $("#grade").addEventListener("keydown", e => {
    if (e.target.dataset.acao === "preco" && e.key === "Enter") {
      e.preventDefault();
      const inputs = [...document.querySelectorAll(".card-preco-input")];
      const i = inputs.indexOf(e.target);
      e.target.dispatchEvent(new Event("change", { bubbles: true }));
      (inputs[i + 1] || e.target).focus();
      inputs[i + 1]?.select();
    }
  });

  /* ---------- detalhe ---------- */
  let atualId = null;
  function abrirDetalhe(id) {
    const bruto = base.produtos.find(p => p.id === id);
    if (!bruto) return;
    atualId = id;
    const p = ver(bruto);
    $("#detCategoria").textContent = p.categoria || "";
    $("#detNome").value = p.nome;
    $("#detCodigo").value = p.codigo;
    $("#detPreco").value = valorParaCampo(p.preco);
    $("#detDetalhes").textContent = p.detalhes || "";
    const foto = $("#detFoto");
    foto.src = p.imagens[0] || "";
    foto.alt = p.nome;
    const minis = $("#detMinis");
    minis.innerHTML = p.imagens.length > 1 ? p.imagens.map((u, i) => `<img src="${esc(u)}" data-i="${i}" class="${i === 0 ? "ativo" : ""}" alt="" />`).join("") : "";
    minis.onclick = ev => {
      const im = ev.target.closest("img");
      if (!im) return;
      foto.src = im.src;
      minis.querySelectorAll("img").forEach(x => x.classList.toggle("ativo", x === im));
      foto.dataset.i = im.dataset.i;
    };
    foto.dataset.i = "0";
    $("#detCompartilhar").hidden = !(navigator.canShare && window.File);
    $("#detalhe").showModal();
  }

  function salvarDetalhe() {
    if (!atualId) return;
    const bruto = base.produtos.find(p => p.id === atualId);
    const nome = $("#detNome").value.trim();
    const codigo = $("#detCodigo").value.trim();
    const e = {};
    if (nome && nome !== bruto.nome) e.nome = nome;
    if (codigo !== (bruto.codigo || "")) e.codigo = codigo;
    if (Object.keys(e).length) edicoes[atualId] = e; else delete edicoes[atualId];
    gravar(LS_EDICOES, edicoes);
    const v = lerValor($("#detPreco").value);
    if (Number.isNaN(v)) aviso("Preço inválido — não foi salvo.");
    else salvarPreco(atualId, v);
  }
  ["#detNome", "#detCodigo", "#detPreco"].forEach(s => $(s).addEventListener("change", () => { salvarDetalhe(); render(); }));
  $("#detalhe").addEventListener("close", () => { salvarDetalhe(); render(); atualId = null; });
  $("#detBaixar").onclick = () => { salvarDetalhe(); baixarUm(atualId, Number($("#detFoto").dataset.i || 0)); };
  $("#detCompartilhar").onclick = async () => {
    salvarDetalhe();
    try {
      const { blob, nome } = await gerarImagem(atualId, Number($("#detFoto").dataset.i || 0));
      const file = new File([blob], nome, { type: "image/jpeg" });
      if (navigator.canShare({ files: [file] })) await navigator.share({ files: [file] });
      else baixarBlob(blob, nome);
    } catch (err) { if (err?.name !== "AbortError") aviso("Não foi possível compartilhar."); }
  };
  $("#detRestaurar").onclick = () => {
    delete edicoes[atualId]; gravar(LS_EDICOES, edicoes);
    const p = ver(base.produtos.find(x => x.id === atualId));
    $("#detNome").value = p.nome; $("#detCodigo").value = p.codigo;
    aviso("Nome e código restaurados.");
  };

  /* ---------- geração da imagem ---------- */
  const FORMATOS = { retrato: [1080, 1350], quadrado: [1080, 1080], story: [1080, 1920] };
  const cacheImg = new Map();

  function carregarImagem(url) {
    if (cacheImg.has(url)) return cacheImg.get(url);
    const pr = new Promise((ok, falha) => {
      const tentar = (src, prox) => {
        const im = new Image();
        im.crossOrigin = "anonymous";
        im.onload = () => ok(im);
        im.onerror = () => prox ? tentar(prox) : falha(new Error("imagem"));
        im.src = src;
      };
      // 1º direto do CDN (libera CORS); se falhar, pela função da Vercel.
      tentar(url, viaProxy(url));
    });
    cacheImg.set(url, pr);
    pr.catch(() => cacheImg.delete(url));
    return pr;
  }

  function quebrarTexto(ctx, texto, larguraMax, maxLinhas) {
    const palavras = texto.split(/\s+/);
    const linhas = [];
    let atual = "";
    for (const w of palavras) {
      const teste = atual ? atual + " " + w : w;
      if (ctx.measureText(teste).width <= larguraMax) atual = teste;
      else { if (atual) linhas.push(atual); atual = w; }
    }
    if (atual) linhas.push(atual);
    if (linhas.length > maxLinhas) {
      const cortadas = linhas.slice(0, maxLinhas);
      let ult = cortadas[maxLinhas - 1];
      while (ctx.measureText(ult + "…").width > larguraMax && ult.length) ult = ult.slice(0, -1);
      cortadas[maxLinhas - 1] = ult.trim() + "…";
      return cortadas;
    }
    return linhas;
  }

  async function gerarImagem(id, idxFoto = 0) {
    const p = ver(base.produtos.find(x => x.id === id));
    const [W, H] = FORMATOS[opcoes.formato] || FORMATOS.retrato;
    await document.fonts.ready;
    const c = $("#tela");
    c.width = W; c.height = H;
    const ctx = c.getContext("2d");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);

    const rodapeH = opcoes.formato === "quadrado" ? 250 : 300;
    const areaFoto = { x: 0, y: 0, w: W, h: H - rodapeH };

    try {
      const im = await carregarImagem(p.imagens[idxFoto] || p.imagens[0]);
      // "cover" dentro da área da foto
      const esc = Math.max(areaFoto.w / im.naturalWidth, areaFoto.h / im.naturalHeight);
      const w = im.naturalWidth * esc, h = im.naturalHeight * esc;
      ctx.save();
      ctx.beginPath(); ctx.rect(areaFoto.x, areaFoto.y, areaFoto.w, areaFoto.h); ctx.clip();
      ctx.drawImage(im, areaFoto.x + (areaFoto.w - w) / 2, areaFoto.y + (areaFoto.h - h) / 2, w, h);
      ctx.restore();
    } catch {
      ctx.fillStyle = "#f4efe8"; ctx.fillRect(areaFoto.x, areaFoto.y, areaFoto.w, areaFoto.h);
    }

    // faixa inferior
    const y0 = H - rodapeH;
    ctx.fillStyle = "#1c1714";
    ctx.fillRect(0, y0, W, rodapeH);
    const grad = ctx.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, "#9b712c"); grad.addColorStop(.5, "#e7c67f"); grad.addColorStop(1, "#9b712c");
    ctx.fillStyle = grad;
    ctx.fillRect(0, y0, W, 6);

    const margem = 64;
    const larguraTexto = W - margem * 2;
    ctx.textBaseline = "alphabetic";

    // preço (direita)
    let larguraPreco = 0;
    if (p.preco != null) {
      ctx.font = `700 92px "Cormorant Garamond", Georgia, serif`;
      const txt = fmtPreco(p.preco);
      larguraPreco = ctx.measureText(txt).width;
      const gPreco = ctx.createLinearGradient(0, y0 + 80, 0, y0 + 200);
      gPreco.addColorStop(0, "#f2d9a4"); gPreco.addColorStop(1, "#c9963f");
      ctx.fillStyle = gPreco;
      ctx.textAlign = "right";
      ctx.fillText(txt, W - margem, y0 + rodapeH / 2 + 34);
    }

    // nome e código (esquerda)
    ctx.textAlign = "left";
    const larguraNome = p.preco != null ? larguraTexto - larguraPreco - 40 : larguraTexto;
    ctx.font = `500 44px "Outfit", system-ui, sans-serif`;
    ctx.fillStyle = "#f6efe4";
    const linhas = quebrarTexto(ctx, p.nome, larguraNome, 3);
    const alturaLinha = 54;
    const blocoH = linhas.length * alturaLinha + (p.codigo ? 50 : 0);
    let y = y0 + (rodapeH - blocoH) / 2 + 40;
    linhas.forEach(l => { ctx.fillText(l, margem, y); y += alturaLinha; });
    if (p.codigo) {
      ctx.font = `400 32px "Outfit", system-ui, sans-serif`;
      ctx.fillStyle = "#c9b89c";
      ctx.fillText(`Cód. ${p.codigo}`, margem, y + 6);
    }

    // nome da loja (opcional), no canto superior da foto
    if (opcoes.mostrarMarca && opcoes.nomeLoja) {
      ctx.font = `600 40px "Cormorant Garamond", Georgia, serif`;
      const tw = ctx.measureText(opcoes.nomeLoja).width;
      ctx.fillStyle = "rgba(28,23,20,.72)";
      const bx = W - margem - tw - 36, by = 40;
      ctx.beginPath(); ctx.roundRect(bx, by, tw + 36, 64, 32); ctx.fill();
      ctx.fillStyle = "#e7c67f";
      ctx.textAlign = "left";
      ctx.fillText(opcoes.nomeLoja, bx + 18, by + 45);
    }

    const blob = await new Promise((ok, falha) => {
      try { c.toBlob(b => b ? ok(b) : falha(new Error("canvas")), "image/jpeg", 0.92); }
      catch (e) { falha(e); }
    });
    return { blob, nome: nomeArquivo(p) };
  }

  function nomeArquivo(p) {
    const base = (p.codigo ? p.codigo + " " : "") + p.nome;
    return base.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9 _-]/g, "").trim().replace(/\s+/g, "-").slice(0, 80) + ".jpg";
  }

  function baixarBlob(blob, nome) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  async function baixarUm(id, idxFoto = 0) {
    try {
      aviso("Gerando imagem…");
      const { blob, nome } = await gerarImagem(id, idxFoto);
      baixarBlob(blob, nome);
      aviso("Imagem baixada.");
    } catch (e) {
      console.error(e);
      aviso("Não consegui gerar a imagem. Abra pelo link da Vercel (não pelo arquivo local).");
    }
  }

  async function baixarVarios(ids) {
    if (!ids.length) { aviso("Selecione pelo menos um produto."); return; }
    if (ids.length === 1) return baixarUm(ids[0]);
    if (!window.JSZip) { aviso("Carregando… tente de novo em instantes."); return; }
    const btn = $("#selBaixar");
    btn.disabled = true;
    const zip = new JSZip();
    const usados = new Set();
    let ok = 0;
    for (let i = 0; i < ids.length; i++) {
      btn.textContent = `Gerando ${i + 1}/${ids.length}…`;
      try {
        const { blob, nome } = await gerarImagem(ids[i]);
        let n = nome, k = 2;
        while (usados.has(n)) n = nome.replace(/\.jpg$/, `-${k++}.jpg`);
        usados.add(n);
        zip.file(n, blob);
        ok++;
      } catch (e) { console.warn("falhou", ids[i], e); }
    }
    btn.textContent = "Compactando…";
    const arquivo = await zip.generateAsync({ type: "blob" });
    const rotulo = (estado.categoria || "produtos").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-");
    baixarBlob(arquivo, `Dourali-${rotulo}-${ok}-imagens.zip`);
    btn.disabled = false;
    btn.textContent = "Baixar imagens";
    aviso(`${ok} imagens baixadas${ok < ids.length ? ` (${ids.length - ok} falharam)` : ""}.`);
  }

  /* ---------- controles ---------- */
  let buscaTimer;
  $("#busca").addEventListener("input", e => {
    clearTimeout(buscaTimer);
    buscaTimer = setTimeout(() => { estado.busca = e.target.value; estado.limite = POR_PAGINA; render(); }, 180);
  });
  $("#modoEdicao").addEventListener("change", e => { estado.editar = e.target.checked; render(); });
  $("#modoSelecao").addEventListener("change", e => {
    estado.selecionar = e.target.checked;
    if (!estado.selecionar) estado.sel.clear();
    render();
  });
  $("#filtroPreco").addEventListener("change", e => { estado.filtroPreco = e.target.value; estado.limite = POR_PAGINA; render(); });
  $("#maisBtn").onclick = () => { estado.limite += POR_PAGINA; render(); };
  $("#selTodos").onclick = () => { filtrados().forEach(p => estado.sel.add(p.id)); render(); };
  $("#selLimpar").onclick = () => { estado.sel.clear(); render(); };
  $("#selBaixar").onclick = () => baixarVarios([...estado.sel]);

  /* ---------- ferramentas ---------- */
  $("#btnMenu").onclick = () => $("#ferramentas").showModal();

  $("#massaAplicar").onclick = () => {
    const v = lerValor($("#massaPreco").value);
    if (v == null || Number.isNaN(v)) { aviso("Digite um preço válido."); return; }
    const cat = $("#massaCategoria").value;
    const soVazios = $("#massaSoVazios").checked;
    let n = 0;
    base.produtos.forEach(p => {
      if (cat && p.categoria !== cat) return;
      if (soVazios && precos[p.id] != null) return;
      precos[p.id] = v; n++;
    });
    gravar(LS_PRECOS, precos);
    render();
    aviso(`${fmtPreco(v)} aplicado em ${n} produto${n === 1 ? "" : "s"}.`);
  };

  $("#ajusteAplicar").onclick = () => {
    const pct = Number(String($("#ajustePct").value).replace(",", "."));
    if (!Number.isFinite(pct) || pct === 0) { aviso("Digite um percentual, ex.: 10 ou -15"); return; }
    const cat = $("#massaCategoria").value;
    let n = 0;
    base.produtos.forEach(p => {
      if (cat && p.categoria !== cat) return;
      if (precos[p.id] == null) return;
      precos[p.id] = Math.round(precos[p.id] * (1 + pct / 100) * 100) / 100; n++;
    });
    gravar(LS_PRECOS, precos);
    render();
    aviso(`Ajuste de ${pct > 0 ? "+" : ""}${pct}% em ${n} produto${n === 1 ? "" : "s"}.`);
  };

  $("#optMarca").checked = opcoes.mostrarMarca;
  $("#optNomeLoja").value = opcoes.nomeLoja;
  $("#optFormato").value = opcoes.formato;
  const salvarOpcoes = () => {
    opcoes = { mostrarMarca: $("#optMarca").checked, nomeLoja: $("#optNomeLoja").value.trim() || "Dourali", formato: $("#optFormato").value };
    gravar(LS_OPCOES, opcoes);
  };
  ["#optMarca", "#optNomeLoja", "#optFormato"].forEach(s => $(s).addEventListener("change", salvarOpcoes));

  $("#exportar").onclick = () => {
    const dados = { app: "dourali", versao: 1, exportadoEm: new Date().toISOString(), precos, edicoes, opcoes };
    const blob = new Blob([JSON.stringify(dados, null, 2)], { type: "application/json" });
    baixarBlob(blob, `Dourali-precos-${new Date().toISOString().slice(0, 10)}.json`);
  };
  $("#importar").addEventListener("change", async e => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const dados = JSON.parse(await f.text());
      if (!dados || typeof dados.precos !== "object") throw new Error();
      precos = dados.precos; edicoes = dados.edicoes || {};
      if (dados.opcoes) opcoes = Object.assign(opcoes, dados.opcoes);
      gravar(LS_PRECOS, precos); gravar(LS_EDICOES, edicoes); gravar(LS_OPCOES, opcoes);
      render();
      aviso(`Backup importado: ${Object.keys(precos).length} preços.`);
    } catch { aviso("Arquivo de backup inválido."); }
    e.target.value = "";
  });
  $("#zerar").onclick = () => {
    if (!confirm("Apagar todos os preços e edições salvos neste aparelho? Isso não pode ser desfeito (a menos que você tenha um backup).")) return;
    precos = {}; edicoes = {};
    gravar(LS_PRECOS, precos); gravar(LS_EDICOES, edicoes);
    render();
    aviso("Preços apagados.");
  };

  /* ---------- início ---------- */
  const LS_BASE = "dourali:base:v1";

  function prepararBase(d) {
    const produtos = (d.produtos || []).filter(p => p && p.id).map(p => ({
      id: p.id, codigo: p.codigo || "", nome: p.nome || "", categoria: p.categoria || "Outros",
      detalhes: p.detalhes || "", imagens: (p.imagens || []).filter(Boolean), miniaturas: (p.miniaturas || []).filter(Boolean),
    }));
    return { origem: d.origem || "", atualizadoEm: d.atualizadoEm || null, categorias: d.categorias || [], produtos };
  }

  async function buscarJson(url) {
    const r = await fetch(url, { cache: "no-cache" });
    if (!r.ok) throw new Error(url + " " + r.status);
    const d = await r.json();
    if (!d.produtos || !d.produtos.length) throw new Error("lista vazia");
    return d;
  }

  // Ordem: produtos ao vivo (/api/produtos) → última lista salva neste aparelho → data/produtos.json
  async function carregarBase(forcar = false) {
    try {
      const d = prepararBase(await buscarJson("/api/produtos" + (forcar ? "?t=" + Date.now() : "")));
      try { localStorage.setItem(LS_BASE, JSON.stringify(d)); } catch {}
      return { d, fonte: "ao vivo" };
    } catch (e) { console.warn("api/produtos indisponível:", e.message); }
    const salvo = ler(LS_BASE, null);
    if (salvo && salvo.produtos?.length) return { d: salvo, fonte: "cópia salva neste aparelho" };
    try { return { d: prepararBase(await buscarJson("data/produtos.json")), fonte: "arquivo do site" }; }
    catch (e) { console.warn("data/produtos.json indisponível:", e.message); }
    return { d: { produtos: [], categorias: [] }, fonte: "" };
  }

  function mostrarInfoBase(fonte) {
    const data = base.atualizadoEm ? new Date(base.atualizadoEm).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—";
    $("#infoBase").textContent = base.produtos.length
      ? `${base.produtos.length} produtos (${fonte}), lista de ${data}. Os produtos novos da vitrine de origem aparecem sozinhos; os preços que você definiu continuam salvos.`
      : "Nenhum produto carregado. Verifique a conexão e tente atualizar.";
  }

  async function iniciar(forcar = false) {
    const { d, fonte } = await carregarBase(forcar);
    base = d;
    if (!base.produtos.length) aviso("Não consegui carregar os produtos.");
    mostrarInfoBase(fonte);
    renderCategorias();
    render();
    return fonte;
  }

  $("#atualizarBase").onclick = async () => {
    const b = $("#atualizarBase");
    b.disabled = true; b.textContent = "Atualizando…";
    const antes = base.produtos.length;
    const fonte = await iniciar(true);
    b.disabled = false; b.textContent = "Atualizar agora";
    aviso(fonte === "ao vivo" ? `Lista atualizada: ${base.produtos.length} produtos (${base.produtos.length - antes >= 0 ? "+" : ""}${base.produtos.length - antes}).` : "Não deu para atualizar agora; usando a última lista salva.");
  };

  iniciar();
})();
