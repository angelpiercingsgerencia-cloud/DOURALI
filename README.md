# Dourali — catálogo de semijoias

Catálogo com os produtos da vitrine de origem (scarlatsemijoias.vendizap.com), com a marca Dourali,
preços definidos por você e download de cada produto como imagem (foto + nome + código + preço).

## O que ele faz

- **Lista ao vivo**: a função `/api/produtos` busca os produtos da vitrine de origem (fotos, nomes, códigos e categorias).
  Produtos novos aparecem sozinhos (a lista fica em cache por até 6 h; o botão *Ferramentas → Atualizar agora* força a busca).
- **Preços só no seu aparelho**: ligue *Editar preços* e digite o valor em cada card (Enter pula para o próximo).
  Os preços ficam salvos no navegador. Também dá para editar nome e código abrindo o produto.
- **Preço em massa**: em *Ferramentas*, aplique um preço a uma categoria inteira (ou só aos que ainda não têm preço)
  e faça ajustes percentuais (+10%, -15%…).
- **Baixar imagem**: botão de download em cada card, ou *Selecionar* → *Baixar imagens* para gerar um ZIP.
  Formatos: retrato 1080×1350, quadrado 1080×1080 ou story 1080×1920. No celular, o produto aberto tem *Compartilhar*.
- **Backup**: *Ferramentas → Exportar backup* gera um arquivo `.json` com os preços. Use *Importar backup* em outro
  aparelho ou navegador para levar os preços junto. Limpar os dados do navegador apaga os preços — exporte de vez em quando.

## Publicar na Vercel

**Pelo GitHub (recomendado)**
1. Crie um repositório e envie todos os arquivos desta pasta (incluindo a pasta `api`).
2. Na Vercel: *Add New → Project*, escolha o repositório. Framework: **Other**. Sem comando de build. *Deploy*.

**Pela linha de comando**
```bash
npm i -g vercel
vercel --prod
```

> O projeto `dourali-catalogo` já existe no seu time da Vercel e está com a proteção padrão ligada
> (só quem está logado no time abre o link). Se quiser abrir sem login, desligue em
> *Settings → Deployment Protection*.

## Estrutura

```
index.html          página
styles.css          visual
app.js              lógica (preços, filtros, geração das imagens, ZIP)
api/produtos.js     função: lista de produtos ao vivo
api/img.js          função: repassa fotos caso o navegador bloqueie o uso no canvas
api/_vendizap.js    leitura da vitrine de origem
scripts/importar.mjs  gera data/produtos.json (cópia de reserva)
```

## Cópia de reserva (opcional)

Se a vitrine de origem ficar fora do ar, o app usa a última lista salva no seu aparelho.
Para também deixar uma cópia fixa no site, rode (Node 18+):

```bash
npm run importar
```

Isso cria `data/produtos.json`; publique de novo depois.
