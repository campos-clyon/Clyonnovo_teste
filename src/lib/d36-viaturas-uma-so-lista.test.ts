import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  ERRO_SEM_VIATURA,
  ERRO_VIATURA_DESCONHECIDA,
  OPCOES_DE_VIATURA_DO_PARCEIRO,
  SEM_VIATURA,
  TIPOS_ANTIGOS_MAPEADOS,
  VIATURAS,
  alternarViatura,
  lerViaturas,
  mudancaDasViaturas,
  textoDasViaturas,
  tipoDasViaturas,
  viaturaDaCargaParaOParceiro,
  viaturasDeclaradas,
  viaturasDoTipoAntigo,
  viaturasGravadas,
} from "./viaturas";
import { TIPOS_DE_VEICULO } from "./convite-profissional";
import { tamanhoDaCarrinha, tamanhoDasViaturas, cargaParaEste } from "./carga-da-carrinha";
import { validarDados } from "./edicao-profissional";
import { validarInscricao } from "./inscricao-profissional";
import { DEPOIS_DO_MODELO } from "./relogio-dos-testes";

/**
 * d36 (CEO e dono, 02-12-2026) — AS VIATURAS: UMA SÓ LISTA, DO PARCEIRO AO CLIENTE.
 *
 * Havia três listas (as três viaturas da proposta, as sete faixas antigas e
 * uma cópia de cinco na app Pro), e o mesmo nome com volumes diferentes.
 * Estes testes prendem: uma só lista nos ecrãs do site e do backoffice, cada
 * valor antigo de `tipoVeiculo` com resposta, o valor por carga igual para
 * quem já estava, e a viatura prometida ao cliente na API do parceiro.
 */

const raiz = process.cwd();
const ler = (p: string) => readFileSync(join(raiz, p), "utf8").replace(/\r\n/g, "\n");
/** O código sem comentários — um comentário a citar a lista antiga não é uma lista. */
const semNotas = (p: string) =>
  ler(p)
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
    .replace(/^[ \t]*\/\*[\s\S]*?\*\//gm, "")
    .replace(/^\s*\/\/.*$/gm, "");

function ficheiros(dir: string): string[] {
  const saida: string[] = [];
  for (const nome of readdirSync(join(raiz, dir))) {
    const rel = `${dir}/${nome}`;
    if (statSync(join(raiz, rel)).isDirectory()) saida.push(...ficheiros(rel));
    else if (/\.tsx?$/.test(nome) && !/\.test\.tsx?$/.test(nome)) saida.push(rel);
  }
  return saida;
}

describe("uma só lista: as três viaturas e «Não tenho viatura própria»", () => {
  it("as opções do parceiro são as três de VIATURAS, pela mesma ordem, e «sem viatura» no fim", () => {
    expect(OPCOES_DE_VIATURA_DO_PARCEIRO.map((o) => o.chave)).toEqual([
      ...VIATURAS.map((v) => v.chave),
      SEM_VIATURA,
    ]);
    expect(OPCOES_DE_VIATURA_DO_PARCEIRO.map((o) => o.nome)).toEqual([
      "Carrinha média",
      "Carrinha grande",
      "Camião de caixa",
      "Não tenho viatura própria",
    ]);
    expect(OPCOES_DE_VIATURA_DO_PARCEIRO[0].detalhe).toBe("10 m³ (até 2 300 kg)");
    expect(OPCOES_DE_VIATURA_DO_PARCEIRO[2].detalhe).toBe("19 a 22 m³ (até 3 500 kg)");
  });

  it("nenhum ecrã do site ou do backoffice desenha a lista antiga, nem escreve uma sua", () => {
    const ecras = [...ficheiros("src/app"), ...ficheiros("src/components")].filter((f) => f.endsWith(".tsx"));
    expect(ecras.length).toBeGreaterThan(20);
    for (const f of ecras) {
      const s = semNotas(f);
      expect(s, `${f} desenha TIPOS_DE_VEICULO`).not.toContain("TIPOS_DE_VEICULO.map");
      expect(s, `${f} tem uma lista de viaturas escrita à mão`).not.toMatch(
        /\{\s*id:\s*"(carrinha_pequena|carrinha_media|carrinha_grande|camiao|sem_veiculo)"/,
      );
    }
  });

  it("a candidatura, a inscrição, o perfil e o backoffice usam o mesmo componente", () => {
    for (const f of [
      "src/app/quero-ser-parceiro/FormularioDeCandidatura.tsx",
      "src/app/profissionais/InscricaoForm.tsx",
      "src/app/profissionais/painel/Perfil.tsx",
      "src/components/admin/AdminCandidaturasPanel.tsx",
      "src/components/admin/AdminProfissionaisPanel.tsx",
    ]) {
      expect(semNotas(f), f).toContain("<EscolhaDasViaturas");
    }
    expect(semNotas("src/components/EscolhaDasViaturas.tsx")).toContain("OPCOES_DE_VIATURA_DO_PARCEIRO.map");
  });

  it("«sem viatura» exclui as outras, e marcar uma viatura tira «sem viatura»", () => {
    expect(alternarViatura(["carrinha_10m3", "carrinha_16m3"], SEM_VIATURA)).toEqual([SEM_VIATURA]);
    expect(alternarViatura([SEM_VIATURA], "camiao_19_22m3")).toEqual(["camiao_19_22m3"]);
    expect(alternarViatura(["camiao_19_22m3"], "carrinha_10m3")).toEqual(["carrinha_10m3", "camiao_19_22m3"]);
    expect(alternarViatura(["carrinha_10m3"], "carrinha_10m3")).toEqual([]);
  });

  it("lê e grava: chaves válidas, pela ordem da lista; desconhecida é erro", () => {
    expect(lerViaturas(["camiao_19_22m3", "carrinha_16m3"])).toEqual({ ok: true, chaves: ["carrinha_16m3", "camiao_19_22m3"] });
    expect(lerViaturas("carrinha_10m3, sem_viatura")).toEqual({ ok: true, chaves: ["carrinha_10m3"] });
    expect(lerViaturas(["carrinha_pequena"])).toEqual({ ok: false, mensagem: ERRO_VIATURA_DESCONHECIDA });
    expect(ERRO_VIATURA_DESCONHECIDA).toBe(
      "Viatura desconhecida. Escolha uma de: carrinha_10m3, carrinha_16m3, camiao_19_22m3, sem_viatura.",
    );
    expect(textoDasViaturas(["camiao_19_22m3", "carrinha_10m3"])).toBe("carrinha_10m3,camiao_19_22m3");
    expect(textoDasViaturas([])).toBeNull();
    expect(viaturasGravadas("carrinha_16m3,lixo")).toEqual(["carrinha_16m3"]);
  });
});

describe("os sete valores antigos de tipoVeiculo continuam a ler-se", () => {
  it("o mapa conhece exactamente os sete de TIPOS_DE_VEICULO", () => {
    expect([...TIPOS_ANTIGOS_MAPEADOS].sort()).toEqual(TIPOS_DE_VEICULO.map((t) => t.id).sort());
  });

  it("cada um tem a viatura da especificação (ou, de propósito, nenhuma)", () => {
    expect(viaturasDoTipoAntigo("carrinha_media")).toEqual(["carrinha_10m3"]);
    expect(viaturasDoTipoAntigo("carrinha_grande")).toEqual(["carrinha_16m3"]);
    expect(viaturasDoTipoAntigo("camiao")).toEqual(["camiao_19_22m3"]);
    expect(viaturasDoTipoAntigo("camiao_grua")).toEqual(["camiao_19_22m3"]);
    expect(viaturasDoTipoAntigo("sem_veiculo")).toEqual([SEM_VIATURA]);
    expect(viaturasDoTipoAntigo("carrinha_pequena")).toEqual([]);
    expect(viaturasDoTipoAntigo("varios")).toEqual([]);
    expect(viaturasDoTipoAntigo(null)).toEqual([]);
  });

  it("a coluna nova manda; vazia, vale o tipo antigo", () => {
    expect(viaturasDeclaradas("carrinha_10m3,carrinha_16m3", "camiao")).toEqual(["carrinha_10m3", "carrinha_16m3"]);
    expect(viaturasDeclaradas(null, "carrinha_grande")).toEqual(["carrinha_16m3"]);
    expect(viaturasDeclaradas("", "varios")).toEqual([]);
  });

  it("o tipo derivado é o da maior, e «vários» deixa de se gerar", () => {
    expect(tipoDasViaturas(["carrinha_10m3"])).toBe("carrinha_media");
    expect(tipoDasViaturas(["carrinha_10m3", "carrinha_16m3"])).toBe("carrinha_grande");
    expect(tipoDasViaturas(["carrinha_16m3", "camiao_19_22m3"])).toBe("camiao");
    expect(tipoDasViaturas([SEM_VIATURA])).toBe("sem_veiculo");
    expect(tipoDasViaturas([])).toBeNull();
  });
});

describe("o valor por carga não muda para ninguém", () => {
  it("cada tipo antigo dá o mesmo tamanho de antes da d36", () => {
    const antes: Record<string, string | null> = {
      carrinha_pequena: "pequena",
      carrinha_media: "media",
      carrinha_grande: "grande",
      camiao: "grande",
      camiao_grua: "grande",
      varios: "grande",
      sem_veiculo: null,
    };
    for (const t of TIPOS_DE_VEICULO) expect(tamanhoDaCarrinha(t.id), t.id).toBe(antes[t.id]);
  });

  it("e cada viatura, gravada pelo tipo derivado, dá o tamanho dela", () => {
    for (const v of VIATURAS) {
      expect(tamanhoDaCarrinha(tipoDasViaturas([v.chave])), v.chave).toBe(tamanhoDasViaturas([v.chave]));
    }
    expect(tamanhoDasViaturas(["carrinha_10m3"])).toBe("media");
    expect(tamanhoDasViaturas(["carrinha_10m3", "camiao_19_22m3"])).toBe("grande");
    expect(cargaParaEste(350, tipoDasViaturas(["carrinha_10m3"]))!.porCarga).toBe(250);
  });
});

describe("o perfil e a ficha gravam as viaturas pela mesma regra", () => {
  it("viaturas: gravam-se, com o tipo derivado; vazia é o erro da especificação", () => {
    expect(mudancaDasViaturas({ viaturas: ["carrinha_16m3", "camiao_19_22m3"] })).toEqual({
      viaturas: "carrinha_16m3,camiao_19_22m3",
      tipoVeiculo: "camiao",
    });
    expect(mudancaDasViaturas({ viaturas: [] }).erro?.mensagem).toBe(ERRO_SEM_VIATURA);
    expect(ERRO_SEM_VIATURA).toBe("Escolha pelo menos uma viatura, ou “Não tenho viatura própria”.");
  });

  it("a app Pro de antes (só tipoVeiculo) continua aceite, sem apagar a segunda viatura", () => {
    expect(mudancaDasViaturas({ tipoVeiculo: "carrinha_grande" })).toEqual({
      viaturas: "carrinha_16m3",
      tipoVeiculo: "carrinha_grande",
    });
    expect(
      mudancaDasViaturas({ tipoVeiculo: "carrinha_grande" }, { viaturas: "carrinha_10m3,carrinha_16m3" }),
    ).toEqual({ tipoVeiculo: "carrinha_grande" });
    expect(mudancaDasViaturas({ tipoVeiculo: "carrinha_pequena" })).toEqual({ viaturas: null, tipoVeiculo: "carrinha_pequena" });
    expect(mudancaDasViaturas({ tipoVeiculo: "carrinha media" }).erro?.campo).toBe("tipoVeiculo");
  });

  it("a ficha do backoffice usa a mesma regra", () => {
    const r = validarDados({ viaturas: "carrinha_10m3" });
    expect(r.ok && r.dados.colunas).toEqual({ viaturas: "carrinha_10m3", tipoVeiculo: "carrinha_media" });
  });

  it("a rota do perfil devolve e grava as viaturas, e o SELECT lê a coluna", () => {
    const rota = semNotas("src/app/api/profissionais/perfil/route.ts");
    expect(rota).toContain("viaturas: viaturasDeclaradas(p.viaturas, p.tipoVeiculo)");
    expect(rota).toContain("mudancaDasViaturas(corpo, actual)");
    const db = ler("src/lib/db.ts");
    expect(db).toContain("ALTER TABLE providers ADD COLUMN viaturas VARCHAR(80) NULL DEFAULT NULL");
    expect(db).toMatch(/localidadeFiscal, tipoVeiculo, viaturas, fotoViaturaUrl/);
  });
});

describe("a candidatura e a inscrição pedem as viaturas", () => {
  it("a inscrição grava as viaturas e o tipo derivado; sem nada, o erro da especificação", () => {
    const base = {
      nome: "Parceiro Teste",
      email: "teste@example.com",
      telefone: "912345678",
      cidade: "Seixal",
      categorias: ["recolhas"],
      raioKm: 100,
      aceitaTermos: true,
    };
    const sem = validarInscricao({ ...base, viaturas: [] }, DEPOIS_DO_MODELO);
    expect(sem.ok).toBe(false);
    if (!sem.ok) expect(sem.erros.find((e) => e.campo === "viaturas")?.mensagem).toBe(ERRO_SEM_VIATURA);
    const com = validarInscricao({ ...base, viaturas: ["carrinha_16m3"] }, DEPOIS_DO_MODELO);
    if (com.ok) {
      expect(com.dados.viaturas).toBe("carrinha_16m3");
      expect(com.dados.tipoVeiculo).toBe("carrinha_grande");
    } else {
      expect(com.erros.map((e) => e.campo)).not.toContain("viaturas");
    }
  });

  it("a rota da candidatura lê as viaturas da lista única e ainda aceita o tipo da app de antes", () => {
    const rota = semNotas("src/app/api/parceiros/candidatura/route.ts");
    expect(rota).toContain("lerViaturas(corpo.viaturas)");
    expect(rota).toContain("TIPOS_ANTIGOS_MAPEADOS.includes(veiculoBruto)");
    expect(rota).not.toContain("TIPOS_DE_VEICULO");
  });
});

describe("a viatura prometida ao cliente vai na API do parceiro", () => {
  it("por carga de recolha: a gravada, com id, nome e m3", () => {
    const v = viaturaDaCargaParaOParceiro({ base: "carga", servico: "recolha_moveis", chaveGravada: "camiao_19_22m3", valorPorCargaSemIva: 280 });
    expect(v).toMatchObject({ id: "camiao_19_22m3", nome: "Camião de caixa", m3: "19–22 m³", prevista: false });
    expect(v!.frase).toContain("1 carga = o camião cheio de 19 a 22 m³");
    expect(v!.imagemUrl).toBe("https://clyon.pt/viaturas/camiao-19-22m3.png");
  });

  it("sem viatura gravada: a do valor, como prevista; sem valor nem viatura: null", () => {
    expect(viaturaDaCargaParaOParceiro({ base: "carga", servico: "esvaziamento", chaveGravada: null, valorPorCargaSemIva: 350 })).toMatchObject({
      id: "carrinha_16m3",
      prevista: true,
    });
    expect(viaturaDaCargaParaOParceiro({ base: "carga", servico: "esvaziamento", chaveGravada: null, valorPorCargaSemIva: null })).toBeNull();
  });

  it("nunca numa mudança, numa manutenção, nem fora da carga", () => {
    expect(viaturaDaCargaParaOParceiro({ base: "carga", servico: "mudanca_casa", chaveGravada: "carrinha_16m3", valorPorCargaSemIva: 350 })).toBeNull();
    expect(viaturaDaCargaParaOParceiro({ base: "carga", servico: "manutencao_casa", chaveGravada: "carrinha_16m3", valorPorCargaSemIva: 350 })).toBeNull();
    expect(viaturaDaCargaParaOParceiro({ base: "total", servico: "recolha_moveis", chaveGravada: "carrinha_16m3", valorPorCargaSemIva: 350 })).toBeNull();
  });

  it("a rota meus-pedidos manda o campo `viaturaDaCarga`, e a consulta lê a coluna", () => {
    const rota = semNotas("src/app/api/profissionais/meus-pedidos/route.ts");
    expect(rota).toMatch(/viaturaDaCarga:\s*viaturaDaCargaParaOParceiro\(\{/);
    const db = ler("src/lib/db.ts");
    const i = db.indexOf("export async function negociacoesDoProfissional(");
    expect(i).toBeGreaterThan(-1);
    expect(db.slice(i, db.indexOf("FROM ", db.indexOf("SELECT n.id, n.pedidoId", i)))).toContain("o.viaturaDaCarga");
  });

  it("o painel do parceiro mostra «Viatura prometida ao cliente» no trabalho", () => {
    const t = semNotas("src/app/profissionais/painel/Trabalhos.tsx");
    expect(t).toContain("{pedido.viaturaDaCarga && (");
    expect(t).toContain("tituloDaViaturaDaCarga(pedido.viaturaDaCarga)");
    expect(ler("src/lib/viaturas.ts")).toContain('"Viatura prometida ao cliente"');
  });
});
