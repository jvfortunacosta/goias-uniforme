import { test } from "node:test";
import assert from "node:assert/strict";
import { detectarTipoImagem } from "@/lib/imagem";
import { podeAcessarSegmento } from "@/lib/adminAcesso";

// SEC-13: o tipo da imagem vem dos bytes, não do que o navegador diz.
const bytes = (...b: number[]) => new Uint8Array([...b, ...new Array(16).fill(0)]);
const texto = (t: string) => new TextEncoder().encode(t);

test("reconhece JPEG, PNG e WebP pela assinatura", () => {
  assert.equal(detectarTipoImagem(bytes(0xff, 0xd8, 0xff, 0xe0)), "image/jpeg");
  assert.equal(detectarTipoImagem(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)), "image/png");
  assert.equal(detectarTipoImagem(texto("RIFF\x00\x00\x00\x00WEBPVP8 ")), "image/webp");
});

test("recusa HTML, SVG, GIF, PDF e arquivo vazio, mesmo se o navegador disser que é imagem", () => {
  for (const conteudo of ["<html><script>alert(1)</script>", "<svg xmlns='http://www.w3.org/2000/svg'>", "GIF89a", "%PDF-1.7", "RIFF\x00\x00\x00\x00WAVE"]) {
    assert.equal(detectarTipoImagem(texto(conteudo)), null, conteudo);
  }
  assert.equal(detectarTipoImagem(new Uint8Array()), null);
});

test("upload só pra Produtos, Notícias ou master", () => {
  assert.equal(podeAcessarSegmento("upload", false, ["seletiva"]), false);
  assert.equal(podeAcessarSegmento("upload", false, ["agenda", "videos"]), false);
  assert.equal(podeAcessarSegmento("upload", false, ["produtos"]), true);
  assert.equal(podeAcessarSegmento("upload", false, ["noticias"]), true);
  assert.equal(podeAcessarSegmento("upload", true, []), true);
});

test("mapa de acesso: logout livre, usuários só master, desconhecido só master", () => {
  assert.equal(podeAcessarSegmento("logout", false, []), true);
  assert.equal(podeAcessarSegmento("usuarios", false, ["pedidos", "produtos"]), false);
  assert.equal(podeAcessarSegmento("usuarios", true, []), true);
  assert.equal(podeAcessarSegmento("mensagens", false, ["seletiva"]), false);
  assert.equal(podeAcessarSegmento("seletiva", false, ["seletiva"]), true);
  assert.equal(podeAcessarSegmento("pedidos", false, ["seletiva"]), false);
  assert.equal(podeAcessarSegmento("jogos", false, ["agenda"]), true);
});
