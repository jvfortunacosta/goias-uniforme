import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { conteudoEhDoAtleta, permissaoDoEmail } from "@/lib/acessoAtletaRegras";
import { abaterPago, dividirEmParcelas, vencimentosMensais } from "@/lib/acordoRegras";
import { corteSchema, novoVideoSchema } from "@/lib/videotecaSchema";

const HOJE = "2027-03-10";
const atleta = (extra: object = {}) => ({
  nome: "Atleta Exemplo",
  cpf: null,
  email: "atleta@example.com",
  telefone: null,
  dataNascimento: "2000-01-01" as string | null,
  responsavelNome: null as string | null,
  responsavelCpf: null,
  responsavelEmail: null as string | null,
  responsavelTelefone: null,
  ativo: true,
  ...extra,
});

test("adulto vê tudo; e-mail de fora não vê nada", () => {
  assert.deepEqual(permissaoDoEmail("atleta@example.com", atleta(), HOJE), { financeiro: true, esportivo: true });
  assert.equal(permissaoDoEmail("outro@example.com", atleta(), HOJE), null);
});

test("menor vê o playbook, mas a mensalidade é só do responsável", () => {
  const menor = atleta({ dataNascimento: "2012-01-01", responsavelNome: "Resp", responsavelEmail: "resp@example.com" });
  assert.equal(permissaoDoEmail("atleta@example.com", menor, HOJE)?.financeiro, false);
  assert.equal(permissaoDoEmail("resp@example.com", menor, HOJE)?.financeiro, true);
  const semResponsavel = atleta({ dataNascimento: "2012-01-01" });
  assert.equal(permissaoDoEmail("atleta@example.com", semResponsavel, HOJE)?.financeiro, false);
});

test("sem data de nascimento, a mensalidade não aparece", () => {
  assert.equal(permissaoDoEmail("atleta@example.com", atleta({ dataNascimento: null }), HOJE)?.financeiro, false);
});

test("inativo ainda paga o que deve, mas não vê o playbook", () => {
  assert.deepEqual(permissaoDoEmail("atleta@example.com", atleta({ ativo: false }), HOJE), { financeiro: true, esportivo: false });
});

test("conteúdo só da modalidade e da unidade do atleta", () => {
  const a = { modalidades: ["fullpad"], unidades: ["ataque"] };
  assert.equal(conteudoEhDoAtleta({ modalidade: "fullpad", unidades: ["ataque", "defesa"] }, a), true);
  assert.equal(conteudoEhDoAtleta({ modalidade: "fullpad", unidades: [] }, a), true);
  assert.equal(conteudoEhDoAtleta({ modalidade: "fullpad", unidades: ["defesa"] }, a), false);
  assert.equal(conteudoEhDoAtleta({ modalidade: "flag", unidades: [] }, a), false);
});

test("parcelas somam o total e vencem todo mês", () => {
  assert.deepEqual(dividirEmParcelas(10_000, 3), [3334, 3333, 3333]);
  assert.deepEqual(vencimentosMensais("2027-01-31", 3), ["2027-01-31", "2027-02-28", "2027-03-31"]);
  assert.deepEqual(vencimentosMensais("2027-11-10", 3), ["2027-11-10", "2027-12-10", "2028-01-10"]);
});

test("acordo cancelado: o pago abate do mês mais antigo", () => {
  const r = abaterPago([{ valorCents: 7500 }, { valorCents: 7500 }, { valorCents: 7500 }], 10_000);
  assert.deepEqual(r.map((x) => x.restoCents), [0, 5000, 7500]);
});

test("corte e vídeo fora do formato são recusados", () => {
  const corte = { titulo: "Corte", inicioMs: 1000, fimMs: 5000 };
  assert.equal(corteSchema.safeParse(corte).success, true);
  assert.equal(corteSchema.safeParse({ ...corte, fimMs: 500 }).success, false);
  assert.equal(corteSchema.safeParse({ ...corte, quadroMs: 9000, desenho: [] }).success, false);
  const video = { titulo: "Jogo", modalidade: "flag", tipo: "video/mp4", tamanhoBytes: 10 };
  assert.equal(novoVideoSchema.safeParse(video).success, true);
  assert.equal(novoVideoSchema.safeParse({ ...video, tipo: "text/html" }).success, false);
  assert.equal(novoVideoSchema.safeParse({ ...video, tamanhoBytes: 5 * 1024 ** 3 }).success, false);
});

// Nada no caminho confere a sessão por elas: página nova que esqueça reprova aqui.
test("toda página da área do atleta começa por exigirAtleta", () => {
  const raiz = "src/app/atleta/(area)";
  const paginas = readdirSync(raiz, { recursive: true, encoding: "utf8" }).filter((f) => path.basename(f) === "page.tsx");
  assert.ok(paginas.length >= 5);
  for (const p of paginas) {
    assert.match(
      readFileSync(`${raiz}/${p}`, "utf8"),
      /export default async function \w+\([\s\S]*?\) \{\n {2}const \{[^}]+\} = await exigirAtleta\("(financeiro|esportivo)"/,
      p
    );
  }
});
