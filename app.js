/* Dourali — catálogo público + área do admin (preços salvos para todos) */
(() => {
  "use strict";

  const WHATS_NUMERO = "5519995846787";
  const WHATS_TEXTO = "(19) 99584-6787";
  const LS_OPCOES = "dourali:opcoes:v2";
  const LS_BASE = "dourali:base:v1";
  const SS_SENHA = "dourali:admin";
  const POR_PAGINA = 60;

  const $ = (s, el = document) => el.querySelector(s);
  const ler = (k, padrao, loja = localStorage) => { try { return JSON.parse(loja.getItem(k)) ?? padrao; } catch { return padrao; } };
  const gravar = (k, v, loja = localStorage) => { try { loja.setItem(k, JSON.stringify(v)); } catch {} };

  let base = { atualizadoEm: null, produtos: [], categorias: [] };
  // valores publicados (servidor) e rascunho do admin
  let publicado = { precos: {}, edicoes: {}, atualizadoEm: null };
  let precos = {};
  let edicoes = {};
  let senha = ler(SS_SENHA, null, sessionStorage);
  let opcoes = Object.assign({ mostrarMarca: false, mostrarZap: false, formato: "retrato" }, ler(LS_OPCOES, {}));

  const estado = { categoria: "", busca: "", filtroPreco: "todos", limite: POR_PAGINA, editar: false, selecionar: false, sel: new Set() };
  const ehAdmin = () => !!senha;

  /* ---------- preço ---------- */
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

  function ver(p) {
    const e = edicoes[p.id] || {};
    return { ...p, nome: e.nome ?? p.nome, codigo: e.codigo ?? p.codigo ?? "", preco: precos[p.id] ?? null };
  }

  /* ---------- rascunho / alterações ---------- */
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function contarAlteracoes() {
    const ids = new Set([...Object.keys(precos), ...Object.keys(publicado.precos), ...Object.keys(edicoes), ...Object.keys(publicado.edicoes)]);
    let n = 0;
    ids.forEach(id => { if (precos[id] !== publicado.precos[id] || !igual(edicoes[id], publicado.edicoes[id])) n++; });
    return n;
  }
  function atualizarBarraSalvar() {
    const n = ehAdmin() ? contarAlteracoes() : 0;
    $("#barraSalvar").hidden = n === 0;
    $("#salvarTexto").textContent = `${n} produto${n === 1 ? "" : "s"} com alteração não salva`;
    document.body.classList.toggle("com-barra", n > 0 || estado.selecionar);
  }
  function definirPreco(id, v) {
    if (v == null) delete precos[id]; else precos[id] = v;
    atualizarBarraSalvar();
  }
  window.addEventListener("beforeunload", e => { if (ehAdmin() && contarAlteracoes()) { e.preventDefault(); e.returnValue = ""; } });

  /* ---------- WhatsApp ---------- */
  function linkPedido(p) {
    let msg = `Olá! Quero fazer o pedido deste produto do catálogo Dourali:\n\n*${p.nome}*`;
    if (p.codigo) msg += `\nCód. ${p.codigo}`;
    if (p.preco != null) msg += `\nValor: ${fmtPreco(p.preco)}`;
    return `https://wa.me/${WHATS_NUMERO}?text=${encodeURIComponent(msg)}`;
  }
  const icoZap = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.98L2 22l5.17-1.5A9.93 9.93 0 1 0 12.04 2Zm0 18.13a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.07.89.9-2.99-.2-.31a8.22 8.22 0 1 1 6.85 3.74Zm4.5-6.15c-.25-.12-1.46-.72-1.68-.8-.23-.08-.39-.12-.56.12-.16.25-.64.8-.78.97-.15.16-.29.18-.54.06a6.73 6.73 0 0 1-3.32-2.9c-.25-.43.25-.4.71-1.33.08-.16.04-.3-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.41-.56-.42h-.48a.92.92 0 0 0-.66.31 2.78 2.78 0 0 0-.87 2.07 4.83 4.83 0 0 0 1.01 2.56 11.07 11.07 0 0 0 4.24 3.75c1.58.68 2.2.74 2.99.62.48-.07 1.46-.6 1.67-1.18.2-.58.2-1.07.15-1.18-.06-.1-.22-.16-.47-.28Z"/></svg>`;
  const htmlPedido = () => `${icoZap}<span>Faça seu pedido aqui<small>${WHATS_TEXTO}</small></span>`;
  $("#rodapeZap").href = `https://wa.me/${WHATS_NUMERO}?text=${encodeURIComponent("Olá! Vim pelo catálogo Dourali.")}`;

  /* ---------- imagens ---------- */
  const viaProxy = url => url ? "/api/img?u=" + encodeURIComponent(url) : "";
  const miniatura = p => (p.miniaturas && p.miniaturas[0]) || (p.imagens[0] || "").replace("/vendizap-produtos/", "/vendizap-produtos-thumbs/");

  /* ---------- aviso ---------- */
  let avisoTimer;
  function aviso(msg, tempo = 2800) {
    const el = $("#aviso");
    el.textContent = msg;
    el.classList.add("on");
    clearTimeout(avisoTimer);
    avisoTimer = setTimeout(() => el.classList.remove("on"), tempo);
  }

  /* ---------- filtros ---------- */
  const normalizar = s => (s || "").toString().normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  function filtrados() {
    const termo = normalizar(estado.busca);
    const filtroPreco = ehAdmin() ? estado.filtroPreco : "todos";
    return base.produtos.map(ver).filter(p => {
      if (estado.categoria && p.categoria !== estado.categoria) return false;
      if (filtroPreco === "com" && p.preco == null) return false;
      if (filtroPreco === "sem" && p.preco != null) return false;
      if (termo && !normalizar(p.nome + " " + p.codigo).includes(termo)) return false;
      return true;
    });
  }

  /* ---------- render ---------- */
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const icoBaixar = `<svg viewBox="0 0 24 24"><path d="M11 3h2v9.17l3.59-3.58L18 10l-6 6-6-6 1.41-1.41L11 12.17V3zM5 18h14v2H5z"/></svg>`;

  function categoriasLista() {
    const cont = new Map();
    base.produtos.forEach(p => cont.set(p.categoria, (cont.get(p.categoria) || 0) + 1));
    const ordem = [...(base.categorias || []), ...[...cont.keys()].sort()];
    return [...new Set(ordem)].filter(c => cont.has(c)).map(c => [c, cont.get(c)]);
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
    $("#massaCategoria").innerHTML = `<option value="">Todas as categorias</option>` + cats.map(([c, n]) => `<option value="${esc(c)}">${esc(c)} (${n})</option>`).join("");
  }

  function htmlCard(p) {
    const admin = ehAdmin();
    const mudou = admin && precos[p.id] !== publicado.precos[p.id];
    const preco = p.preco != null ? `<span class="card-preco">${fmtPreco(p.preco)}</span>` : `<span class="card-preco sem">Consulte o preço</span>`;
    const blocoAdmin = admin ? `
      <div class="card-admin">
        ${estado.editar
          ? `<input class="card-preco-input${mudou ? " mudou" : ""}" data-acao="preco" inputmode="decimal" placeholder="R$ 0,00" value="${esc(valorParaCampo(p.preco))}" aria-label="Preço de ${esc(p.nome)}" />`
          : ""}
        <button class="btn-baixar" data-acao="baixar" title="Baixar imagem" aria-label="Baixar imagem de ${esc(p.nome)}">${icoBaixar}</button>
      </div>` : "";
    return `
      <article class="card${estado.sel.has(p.id) ? " sel" : ""}" data-id="${esc(p.id)}">
        <span class="card-check"></span>
        <button class="card-foto" data-acao="abrir" aria-label="Ver ${esc(p.nome)}">
          <img loading="lazy" src="${esc(miniatura(p))}" alt="${esc(p.nome)}" />
        </button>
        <h3 class="card-nome">${esc(p.nome)}</h3>
        ${p.codigo ? `<span class="card-cod">Cód. ${esc(p.codigo)}</span>` : ""}
        ${admin && estado.editar ? "" : preco}
        ${blocoAdmin}
        <a class="btn-pedido" data-acao="pedido" href="${esc(linkPedido(p))}" target="_blank" rel="noopener">${htmlPedido()}</a>
      </article>`;
  }

  function render() {
    document.body.classList.toggle("admin", ehAdmin());
    document.body.classList.toggle("selecionando", ehAdmin() && estado.selecionar);
    const lista = filtrados();
    $("#tituloLista").textContent = estado.categoria || "Todos os produtos";
    const comPreco = lista.filter(p => p.preco != null).length;
    $("#contagem").textContent = `${lista.length} produto${lista.length === 1 ? "" : "s"}` + (ehAdmin() ? ` · ${comPreco} com preço` : "");
    $("#grade").innerHTML = lista.slice(0, estado.limite).map(htmlCard).join("");
    $("#vazio").hidden = lista.length > 0;
    $("#vazio").textContent = base.produtos.length ? "Nenhum produto encontrado." : "Carregando produtos…";
    $("#maisBtn").hidden = lista.length <= estado.limite;
    $("#maisBtn").textContent = `Ver mais produtos (${lista.length - estado.limite} restantes)`;
    $("#barraSelecao").hidden = !(ehAdmin() && estado.selecionar);
    $("#selContagem").textContent = `${estado.sel.size} selecionado${estado.sel.size === 1 ? "" : "s"}`;
    atualizarBarraSalvar();
  }

  /* ---------- eventos da grade ---------- */
  $("#grade").addEventListener("click", e => {
    const card = e.target.closest(".card");
    if (!card) return;
    const id = card.dataset.id;
    const acao = e.target.closest("[data-acao]")?.dataset.acao;
    if (acao === "preco" || acao === "pedido") return;
    if (acao === "baixar") { baixarUm(id); return; }
    if (ehAdmin() && estado.selecionar) {
      estado.sel.has(id) ? estado.sel.delete(id) : estado.sel.add(id);
      card.classList.toggle("sel");
      $("#selContagem").textContent = `${estado.sel.size} selecionado${estado.sel.size === 1 ? "" : "s"}`;
      return;
    }
    if (acao === "abrir") abrirDetalhe(id);
  });
  $("#grade").addEventListener("change", e => {
    if (e.target.dataset.acao !== "preco") return;
    const id = e.target.closest(".card").dataset.id;
    const v = lerValor(e.target.value);
    if (Number.isNaN(v)) { aviso("Preço inválido. Use, por exemplo, 49,90"); e.target.value = valorParaCampo(precos[id] ?? null); return; }
    definirPreco(id, v);
    e.target.value = valorParaCampo(v);
    e.target.classList.toggle("mudou", precos[id] !== publicado.precos[id]);
    const lista = filtrados();
    $("#contagem").textContent = `${lista.length} produto${lista.length === 1 ? "" : "s"} · ${lista.filter(x => x.preco != null).length} com preço`;
  });
  $("#grade").addEventListener("keydown", e => {
    if (e.target.dataset.acao === "preco" && e.key === "Enter") {
      e.preventDefault();
      const inputs = [...document.querySelectorAll(".card-preco-input")];
      const i = inputs.indexOf(e.target);
      e.target.dispatchEvent(new Event("change", { bubbles: true }));
      if (inputs[i + 1]) { inputs[i + 1].focus(); inputs[i + 1].select(); }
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
    $("#detNomeTxt").textContent = p.nome;
    $("#detCodigoTxt").textContent = p.codigo ? `Cód. ${p.codigo}` : "";
    const dp = $("#detPrecoTxt");
    dp.textContent = p.preco != null ? fmtPreco(p.preco) : "Consulte o preço";
    dp.classList.toggle("sem", p.preco == null);
    $("#detNome").value = p.nome;
    $("#detCodigo").value = p.codigo;
    $("#detPreco").value = valorParaCampo(p.preco);
    $("#detDetalhes").textContent = p.detalhes || "";
    $("#detPedido").href = linkPedido(p);
    $("#detPedido").innerHTML = htmlPedido();
    const foto = $("#detFoto");
    foto.src = p.imagens[0] || miniatura(p);
    foto.alt = p.nome;
    foto.dataset.i = "0";
    const minis = $("#detMinis");
    minis.innerHTML = p.imagens.length > 1 ? p.imagens.map((u, i) => `<img src="${esc((p.miniaturas && p.miniaturas[i]) || u)}" data-i="${i}" class="${i === 0 ? "ativo" : ""}" alt="" />`).join("") : "";
    minis.onclick = ev => {
      const im = ev.target.closest("img");
      if (!im) return;
      foto.src = p.imagens[Number(im.dataset.i)];
      foto.dataset.i = im.dataset.i;
      minis.querySelectorAll("img").forEach(x => x.classList.toggle("ativo", x === im));
    };
    $("#detCompartilhar").hidden = !(navigator.canShare && window.File);
    $("#detalhe").showModal();
  }

  function salvarDetalhe() {
    if (!atualId || !ehAdmin()) return;
    const bruto = base.produtos.find(p => p.id === atualId);
    const nome = $("#detNome").value.trim();
    const codigo = $("#detCodigo").value.trim();
    const e = {};
    if (nome && nome !== bruto.nome) e.nome = nome;
    if (codigo !== (bruto.codigo || "")) e.codigo = codigo;
    if (Object.keys(e).length) edicoes[atualId] = e; else delete edicoes[atualId];
    const v = lerValor($("#detPreco").value);
    if (Number.isNaN(v)) aviso("Preço inválido — não foi alterado.");
    else definirPreco(atualId, v);
    $("#detPedido").href = linkPedido(ver(bruto));
  }
  ["#detNome", "#detCodigo", "#detPreco"].forEach(s => $(s).addEventListener("change", salvarDetalhe));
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
    delete edicoes[atualId];
    const p = ver(base.produtos.find(x => x.id === atualId));
    $("#detNome").value = p.nome; $("#detCodigo").value = p.codigo;
    atualizarBarraSalvar();
    aviso("Nome e código originais restaurados.");
  };

  /* ---------- login / sessão admin ---------- */
  async function chamarApi(corpo) {
    const r = await fetch("/api/precos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
    let d = {};
    try { d = await r.json(); } catch {}
    if (!r.ok) throw Object.assign(new Error(d.erro || `erro ${r.status}`), { status: r.status });
    return d;
  }

  function abrirLogin() {
    $("#loginErro").hidden = true;
    $("#senha").value = "";
    $("#login").showModal();
    setTimeout(() => $("#senha").focus(), 50);
  }
  $("#btnEntrar").onclick = abrirLogin;
  $("#formLogin").addEventListener("submit", async e => {
    e.preventDefault();
    const tentativa = $("#senha").value;
    const btn = $("#btnLogin");
    btn.disabled = true; btn.textContent = "Entrando…";
    try {
      await chamarApi({ acao: "entrar", senha: tentativa });
      senha = tentativa;
      gravar(SS_SENHA, senha, sessionStorage);
      $("#login").close();
      if (location.hash === "#admin") history.replaceState(null, "", location.pathname + location.search);
      render();
      aviso("Você entrou como admin. Ligue “Editar preços” para alterar.");
    } catch (err) {
      $("#loginErro").textContent = err.status === 401 ? "Senha incorreta." : `Não foi possível entrar (${err.message}).`;
      $("#loginErro").hidden = false;
    } finally {
      btn.disabled = false; btn.textContent = "Entrar";
    }
  });
  $("#btnSair").onclick = () => {
    if (contarAlteracoes() && !confirm("Há alterações não salvas. Sair mesmo assim e descartar?")) return;
    senha = null;
    sessionStorage.removeItem(SS_SENHA);
    precos = { ...publicado.precos }; edicoes = structuredClone(publicado.edicoes);
    estado.editar = estado.selecionar = false; estado.sel.clear();
    $("#modoEdicao").checked = $("#modoSelecao").checked = false;
    render();
    aviso("Você saiu da área do admin.");
  };

  /* ---------- salvar para todos ---------- */
  $("#salvar").onclick = async () => {
    const btn = $("#salvar");
    btn.disabled = true; btn.textContent = "Salvando…";
    try {
      const d = await chamarApi({ acao: "salvar", senha, precos, edicoes });
      publicado = { precos: { ...precos }, edicoes: structuredClone(edicoes), atualizadoEm: d.atualizadoEm };
      render();
      aviso(`Preços salvos! Todos os visitantes já veem os novos valores (${d.total} produtos com preço).`, 4000);
    } catch (err) {
      if (err.status === 401) { aviso("Sua sessão expirou. Entre de novo e salve."); senha = null; sessionStorage.removeItem(SS_SENHA); abrirLogin(); }
      else aviso("Não consegui salvar: " + err.message, 5000);
    } finally {
      btn.disabled = false; btn.textContent = "Salvar para todos";
    }
  };
  $("#descartar").onclick = () => {
    if (!confirm("Descartar as alterações não salvas?")) return;
    precos = { ...publicado.precos }; edicoes = structuredClone(publicado.edicoes);
    render();
  };

  /* ---------- imagem para download ---------- */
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
      tentar(url, viaProxy(url));
    });
    cacheImg.set(url, pr);
    pr.catch(() => cacheImg.delete(url));
    return pr;
  }
  function quebrarTexto(ctx, texto, larguraMax, maxLinhas) {
    const linhas = [];
    let atual = "";
    for (const w of texto.split(/\s+/)) {
      const teste = atual ? atual + " " + w : w;
      if (ctx.measureText(teste).width <= larguraMax) atual = teste;
      else { if (atual) linhas.push(atual); atual = w; }
    }
    if (atual) linhas.push(atual);
    if (linhas.length > maxLinhas) {
      const c = linhas.slice(0, maxLinhas);
      let ult = c[maxLinhas - 1];
      while (ctx.measureText(ult + "…").width > larguraMax && ult.length) ult = ult.slice(0, -1);
      c[maxLinhas - 1] = ult.trim() + "…";
      return c;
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

    const extraZap = opcoes.mostrarZap ? 70 : 0;
    const rodapeH = (opcoes.formato === "quadrado" ? 250 : 300) + extraZap;
    const areaH = H - rodapeH;

    // fundo creme com brilho suave
    const fundo = ctx.createRadialGradient(W / 2, areaH * 0.45, 40, W / 2, areaH * 0.45, W * 0.75);
    fundo.addColorStop(0, "#fffaf0"); fundo.addColorStop(1, "#efe4d3");
    ctx.fillStyle = fundo; ctx.fillRect(0, 0, W, areaH);

    // foto em círculo com aro dourado
    const r = Math.min(W, areaH) * 0.40;
    const cx = W / 2, cy = areaH / 2 + 10;
    ctx.save();
    ctx.shadowColor = "rgba(120,85,30,.28)"; ctx.shadowBlur = 50; ctx.shadowOffsetY = 18;
    ctx.beginPath(); ctx.arc(cx, cy, r + 16, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill();
    ctx.restore();
    const aro = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    aro.addColorStop(0, "#f2d9a4"); aro.addColorStop(.5, "#b8893b"); aro.addColorStop(1, "#e7c67f");
    ctx.beginPath(); ctx.arc(cx, cy, r + 9, 0, Math.PI * 2); ctx.lineWidth = 6; ctx.strokeStyle = aro; ctx.stroke();
    try {
      const im = await carregarImagem(p.imagens[idxFoto] || p.imagens[0]);
      const esc2 = Math.max((2 * r) / im.naturalWidth, (2 * r) / im.naturalHeight);
      const w = im.naturalWidth * esc2, h = im.naturalHeight * esc2;
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
      ctx.drawImage(im, cx - w / 2, cy - h / 2, w, h);
      ctx.restore();
    } catch {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = "#f4efe8"; ctx.fill();
    }

    if (opcoes.mostrarMarca) {
      ctx.textAlign = "center";
      ctx.font = `600 56px "Cormorant Garamond", Georgia, serif`;
      ctx.fillStyle = "#a57a30";
      ctx.fillText("Dourali", W / 2, Math.max(70, cy - r - 46));
    }

    // faixa inferior
    const y0 = areaH;
    ctx.fillStyle = "#1c1714"; ctx.fillRect(0, y0, W, rodapeH);
    const linhaOuro = ctx.createLinearGradient(0, 0, W, 0);
    linhaOuro.addColorStop(0, "#9b712c"); linhaOuro.addColorStop(.5, "#e7c67f"); linhaOuro.addColorStop(1, "#9b712c");
    ctx.fillStyle = linhaOuro; ctx.fillRect(0, y0, W, 6);

    const margem = 64, larguraTexto = W - margem * 2;
    const alturaBloco = rodapeH - extraZap;
    let larguraPreco = 0;
    if (p.preco != null) {
      ctx.font = `700 92px "Cormorant Garamond", Georgia, serif`;
      const txt = fmtPreco(p.preco);
      larguraPreco = ctx.measureText(txt).width;
      const g = ctx.createLinearGradient(0, y0 + 80, 0, y0 + 200);
      g.addColorStop(0, "#f2d9a4"); g.addColorStop(1, "#c9963f");
      ctx.fillStyle = g; ctx.textAlign = "right";
      ctx.fillText(txt, W - margem, y0 + alturaBloco / 2 + 34);
    }
    ctx.textAlign = "left";
    const larguraNome = p.preco != null ? larguraTexto - larguraPreco - 40 : larguraTexto;
    ctx.font = `500 44px "Outfit", system-ui, sans-serif`;
    ctx.fillStyle = "#f6efe4";
    const linhas = quebrarTexto(ctx, p.nome, larguraNome, 3);
    const alturaLinha = 54;
    const blocoH = linhas.length * alturaLinha + (p.codigo ? 50 : 0);
    let y = y0 + (alturaBloco - blocoH) / 2 + 40;
    linhas.forEach(l => { ctx.fillText(l, margem, y); y += alturaLinha; });
    if (p.codigo) {
      ctx.font = `400 32px "Outfit", system-ui, sans-serif`;
      ctx.fillStyle = "#c9b89c";
      ctx.fillText(`Cód. ${p.codigo}`, margem, y + 6);
    }
    if (opcoes.mostrarZap) {
      ctx.fillStyle = "rgba(255,255,255,.08)"; ctx.fillRect(0, H - extraZap, W, extraZap);
      ctx.font = `500 32px "Outfit", system-ui, sans-serif`;
      ctx.fillStyle = "#e7c67f"; ctx.textAlign = "center";
      ctx.fillText(`Pedidos pelo WhatsApp ${WHATS_TEXTO}`, W / 2, H - extraZap / 2 + 11);
    }

    const blob = await new Promise((ok, falha) => {
      try { c.toBlob(b => b ? ok(b) : falha(new Error("canvas")), "image/jpeg", 0.92); } catch (e) { falha(e); }
    });
    return { blob, nome: nomeArquivo(p) };
  }
  function nomeArquivo(p) {
    const b = (p.codigo ? p.codigo + " " : "") + p.nome;
    return b.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9 _-]/g, "").trim().replace(/\s+/g, "-").slice(0, 80) + ".jpg";
  }
  function baixarBlob(blob, nome) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = nome;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  async function baixarUm(id, idxFoto = 0) {
    try {
      aviso("Gerando imagem…");
      const { blob, nome } = await gerarImagem(id, idxFoto);
      baixarBlob(blob, nome);
      aviso("Imagem baixada.");
    } catch (e) { console.error(e); aviso("Não consegui gerar a imagem."); }
  }
  async function baixarVarios(ids) {
    if (!ids.length) { aviso("Selecione pelo menos um produto."); return; }
    if (ids.length === 1) return baixarUm(ids[0]);
    if (!window.JSZip) { aviso("Carregando… tente de novo em instantes."); return; }
    const btn = $("#selBaixar");
    btn.disabled = true;
    const zip = new JSZip(), usados = new Set();
    let ok = 0;
    for (let i = 0; i < ids.length; i++) {
      btn.textContent = `Gerando ${i + 1}/${ids.length}…`;
      try {
        const { blob, nome } = await gerarImagem(ids[i]);
        let n = nome, k = 2;
        while (usados.has(n)) n = nome.replace(/\.jpg$/, `-${k++}.jpg`);
        usados.add(n); zip.file(n, blob); ok++;
      } catch (e) { console.warn("falhou", ids[i], e); }
    }
    btn.textContent = "Compactando…";
    const arquivo = await zip.generateAsync({ type: "blob" });
    const rotulo = (estado.categoria || "produtos").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-");
    baixarBlob(arquivo, `Dourali-${rotulo}-${ok}-imagens.zip`);
    btn.disabled = false; btn.textContent = "Baixar imagens";
    aviso(`${ok} imagens baixadas${ok < ids.length ? ` (${ids.length - ok} falharam)` : ""}.`);
  }

  /* ---------- controles ---------- */
  let buscaTimer;
  $("#busca").addEventListener("input", e => {
    clearTimeout(buscaTimer);
    buscaTimer = setTimeout(() => { estado.busca = e.target.value; estado.limite = POR_PAGINA; render(); }, 180);
  });
  $("#modoEdicao").addEventListener("change", e => { estado.editar = e.target.checked; render(); });
  $("#modoSelecao").addEventListener("change", e => { estado.selecionar = e.target.checked; if (!estado.selecionar) estado.sel.clear(); render(); });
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
    const cat = $("#massaCategoria").value, soVazios = $("#massaSoVazios").checked;
    let n = 0;
    base.produtos.forEach(p => {
      if (cat && p.categoria !== cat) return;
      if (soVazios && precos[p.id] != null) return;
      precos[p.id] = v; n++;
    });
    render();
    aviso(`${fmtPreco(v)} aplicado em ${n} produto${n === 1 ? "" : "s"}. Lembre de salvar.`);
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
    render();
    aviso(`Ajuste de ${pct > 0 ? "+" : ""}${pct}% em ${n} produto${n === 1 ? "" : "s"}. Lembre de salvar.`);
  };
  $("#optMarca").checked = opcoes.mostrarMarca;
  $("#optZap").checked = opcoes.mostrarZap;
  $("#optFormato").value = opcoes.formato;
  const salvarOpcoes = () => {
    opcoes = { mostrarMarca: $("#optMarca").checked, mostrarZap: $("#optZap").checked, formato: $("#optFormato").value };
    gravar(LS_OPCOES, opcoes);
  };
  ["#optMarca", "#optZap", "#optFormato"].forEach(s => $(s).addEventListener("change", salvarOpcoes));
  $("#exportar").onclick = () => {
    const dados = { app: "dourali", versao: 2, exportadoEm: new Date().toISOString(), precos, edicoes };
    baixarBlob(new Blob([JSON.stringify(dados, null, 2)], { type: "application/json" }), `Dourali-precos-${new Date().toISOString().slice(0, 10)}.json`);
  };
  $("#importar").addEventListener("change", async e => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const dados = JSON.parse(await f.text());
      if (!dados || typeof dados.precos !== "object") throw new Error();
      precos = { ...dados.precos }; edicoes = { ...(dados.edicoes || {}) };
      render();
      aviso(`Backup carregado: ${Object.keys(precos).length} preços. Toque em “Salvar para todos” para publicar.`, 4500);
    } catch { aviso("Arquivo de backup inválido."); }
    e.target.value = "";
  });

  /* ---------- carregamento ---------- */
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
    return r.json();
  }
  async function carregarBase(forcar = false) {
    try {
      const d = await buscarJson("/api/produtos" + (forcar ? "?t=" + Date.now() : ""));
      if (!d.produtos?.length) throw new Error("vazio");
      const pb = prepararBase(d);
      try { localStorage.setItem(LS_BASE, JSON.stringify(pb)); } catch {}
      return { d: pb, fonte: "ao vivo" };
    } catch (e) { console.warn("api/produtos:", e.message); }
    const salvo = ler(LS_BASE, null);
    if (salvo?.produtos?.length) return { d: salvo, fonte: "cópia salva neste aparelho" };
    try { const d = await buscarJson("data/produtos.json"); return { d: prepararBase(d), fonte: "arquivo do site" }; }
    catch (e) { console.warn("data/produtos.json:", e.message); }
    return { d: { produtos: [], categorias: [] }, fonte: "" };
  }
  async function carregarPrecos() {
    try {
      const d = await buscarJson("/api/precos" + (ehAdmin() ? "?t=" + Date.now() : ""));
      publicado = { precos: d.precos || {}, edicoes: d.edicoes || {}, atualizadoEm: d.atualizadoEm || null };
    } catch (e) { console.warn("api/precos:", e.message); }
    precos = { ...publicado.precos };
    edicoes = structuredClone(publicado.edicoes);
  }
  function mostrarInfoBase(fonte) {
    const data = base.atualizadoEm ? new Date(base.atualizadoEm).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—";
    const salvo = publicado.atualizadoEm ? new Date(publicado.atualizadoEm).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "nunca";
    $("#infoBase").textContent = base.produtos.length
      ? `${base.produtos.length} produtos (${fonte}), lista de ${data}. Preços salvos pela última vez em ${salvo}. Produtos novos da vitrine de origem aparecem sozinhos.`
      : "Nenhum produto carregado. Verifique a conexão e tente atualizar.";
  }
  async function iniciar(forcar = false) {
    const [{ d, fonte }] = await Promise.all([carregarBase(forcar), carregarPrecos()]);
    base = d;
    if (!base.produtos.length) aviso("Não consegui carregar os produtos.");
    mostrarInfoBase(fonte);
    renderCategorias();
    render();
    return fonte;
  }
  $("#atualizarBase").onclick = async () => {
    if (contarAlteracoes()) { aviso("Salve ou descarte as alterações antes de atualizar a lista."); return; }
    const b = $("#atualizarBase");
    b.disabled = true; b.textContent = "Atualizando…";
    const antes = base.produtos.length;
    const fonte = await iniciar(true);
    b.disabled = false; b.textContent = "Atualizar lista agora";
    const dif = base.produtos.length - antes;
    aviso(fonte === "ao vivo" ? `Lista atualizada: ${base.produtos.length} produtos (${dif >= 0 ? "+" : ""}${dif}).` : "Não deu para atualizar agora; usando a última lista salva.");
  };

  render();
  iniciar();
  if (location.hash === "#admin" && !ehAdmin()) abrirLogin();
})();
