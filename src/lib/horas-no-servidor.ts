/**
 * AS HORAS DO TRABALHO, DO LADO DO SERVIDOR — 31-10-2026.
 *
 * As regras e as contas estão em `horas-do-trabalho.ts` (puro); aqui ficam as
 * três escritas e os avisos: marcar (só quem faz o trabalho), confirmar (o
 * cliente, ou a CLYON no backoffice) e contestar (só o cliente). Cada uma
 * escreve no histórico do pedido (início, fim, horas, quem e quando) e no
 * registo, e avisa o outro lado como os outros passos do terreno: push, e
 * WhatsApp ao cliente quando as horas são marcadas.
 */

import { after } from "next/server";
import {
  appendOrderHistory,
  confirmarHorasDoTrabalho,
  contestarHorasDoTrabalho,
  folhaDaNegociacao,
  gravarHorasDoTrabalho,
  negociacaoNoTerreno,
  negociacoesDoProfissional,
  registarPassagemDoPedido,
  registarSemFalhar,
} from "@/lib/db";
import { lerBase } from "@/lib/base-do-preco";
import { podeMostrarConcluir } from "@/lib/viagem-ate-ao-cliente";
import { diasDoTrabalho, jaEODiaDoTrabalho } from "@/lib/varios-dias";
import { diasParaGravar, lerDiasDasHoras } from "@/lib/dias-das-horas";
import { taxasDaNegociacao } from "@/lib/taxas-plataforma";
import { modeloDaLinha } from "@/lib/sem-factura";
import {
  diaDoInicio,
  horasConfirmadas,
  horasMarcadas,
  intervaloDasHoras,
  lerMotivoDaContestacao,
  podeMarcarHoras,
  resumoDasHoras,
  totalDasHoras,
  valorPorHoraDe,
  type HorasNaBase,
  type ResumoDasHoras,
} from "@/lib/horas-do-trabalho";
import { lerMateriaisDaProposta, lerQuantidadesUsadas, materiaisUsados } from "@/lib/materiais-da-proposta";
import { avisarOClienteDoPedido } from "@/lib/avisos-ao-cliente";
import { avisarProfissional } from "@/lib/avisos-do-backoffice";
import { avisarClienteDasHoras } from "@/lib/avisos-do-terreno";
import {
  contextoDaLinha,
  edicaoDaContestacao,
  enviarAFolha,
  extraDaConfirmacao,
  guardarRascunhoDaFolha,
  modeloDaFolhaNoServidor,
  type PelaEquipa,
} from "@/lib/folha-no-servidor";
import { conferirMarcaDaFolha, FOLHA_MUDOU, FOLHA_SEM_MARCA, marcaDaFolha } from "@/lib/o-que-o-cliente-viu";
import { resumoDaFolha } from "@/lib/folha-da-mudanca";
import type { RegimeDoProfissional } from "@/lib/pagamento-directo";

export type Resposta = { status: number; corpo: Record<string, unknown> };

const falha = (status: number, error: string): Resposta => ({ status, corpo: { ok: false, error } });

type LinhaComHoras = HorasNaBase & {
  valorAcordado?: number | string | null;
  taxaCliente?: unknown;
  taxaProfissional?: unknown;
  semFactura?: unknown;
  createdAt?: Date | string | null;
};

/**
 * O resumo das horas de uma linha da base, com as taxas e o modelo DELA. Com
 * `novoModelo` (d204: `modeloDaFolhaNoServidor`), o «cliente paga» é o da conta
 * do modelo de 15-11 com o regime do parceiro.
 */
export function resumoDaLinha(
  l: LinhaComHoras,
  novoModelo?: { regime: RegimeDoProfissional; faturaUnica?: boolean } | null,
): ResumoDasHoras | null {
  return resumoDasHoras(l, taxasDaNegociacao(l), modeloDaLinha(l, l.createdAt ?? null), novoModelo ?? null);
}

/** O mesmo, a ler o modelo da base (d204). Nunca lança: sem leitura, o resumo de antes. */
export async function resumoDaLinhaNoServidor(l: LinhaComHoras & { id?: unknown }): Promise<ResumoDasHoras | null> {
  const m = await modeloDaFolhaNoServidor(l as never).catch(() => null);
  return resumoDaLinha(l, m ? { regime: m.regime, ...(m.faturaUnica ? { faturaUnica: true } : {}) } : null);
}

/* ── Marcar (quem faz o trabalho) ───────────────────────────────────────── */

/** O que chega para gravar as horas (ou a folha da mudança). */
export type CorpoDasHoras = {
    negociacaoId?: unknown;
    dia?: unknown;
    inicio?: unknown;
    fim?: unknown;
    materiais?: unknown;
    // A folha da mudança (11-11-2026): só numa mudança com a lista de parceiros.
    pausas?: unknown;
    pessoas?: unknown;
    km?: unknown;
    motivoDosKm?: unknown;
    /** d70: `true` = «O cliente concordou com as pessoas a mais» (obrigatório acima de 3). */
    acordoDasPessoasAMais?: unknown;
    /** `true`: guarda só o rascunho da folha, sem enviar nem avisar o cliente (11-11-2026). */
    rascunho?: unknown;
};

export async function marcarHorasPeloProfissional(a: {
  providerId: number;
  nome: string | null;
  corpo: CorpoDasHoras;
  agora?: Date;
}): Promise<Resposta> {
  const agora = a.agora ?? new Date();
  const negociacaoId = Number(a.corpo.negociacaoId);
  if (!Number.isInteger(negociacaoId) || negociacaoId <= 0) return falha(400, "Trabalho não indicado.");

  // O trabalho tem de ser DELE — procura-se só entre os dele.
  const linha = (await negociacoesDoProfissional(a.providerId)).find((l) => l.id === negociacaoId);
  if (!linha) return falha(404, "Trabalho não encontrado.");

  const porHora = lerBase(linha.baseDoPreco) === "hora";
  if (!porHora) return falha(409, "Este trabalho não é por hora: não há horas a marcar.");
  const trabalhoClyon = linha.ofertaClyon != null || linha.valorFixoClyon != null;
  /*
   * d204 (03-12-2026, o #717): UM TRABALHO CLYON À HORA TAMBÉM TEM FOLHA. Antes
   * ficava de fora e o valor ficava no mínimo. Agora o parceiro marca as horas
   * como nos outros; o cliente confirma ou contesta no link, na conta ou na
   * app, e a CLYON pode confirmar no backoffice.
   *
   * E NO DIA DO TRABALHO NÃO É PRECISO O «CHEGUEI»: o dia (Lisboa) já chegou
   * chega para marcar as horas.
   */
  const jaEODia = jaEODiaDoTrabalho(diasDoTrabalho(linha as never), agora);

  /*
   * O RASCUNHO DA FOLHA (11-11-2026): `rascunho: true` guarda o que ele tem
   * escrito (pode estar a meio) e mais nada — sem histórico, sem lembretes e
   * sem aviso ao cliente. Só numa mudança com a lista (tarifa congelada),
   * depois do «Cheguei» dele e enquanto a folha não estiver confirmada; não
   * espera pelo «sim» do cliente à chegada, para a hora de início não se perder.
   */
  if (a.corpo.rascunho === true) {
    const daFolha = await folhaDaNegociacao(negociacaoId);
    if (!daFolha || !contextoDaLinha(daFolha, linha, agora)) return falha(409, "Este trabalho não tem folha da mudança.");
    if (linha.estado !== "acordada" || linha.confirmadoEm != null) return falha(409, "Este trabalho já não está à espera das horas.");
    if (linha.chegouEm == null && !jaEODia) return falha(409, "Marque primeiro que chegou.");
    if (horasConfirmadas(linha)) return falha(409, "As horas já estão confirmadas.");
    return guardarRascunhoDaFolha({ providerId: a.providerId, negociacaoId, corpo: a.corpo, agora });
  }

  const chegadaOk = jaEODia || podeMostrarConcluir(linha, trabalhoClyon);
  if (
    !podeMarcarHoras({
      porHora,
      estado: linha.estado,
      confirmadoEm: linha.confirmadoEm,
      pagoEm: linha.pagoEm,
      chegadaOk,
      horas: linha,
    })
  ) {
    if (!chegadaOk) return falha(409, "Marque primeiro que chegou, e espere que o cliente o confirme.");
    if (horasConfirmadas(linha)) return falha(409, "As horas já estão confirmadas.");
    return falha(409, "Este trabalho já não está à espera das horas.");
  }

  return gravarAsHoras({ linha, providerId: a.providerId, nome: a.nome, corpo: a.corpo, agora, trabalhoClyon });
}

/** A linha de uma negociação, como as duas portas a lêem (a do profissional e a do backoffice). */
type LinhaParaGravar = LinhaComHoras & {
  id: number | string;
  pedidoId: number;
  chegouEm?: Date | string | null;
  materiaisJson?: string | null;
};

/**
 * GRAVA AS HORAS (OU A FOLHA) — a mesma conta e a mesma forma para quem fez o
 * trabalho (na app ou no painel) e para a equipa que a preenche a pedido dele
 * (d26, 15-11-2026). Quem chama já conferiu que pode.
 */
async function gravarAsHoras(a: {
  linha: LinhaParaGravar;
  providerId: number;
  nome: string | null;
  corpo: CorpoDasHoras;
  agora: Date;
  trabalhoClyon: boolean;
  pelaEquipa?: PelaEquipa;
}): Promise<Resposta> {
  const { linha, agora, trabalhoClyon } = a;
  /*
   * A FOLHA DA MUDANÇA (11-11-2026): numa mudança com a lista de parceiros
   * (tarifa congelada), as horas vêm com as pausas, a equipa, os km e o
   * material, e a conta é a da tarifa dele — folha-no-servidor.ts. Todas as
   * outras seguem exactamente como antes.
   */
  const negociacaoId = Number(linha.id);
  const daFolha = await folhaDaNegociacao(negociacaoId);
  const semModelo = daFolha ? contextoDaLinha(daFolha, linha, agora) : null;
  // d3 (18-11-2026): a folha faz a conta do modelo de 15-11 com o regime congelado, como o valor final.
  const ctx = daFolha && semModelo ? contextoDaLinha(daFolha, linha, agora, await modeloDaFolhaNoServidor(linha as never)) : null;
  if (daFolha && ctx) {
    return enviarAFolha({
      providerId: a.providerId,
      nome: a.nome,
      negociacaoId,
      pelaEquipa: a.pelaEquipa,
      pedidoId: linha.pedidoId,
      folhaNaBase: daFolha,
      ctx,
      linha,
      corpo: a.corpo,
      agora,
    });
  }

  /*
   * d204: VÁRIOS DIAS (`dias: [{ dia, inicio, fim, pausa }]`), cada um com o
   * início e o fim, e as horas faturadas sobre a soma (dias-das-horas.ts). Sem
   * dias, um dia só, como sempre.
   */
  let intervalo: { inicioEm: Date; fimEm: Date; minutos: number; horasFaturadas: number };
  let diasJson: string | null = null;
  const diasEscritos = (a.corpo as { dias?: unknown }).dias;
  if (Array.isArray(diasEscritos) && diasEscritos.length > 0) {
    const lidos = lerDiasDasHoras(diasEscritos, agora);
    if (!lidos.ok) return falha(400, lidos.erro);
    intervalo = lidos.horas;
    diasJson = diasParaGravar(lidos.horas);
  } else {
    const dia =
      typeof a.corpo.dia === "string" && /^\d{4}-\d{2}-\d{2}$/.test(a.corpo.dia)
        ? a.corpo.dia
        : diaDoInicio(linha.chegouEm, agora);
    const lido = intervaloDasHoras({ dia, inicio: a.corpo.inicio, fim: a.corpo.fim }, agora);
    if (!lido.ok) return falha(400, lido.erro);
    intervalo = lido.intervalo;
  }

  const valorPorHora = valorPorHoraDe(linha);
  if (valorPorHora == null || valorPorHora <= 0) return falha(409, "Este trabalho não tem valor por hora acordado.");

  const m = lerMateriaisDaProposta(linha.materiaisJson);
  const quantidades = lerQuantidadesUsadas(a.corpo.materiais, m);
  const usados = materiaisUsados(m, quantidades);
  const valorDasHoras = totalDasHoras(valorPorHora, intervalo.horasFaturadas, usados.total);

  const primeiraVez = !horasMarcadas(linha);
  const gravou = await gravarHorasDoTrabalho(negociacaoId, a.providerId, {
    inicioEm: intervalo.inicioEm,
    fimEm: intervalo.fimEm,
    minutos: intervalo.minutos,
    horasFaturadas: intervalo.horasFaturadas,
    valorPorHora,
    valorDasHoras,
    materiaisUsadosJson: Object.keys(quantidades).length > 0 ? JSON.stringify(quantidades) : null,
    diasJson,
  });
  if (!gravou) return falha(409, "As horas já não se podem mudar neste trabalho.");

  const marcada: LinhaComHoras = {
    ...(linha as LinhaComHoras),
    horasInicioEm: intervalo.inicioEm,
    horasFimEm: intervalo.fimEm,
    horasMinutos: intervalo.minutos,
    horasFaturadas: intervalo.horasFaturadas,
    valorPorHora,
    valorDasHoras,
    materiaisUsadosJson: Object.keys(quantidades).length > 0 ? JSON.stringify(quantidades) : null,
    horasMarcadasEm: agora,
    horasContestadasEm: null,
    horasContestacao: null,
    horasDiasJson: diasJson,
  };
  const resumo = await resumoDaLinhaNoServidor({ ...marcada, id: negociacaoId } as never);
  const quem = (a.nome ?? "").trim() || `Prestador #${a.providerId}`;
  const eq = a.pelaEquipa;
  const linhaDaEquipa = eq
    ? `Folha do trabalho de ${quem} ${eq.textoDaEquipa} (negociação #${negociacaoId}): ${resumo?.textoParaAEquipa ?? ""}`
    : `${quem} ${primeiraVez ? "marcou" : "corrigiu"} as horas (negociação #${negociacaoId}): ${resumo?.textoParaAEquipa ?? ""}`;

  await appendOrderHistory(linha.pedidoId, {
    type: "created",
    by: eq ? null : { id: a.providerId, nome: quem, role: "profissional" },
    message: linhaDaEquipa,
  }).catch(() => {});
  await registarSemFalhar({
    acontecimento: "horas_marcadas",
    pedidoId: linha.pedidoId,
    negociacaoId,
    providerId: a.providerId,
    autorTipo: eq ? "clyon" : "profissional",
    autorNome: eq ? eq.nome : quem,
    valorProfissional: valorDasHoras,
    resumo: linhaDaEquipa,
    detalhe: {
      inicioEm: intervalo.inicioEm.toISOString(),
      fimEm: intervalo.fimEm.toISOString(),
      minutos: intervalo.minutos,
      horasFaturadas: intervalo.horasFaturadas,
      valorPorHora,
      materiais: quantidades,
    },
  });

  after(async () => {
    await avisarOClienteDoPedido(linha.pedidoId, "horas", { nome: a.nome, negociacaoId });
    // d204: num Trabalho CLYON também (o cliente confirma); não quando a equipa a preencheu (a CLYON confirma logo).
    if (!(trabalhoClyon && a.pelaEquipa) && resumo) {
      const n = await negociacaoNoTerreno(negociacaoId).catch(() => null);
      if (n) await avisarClienteDasHoras(n, resumo.textoParaOCliente, agora);
    }
  });

  return {
    status: 200,
    corpo: { ok: true, primeiraVez, horas: resumo, mensagem: resumo?.textoParaQuemFez ?? null },
  };
}

/**
 * A EQUIPA PREENCHE A FOLHA A PEDIDO DE QUEM FEZ O TRABALHO — d26, 15-11-2026.
 * Para quem não usa a app: num trabalho à hora já atribuído e ainda por dar
 * por feito, com as horas por confirmar. Não espera pelo «Cheguei» (a equipa
 * preenche depois do dia). A conta é a de `gravarAsHoras` — a mesma da app —
 * e a validação do cliente segue como sempre.
 */
export async function preencherPelaEquipa(a: {
  linha: LinhaParaGravar & { estado?: string | null; confirmadoEm?: Date | string | null; providerId?: unknown; profissionalNome?: string | null };
  porHora: boolean;
  trabalhoClyon: boolean;
  pelaEquipa: PelaEquipa;
  corpo: CorpoDasHoras;
  agora?: Date;
}): Promise<Resposta> {
  if (!a.porHora) return falha(409, "Este trabalho não é por hora: não há folha a preencher.");
  if (a.linha.estado !== "acordada") return falha(409, "Este trabalho ainda não tem quem o faça.");
  if (a.linha.confirmadoEm != null) return falha(409, "Este trabalho já está dado por feito.");
  if (horasConfirmadas(a.linha)) return falha(409, "As horas já estão confirmadas.");
  const providerId = Number(a.linha.providerId);
  if (!Number.isInteger(providerId) || providerId <= 0) return falha(409, "Este trabalho não tem quem o faça.");
  return gravarAsHoras({
    linha: a.linha,
    providerId,
    nome: a.linha.profissionalNome ?? null,
    corpo: a.corpo,
    agora: a.agora ?? new Date(),
    trabalhoClyon: a.trabalhoClyon,
    pelaEquipa: a.pelaEquipa,
  });
}

/* ── Confirmar (o cliente, ou a CLYON) ──────────────────────────────────── */

export async function confirmarAsHoras(a: {
  negociacaoId: number;
  pedidoId: number;
  providerId: number;
  por: "cliente" | "clyon";
  /** «pelo link do pedido», «na app», «no backoffice por Ana»… */
  onde: string;
  autorNome: string | null;
  linha: LinhaComHoras;
  /**
   * A MARCA DA FOLHA que quem confirma tem no ecrã (`marcaDaFolha` no pedido).
   * Só conta numa folha da mudança — ver o-que-o-cliente-viu.ts.
   */
  marcaVista?: unknown;
  agora?: Date;
}): Promise<Resposta> {
  if (!horasMarcadas(a.linha)) return falha(409, "Ainda não há horas marcadas neste trabalho.");
  if (horasConfirmadas(a.linha)) return falha(409, "As horas já estão confirmadas.");
  const agora = a.agora ?? new Date();
  const mudou: Resposta = { status: 409, corpo: { ok: false, error: FOLHA_MUDOU, folhaMudou: true } };
  const daFolha = await extraDaConfirmacao(a.negociacaoId, a.por, a.onde, agora);
  /*
   * A FOLHA VISTA (11-11-2026): a marca que veio tem de ser a da folha gravada
   * AGORA; e o comando que confirma leva essa mesma folha na condição — se o
   * parceiro a corrigir entre esta leitura e a escrita, não confirma nada.
   */
  if (daFolha) {
    const conferida = conferirMarcaDaFolha(a.marcaVista, daFolha.marca, agora);
    if (conferida === "mudou") return mudou;
    if (conferida === "sem_marca_recusada") return { status: 409, corpo: { ok: false, error: FOLHA_SEM_MARCA, folhaMudou: true } };
  }
  const gravou = await confirmarHorasDoTrabalho(
    a.negociacaoId,
    a.pedidoId,
    a.por,
    daFolha ? { taxaProfissional: daFolha.taxaProfissional, edicao: daFolha.edicao, folhaJson: daFolha.folhaJson } : null,
  );
  if (!gravou) {
    // Não confirmou: ou já não está à espera, ou a folha mudou a meio — relê-se para o dizer certo.
    if (daFolha) {
      const agoraGravada = await folhaDaNegociacao(a.negociacaoId).catch(() => null);
      if (agoraGravada?.folhaJson != null && marcaDaFolha(agoraGravada.folhaJson) !== daFolha.marca) return mudou;
    }
    return falha(409, "As horas já não estão à espera de confirmação.");
  }

  const resumo = await resumoDaLinhaNoServidor({ ...a.linha, id: a.negociacaoId, horasConfirmadasEm: new Date(), horasConfirmadasPor: a.por, valorAcordado: a.linha.valorDasHoras } as never);
  const frase = daFolha
    ? `Folha da mudança confirmada ${a.por === "clyon" ? "pela CLYON" : "pelo cliente"} (negociação #${a.negociacaoId}, ${a.onde}): ` +
      `${resumoDaFolha(daFolha.folha)} Passa a ser o valor do trabalho.`
    : `Horas confirmadas ${a.por === "clyon" ? "pela CLYON" : "pelo cliente"} (negociação #${a.negociacaoId}, ${a.onde}): ` +
      `${resumo?.textoParaAEquipa ?? ""} Passa a ser o valor do trabalho.`;
  await appendOrderHistory(a.pedidoId, { type: "created", by: null, message: frase }).catch(() => {});
  await registarSemFalhar({
    acontecimento: "horas_confirmadas",
    pedidoId: a.pedidoId,
    negociacaoId: a.negociacaoId,
    providerId: a.providerId,
    autorTipo: a.por === "clyon" ? "clyon" : "cliente",
    autorNome: a.autorNome,
    valorProfissional: daFolha ? daFolha.folha.conta.semIvaCent / 100 : (resumo?.total ?? null),
    resumo: frase,
  });
  after(() => avisarProfissional(a.providerId, a.por === "clyon" ? "horas_confirmadas_pela_clyon" : "horas_confirmadas", {
    pedidoId: a.pedidoId,
    negociacaoId: a.negociacaoId,
  }));
  return { status: 200, corpo: { ok: true, horasConfirmadas: true } };
}

/* ── Contestar (só o cliente) ───────────────────────────────────────────── */

export async function contestarAsHoras(a: {
  negociacaoId: number;
  pedidoId: number;
  providerId: number;
  motivo: unknown;
  onde: string;
  autorNome: string | null;
  linha: LinhaComHoras;
}): Promise<Resposta> {
  const lido = lerMotivoDaContestacao(a.motivo);
  if (!lido.ok) return falha(400, lido.erro);
  if (!horasMarcadas(a.linha)) return falha(409, "Ainda não há horas marcadas neste trabalho.");
  if (horasConfirmadas(a.linha)) return falha(409, "As horas já estão confirmadas.");
  const gravou = await contestarHorasDoTrabalho(
    a.negociacaoId,
    a.pedidoId,
    lido.motivo,
    await edicaoDaContestacao(a.negociacaoId, lido.motivo, a.onde),
  );
  if (!gravou) return falha(409, "As horas já não estão à espera de confirmação.");

  const frase = `O cliente não concorda com as horas (negociação #${a.negociacaoId}, ${a.onde}): «${lido.motivo}». Vai à Mesa.`;
  await appendOrderHistory(a.pedidoId, { type: "created", by: null, message: frase }).catch(() => {});
  await registarSemFalhar({
    acontecimento: "horas_contestadas",
    pedidoId: a.pedidoId,
    negociacaoId: a.negociacaoId,
    providerId: a.providerId,
    autorTipo: "cliente",
    autorNome: a.autorNome,
    resumo: frase,
  });
  after(async () => {
    await avisarProfissional(a.providerId, "horas_contestadas", { pedidoId: a.pedidoId, negociacaoId: a.negociacaoId });
    /*
     * d204: PASSA À EQUIPA, COM CÓDIGO (d197-F0, «queixa») — conta-se no diário
     * das passagens — e a equipa é avisada já (o mesmo aviso do Suporte).
     */
    await registarPassagemDoPedido(a.pedidoId, "queixa", `Horas contestadas (pedido #${a.pedidoId})`).catch(() => {});
    const { avisarAEquipaDoSuporte } = await import("@/lib/avisos-a-equipa-na-base");
    await avisarAEquipaDoSuporte({
      chave: `horas:n${a.negociacaoId}`,
      tipo: "suporte",
      pedidoId: a.pedidoId,
      telefone: null,
      desde: new Date(),
      seccao: "mesa",
      titulo: `Pedido #${a.pedidoId}: o cliente não concorda com as horas`,
      corpo: lido.motivo,
      url: "/admin?section=mesa",
    }).catch(() => {});
  });
  return { status: 200, corpo: { ok: true, horasContestadas: true } };
}

/**
 * d204: AS HORAS DE UM TRABALHO CLYON NO FIM DELE, para o cliente (link, conta
 * e app). Junta-as ao `fimClyon` pela negociação contratada; null antes de
 * marcadas. A conta é a do servidor (modelo e regime do parceiro).
 */
export async function comAsHorasDoTrabalhoClyon<F extends { negociacaoId: number }>(
  fim: F | null,
  linhas: ReadonlyArray<Record<string, unknown>>,
): Promise<(F & { horas: import("@/lib/horas-do-trabalho-clyon").HorasDoTrabalhoClyon | null }) | null> {
  if (!fim) return null;
  const { horasDoTrabalhoClyonParaOCliente } = await import("@/lib/horas-do-trabalho-clyon");
  const l = linhas.find((x) => Number(x.id) === fim.negociacaoId) as (LinhaComHoras & { id?: unknown; estado?: unknown }) | undefined;
  if (!l || !horasMarcadas(l)) return { ...fim, horas: null };
  const resumo = await resumoDaLinhaNoServidor(l).catch(() => null);
  return { ...fim, horas: horasDoTrabalhoClyonParaOCliente(l, resumo) };
}
