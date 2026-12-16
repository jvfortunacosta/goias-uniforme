import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

// O middleware só confere a assinatura do cookie. Quem confere no banco se a
// sessão ainda vale é a primeira linha de cada página e API do painel: estes
// testes reprovam um arquivo novo que esqueça dela.
const arquivos = (pasta: string, nome: string) =>
  readdirSync(pasta, { recursive: true, encoding: "utf8" }).filter((f) => path.basename(f) === nome);

test("toda API do painel confere a sessão antes de qualquer coisa", () => {
  const raiz = "src/app/api/admin";
  const rotas = arquivos(raiz, "route.ts").filter((f) => !/^log(in|out)\//.test(f));
  assert.ok(rotas.length > 25);
  for (const rota of rotas) {
    const codigo = readFileSync(`${raiz}/${rota}`, "utf8");
    const segmento = rota.split(path.sep)[0];
    const funcoes = [...codigo.matchAll(/export (?:async function|const) (GET|POST|PUT|PATCH|DELETE)\b/g)];
    const corretas = [
      ...codigo.matchAll(
        /export async function (?:GET|POST|PUT|PATCH|DELETE)\([\s\S]*?\) \{\n {2}const negado = await barrarApi\("([\w-]+)"\);\n {2}if \(negado\) return negado;/g
      ),
    ];
    assert.ok(funcoes.length > 0, rota);
    assert.equal(corretas.length, funcoes.length, `${rota}: alguma função não começa por barrarApi`);
    for (const c of corretas) assert.equal(c[1], segmento, `${rota}: segmento errado`);
  }
});

test("toda página do painel confere a sessão na primeira linha", () => {
  const raiz = "src/app/admin/(painel)";
  const paginas = arquivos(raiz, "page.tsx");
  assert.ok(paginas.length > 20);
  for (const pagina of [...paginas, "layout.tsx"]) {
    const codigo = readFileSync(`${raiz}/${pagina}`, "utf8");
    const achado = codigo.match(
      /export default async function \w+\([\s\S]*?\) \{\n {2}(?:const session = )?await exigirPagina\("([\w-]*)"\);/
    );
    assert.ok(achado, `${pagina}: não começa por exigirPagina`);
    const partes = pagina.split(path.sep);
    assert.equal(achado[1], partes.length === 1 ? "" : partes[0], `${pagina}: segmento errado`);
  }
});
