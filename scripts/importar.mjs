// Atualiza data/produtos.json (cópia de segurança usada se a função /api/produtos falhar).
// Uso: npm run importar
import { writeFile, mkdir } from "node:fs/promises";
import { buscarProdutos } from "../api/_vendizap.js";

const dados = await buscarProdutos(process.argv[2]);
await mkdir(new URL("../data/", import.meta.url), { recursive: true });
await writeFile(new URL("../data/produtos.json", import.meta.url), JSON.stringify(dados));
console.log(`${dados.produtos.length} produtos em ${dados.categorias.length} categorias salvos em data/produtos.json`);
