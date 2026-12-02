import { NextRequest, NextResponse } from "next/server";
import { fecharSePagoDosDoisLados } from "@/lib/fecho-automatico";
import { requireAdmin, requireAdminGeral } from "@/lib/admin-auth-helper";
import { appendOrderHistory, getPool, registarSemFalhar } from "@/lib/db";
import { dividasDosProfissionais, desfazerParte, marcarPartes } from "@/lib/cobrancas-na-base";
import { eParteDaDivida, estadoDaCobranca, type ParteDaDivida } from "@/lib/cobrancas-ao-profissional";
import { eMetodoDoProfissional } from "@/lib/pagamento-da-divida";
import { diaEmLisboa, inicioDoDiaEmLisboa } from "@/lib/hora-de-lisboa";
import { agoraDoModelo } from "@/lib/relogio-do-modelo";
import { estadoDoValorEmAtraso } from "@/lib/estado-do-valor-em-atraso";
import { pagamentosDaNegociacao } from "@/lib/pagamentos-na-base";
import {
  comprovativoObrigatorioPara,
  conferirRegistoAMao,
  notaSemComprovativo,
  precisaDeComprovativo,
} from "@/lib/origem-do-pagamento";
import { contasDeDestino } from "@/lib/contas-de-destino-na-base";
import { ficheiroDoComprovativo, juntarComprovativo } from "@/lib/comprovativo-no-servidor";
import { anotarSemComprovativo, registosDasNegociacoes } from "@/lib/rasto-do-pagamento-na-base";
import { eValorAPassarAClyon } from "@/lib/carteira";
import { lerADividaDoTrabalho } from "@/lib/cobrar-divida-do-profissional";
import { mensagemParaPagarNaCarteira, referenciaVivaDaDivida } from "@/lib/referencia-da-divida-no-backoffice";
import { PORQUE_NAO_ASSUME, fraseDoIvaAssumido, podeAssumirOIvaDaTaxa } from "@/lib/iva-da-taxa-assumido";
import { assumirOIvaDaTaxa } from "@/lib/iva-da-taxa-assumido-na-base";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * PAGAMENTOS › «A RECEBER DOS PROFISSIONAIS» — 11-11-2026 (dono).
 *
 * *«Não vejo onde marco se está pendente ou se ele já pagou, ou se pagou só o
 * IVA e não a taxa, ou só a taxa e não o IVA.»*
 *
 * GET: por profissional, o que deve à CLYON de trabalhos pagos em mão, cada
 * trabalho com as duas partes (IVA e taxa da plataforma) e o estado de cada
 * uma. A conta é a da carteira dele (`dividasDosProfissionais` → `dividasDe`),
 * a mesma das Carteiras e do bloqueio dos 7 dias.
 *
 * POST: marcar o IVA, a taxa ou os dois como pagos (método, dia, nota), ou
 * desfazer uma marca (com motivo). Só o administrador, como todas as escritas
 * de dinheiro (`ESCRITAS_SO_DO_ADMINISTRADOR`).
 */

export async function GET(req: NextRequest) {
  const { err } = await requireAdmin(req);
  if (err) return err;
  try {
    // A data do modelo de 15-11 (simulada fora da produção) — d10.
    const agora = agoraDoModelo();
    const porProfissional = await dividasDosProfissionais(undefined, agora);
    /*
     * O VALOR EM ATRASO DO MODELO DE 15-11 (d10): em cada trabalho do modelo novo, a
     * referência viva do euPago e o estado — no prazo, ou stand-by a partir do 5.º dia.
     */
    const doNovoModelo = new Map<number, { referencia: { entidade: string | null; referencia: string | null } | null }>();
    for (const ds of porProfissional.values()) {
      for (const d of ds) {
        // d89: e os Trabalhos CLYON pagos ao profissional — a referência viva da dívida à parte.
        if (!eValorAPassarAClyon(d)) continue;
        const viva = d.paga ? null : referenciaVivaDaDivida(d, await pagamentosDaNegociacao(d.negociacaoId), agora);
        doNovoModelo.set(d.negociacaoId, { referencia: viva ? { entidade: viva.entidade ?? null, referencia: viva.referencia ?? null } : null });
      }
    }
    const ids = [...porProfissional.keys()];
    const nomes = new Map<number, { nome: string; contaDeTeste: boolean }>();
    const pool = await getPool();
    if (pool && ids.length > 0) {
      const [linhas] = (await pool.query(
        `SELECT id, name, COALESCE(contaDeTeste, 0) AS contaDeTeste FROM providers WHERE id IN (?)`,
        [ids],
      )) as [Array<{ id: number; name: string | null; contaDeTeste: number }>, unknown];
      for (const l of linhas) {
        nomes.set(Number(l.id), { nome: String(l.name ?? "Profissional"), contaDeTeste: Number(l.contaDeTeste) === 1 });
      }
    }

    // De onde veio cada parte paga, e o comprovativo (d66).
    const registos = await registosDasNegociacoes(
      [...porProfissional.values()].flat().map((d) => d.negociacaoId),
    ).catch((e) => {
      console.error("[a-receber-dos-profissionais] registos:", e);
      return new Map<number, never[]>();
    });

    const profissionais = ids
      .map((pid) => {
        const ds = porProfissional.get(pid) ?? [];
        const trabalhos = ds
          .map((d) => ({
            negociacaoId: d.negociacaoId,
            pedidoId: d.pedidoId,
            cliente: d.cliente,
            servico: d.servico,
            nasceuEm: d.nasceuEm ? d.nasceuEm.toISOString() : null,
            estado: estadoDaCobranca(d.partes),
            porPagar: d.paga ? 0 : d.porPagar,
            total: d.totalDaDivida,
            partes: d.partes,
            // d38 v2: «acerto da folha final do pedido #N» (nulo na dívida de sempre).
            rotulo: d.rotulo ?? null,
            /*
             * d188: o IVA da taxa — o que a CLYON assumiu (o parceiro passa só a taxa),
             * e se o administrador ainda o pode assumir: modelo de 15-11, sem a
             * marca, com a parte do IVA por pagar.
             */
            ivaDaTaxa: {
              assumido: d.ivaAssumidoPelaClyon ?? null,
              podeAssumir:
                d.acertoDaFolhaFinal !== true &&
                podeAssumirOIvaDaTaxa({
                  novoModelo: d.novoModelo === true,
                  trabalhoClyonEmMao: d.trabalhoClyonEmMao === true,
                  assumidoEm: d.ivaAssumidoPelaClyon ? 1 : null,
                  ivaDaTaxa: d.ivaDaDivida ?? d.iva,
                  parteDoIva: (() => {
                    const x = d.partes?.find((y) => y.parte === "iva");
                    return x ? { paga: x.paga } : null;
                  })(),
                }),
            },
            // d89: um Trabalho CLYON pago ao profissional — o botão «Gerar referência» (só o administrador).
            trabalhoClyonEmMao: d.trabalhoClyonEmMao === true,
            // d66: os registos do dinheiro deste trabalho, com a origem e o comprovativo.
            registos: registos.get(d.negociacaoId) ?? [],
            // d10: o valor em atraso do modelo de 15-11 (nulo nos trabalhos de antes); d89: e os Trabalhos CLYON pagos ao profissional.
            valorEmAtraso: eValorAPassarAClyon(d)
              ? {
                  ...estadoDoValorEmAtraso(
                    { paga: d.paga, porPagar: d.paga ? 0 : d.porPagar, nasceuEm: d.nasceuEm, prazoDesde: d.prazoDesde ?? null },
                    agora,
                  ),
                  referencia: doNovoModelo.get(d.negociacaoId)?.referencia ?? null,
                }
              : null,
          }))
          // Do maior n.º do pedido para o menor (dono, 29-10-2026).
          .sort((a, b) => (b.pedidoId ?? 0) - (a.pedidoId ?? 0) || b.negociacaoId - a.negociacaoId);
        const devido = Math.round(trabalhos.reduce((s, t) => s + t.porPagar, 0) * 100) / 100;
        return {
          providerId: pid,
          nome: nomes.get(pid)?.nome ?? `Profissional #${pid}`,
          contaDeTeste: nomes.get(pid)?.contaDeTeste ?? false,
          devido,
          trabalhos,
        };
      })
      .sort((a, b) => b.devido - a.devido || a.nome.localeCompare(b.nome, "pt"));

    const todos = profissionais.flatMap((p) => p.trabalhos);
    return NextResponse.json({
      profissionais,
      totais: {
        devido: Math.round(profissionais.reduce((s, p) => s + p.devido, 0) * 100) / 100,
        pendentes: todos.filter((t) => t.estado === "pendente").length,
        parciais: todos.filter((t) => t.estado === "parcial").length,
        pagos: todos.filter((t) => t.estado === "pago").length,
      },
    });
  } catch (e) {
    console.error("[admin/pagamentos/a-receber-dos-profissionais]", e);
    return NextResponse.json({ error: "Não foi possível ler o que os profissionais devem." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const { err, colab } = await requireAdminGeral(req);
  if (err) return err;

  let corpo: {
    accao?: unknown;
    negociacaoId?: unknown;
    partes?: unknown;
    parte?: unknown;
    metodo?: unknown;
    dia?: unknown;
    nota?: unknown;
    motivo?: unknown;
    contaDeDestino?: unknown;
  };
  /*
   * D66 (18-11-2026): a conta onde entrou (numa transferência) e, se houver, o
   * comprovativo (`file`, foto ou PDF) — então o pedido vem num formulário,
   * com as partes em `partes` repetido.
   */
  let comprovativo: Awaited<ReturnType<typeof ficheiroDoComprovativo>> = null;
  try {
    if ((req.headers.get("content-type") ?? "").includes("multipart/form-data")) {
      const fd = await req.formData();
      corpo = {
        accao: fd.get("accao") ?? undefined,
        negociacaoId: fd.get("negociacaoId"),
        partes: fd.getAll("partes").map(String),
        metodo: fd.get("metodo"),
        dia: fd.get("dia") ?? undefined,
        nota: fd.get("nota") ?? undefined,
        contaDeDestino: fd.get("contaDeDestino") ?? undefined,
      };
      comprovativo = await ficheiroDoComprovativo(fd);
    } else {
      corpo = (await req.json()) as typeof corpo;
    }
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }
  if (comprovativo && !comprovativo.ok) {
    return NextResponse.json({ error: comprovativo.erro }, { status: comprovativo.status });
  }
  const negociacaoId = Number(corpo.negociacaoId);
  if (!Number.isInteger(negociacaoId) || negociacaoId <= 0) {
    return NextResponse.json({ error: "Trabalho não indicado." }, { status: 400 });
  }
  const quem = String(colab?.nome ?? "a CLYON");

  try {
    /*
     * GERAR A REFERÊNCIA DA DÍVIDA — d89 (CEO e dono, 23-11-2026). Para o caso em
     * que o profissional precisa dela já: a mesma porta da carteira dele
     * (`gerarReferenciaDaDivida`) — só o que falta, só com o trabalho feito, e uma
     * Multibanco viva é reaproveitada (nunca duas para a mesma dívida). Devolve o
     * texto pronto a copiar ou a mandar pelo WhatsApp; não manda nada.
     */
    /*
     * d195 (CEO e dono, 02-12-2026): JÁ NÃO SE GERA REFERÊNCIA POR TRABALHO. O
     * parceiro paga tudo na carteira, em «Pagar» (uma referência pelo total). O
     * botão dá à equipa a mensagem que o manda lá — com o valor que falta, sem
     * entidade nem referência. Não manda nada sozinho.
     */
    if (corpo.accao === "gerar_referencia") {
      const lida = await lerADividaDoTrabalho(negociacaoId);
      if (!lida.ok) return NextResponse.json({ error: lida.porque }, { status: 400 });
      if (lida.aCobrar.jaPaga || !(lida.divida.total > 0)) {
        return NextResponse.json({ error: "Esta dívida já está paga." }, { status: 409 });
      }
      const pool = await getPool();
      const [neg] = pool
        ? ((await pool.execute(
            `SELECT n.pedidoId, pr.name AS nome, pr.phone AS telefone
               FROM negociacoes n JOIN providers pr ON pr.id = n.providerId
              WHERE n.id = ? LIMIT 1`,
            [negociacaoId],
          )) as [Array<{ pedidoId: number | null; nome: string | null; telefone: string | null }>, unknown])
        : [[]];
      const l = neg[0];
      const mensagem = mensagemParaPagarNaCarteira({
        pedidoId: l?.pedidoId != null ? Number(l.pedidoId) : null,
        total: lida.divida.total,
        divida: lida.divida,
        nome: l?.nome ?? null,
      });
      return NextResponse.json({
        ok: true,
        reaproveitada: false,
        referencia: null,
        mensagem,
        telefone: (l?.telefone ?? "").trim() || null,
      });
    }

    /*
     * A CLYON ASSUME O IVA DA TAXA — d188 (CEO e dono, 01-12-2026). Só o
     * administrador (o POST todo é `requireAdminGeral`), com motivo. O parceiro
     * passa a dever só a taxa, em todos os sítios (`taxaAPassarAClyon`); as
     * Finanças contam o IVA como custo da CLYON. Fica no histórico do pedido e no
     * registo permanente, com o antes e o depois. Não envia nada a ninguém.
     */
    if (corpo.accao === "assumir_iva_da_taxa") {
      const motivo = typeof corpo.motivo === "string" ? corpo.motivo.trim() : "";
      const r = await assumirOIvaDaTaxa({ negociacaoId, motivo, quem });
      if (!r.ok) {
        if (r.porque === "nao_existe") return NextResponse.json({ error: "Trabalho não encontrado." }, { status: 404 });
        if (r.porque === "mudou") return NextResponse.json({ error: "O trabalho mudou entretanto — volte a abrir." }, { status: 409 });
        return NextResponse.json({ error: PORQUE_NAO_ASSUME[r.porque] }, { status: r.porque === "sem_motivo" ? 400 : 409 });
      }
      const frase = fraseDoIvaAssumido({ quem, motivo, antes: r.antes, depois: r.depois });
      const autor = colab ? { id: colab.id, nome: colab.nome, role: colab.papel } : null;
      if (r.pedidoId != null) {
        await appendOrderHistory(r.pedidoId, { type: "note", by: autor, message: frase }).catch((e) =>
          console.error("[a-receber-dos-profissionais] histórico do IVA assumido:", e instanceof Error ? e.message : e),
        );
      }
      await registarSemFalhar({
        acontecimento: "pagamento_corrigido",
        pedidoId: r.pedidoId,
        negociacaoId,
        providerId: r.providerId,
        autorTipo: "clyon",
        autorNome: quem,
        resumo: frase,
        valor: r.depois.total,
        detalhe: { tipo: "iva_da_taxa_assumido", motivo, antes: r.antes, depois: r.depois, ivaAssumido: r.antes.iva },
      });
      return NextResponse.json({ ok: true, feito: frase, antes: r.antes, depois: r.depois });
    }

    if (corpo.accao === "desfazer") {
      if (!eParteDaDivida(corpo.parte)) {
        return NextResponse.json({ error: "Diga que parte desfazer: o IVA ou a taxa." }, { status: 400 });
      }
      const motivo = typeof corpo.motivo === "string" ? corpo.motivo.trim() : "";
      if (motivo.length < 3) {
        return NextResponse.json({ error: "Escreva o motivo para desfazer." }, { status: 400 });
      }
      const r = await desfazerParte({ negociacaoId, parte: corpo.parte, motivo, quem });
      return r.ok ? NextResponse.json(r) : NextResponse.json({ error: r.porque }, { status: r.status });
    }

    const partes = Array.isArray(corpo.partes) ? corpo.partes.filter(eParteDaDivida) : [];
    if (partes.length === 0) {
      return NextResponse.json({ error: "Diga que parte marcar: o IVA, a taxa ou as duas." }, { status: 400 });
    }
    if (!eMetodoDoProfissional(corpo.metodo)) {
      return NextResponse.json({ error: "Diga como pagou: transferência, MB WAY ou numerário." }, { status: 400 });
    }

    /*
     * O DIA EM QUE ELE PAGOU, EM LISBOA. Hoje (ou nada) = agora; um dia
     * anterior = o meio-dia desse dia em Lisboa. Nunca no futuro.
     */
    const agora = new Date();
    const hoje = diaEmLisboa(agora);
    const dia = typeof corpo.dia === "string" && /^\d{4}-\d{2}-\d{2}$/.test(corpo.dia) ? corpo.dia : hoje;
    if (dia > hoje) return NextResponse.json({ error: "O dia do pagamento não pode ser no futuro." }, { status: 400 });
    const quando = dia === hoje ? agora : new Date(inicioDoDiaEmLisboa(dia).getTime() + 12 * 3_600_000);

    /*
     * A conta onde entrou (obrigatória numa transferência) — d66 — e, desde a d1
     * (CEO e dono, 19-11-2026), o comprovativo por transferência ou numerário,
     * como no «Já recebemos»: nenhuma passagem nova fica marcada sem a prova.
     * D187 (01-12-2026): o ficheiro passa a opcional para o administrador — sem
     * ele, marca e fica no rasto «sem comprovativo — registado por X em …».
     */
    const conferido = conferirRegistoAMao({
      metodo: corpo.metodo,
      contaId: corpo.contaDeDestino,
      contas: await contasDeDestino(),
      temComprovativo: Boolean(comprovativo?.ok),
      comprovativoObrigatorio: comprovativoObrigatorioPara(colab?.papel),
    });
    if (!conferido.ok) return NextResponse.json({ error: conferido.erro }, { status: 400 });

    const nota = typeof corpo.nota === "string" ? corpo.nota.trim().slice(0, 255) : "";
    const r = await marcarPartes({
      negociacaoId,
      partes: [...new Set(partes)] as ParteDaDivida[],
      metodo: corpo.metodo,
      quando,
      nota: nota || null,
      quem,
      agora,
      contaDeDestino: conferido.contaDeDestino,
    });
    if (!r.ok) return NextResponse.json({ error: r.porque }, { status: r.status });
    // d76 (20-11-2026): se este era o segundo dos dois pagamentos, o pedido fica realizado. Nunca lança.
    await fecharSePagoDosDoisLados({ negociacaoId });

    // O comprovativo, nas marcas e na linha que fechou a dívida. Falhar aqui não desfaz a marca: junta-se depois.
    let comprovativoGuardado = false;
    if (comprovativo?.ok) {
      try {
        const [neg] = (await (await getPool())!.execute(`SELECT pedidoId FROM negociacoes WHERE id = ? LIMIT 1`, [
          negociacaoId,
        ])) as [Array<{ pedidoId: number | null }>, unknown];
        const pedidoId = neg[0]?.pedidoId != null ? Number(neg[0].pedidoId) : null;
        const base = { ficheiro: comprovativo.ficheiro, conferido: comprovativo.conferido, negociacaoId, pedidoId, por: quem };
        if (r.marcas?.length) await juntarComprovativo({ ...base, alvo: "cobranca", alvoIds: r.marcas });
        if (r.pagamentoId) await juntarComprovativo({ ...base, alvo: "pagamento", alvoIds: [r.pagamentoId] });
        comprovativoGuardado = true;
      } catch (e) {
        console.error("[a-receber-dos-profissionais] comprovativo:", e instanceof Error ? e.message : e);
      }
    } else if (precisaDeComprovativo(corpo.metodo)) {
      // d187: o administrador marcou sem ficheiro — fica no rasto quem e quando. Falhar aqui não desfaz a marca.
      const nota = notaSemComprovativo(quem, agora);
      try {
        if (r.marcas?.length) await anotarSemComprovativo("cobrancasAoProfissional", r.marcas, nota);
        if (r.pagamentoId) await anotarSemComprovativo("pagamentos", [r.pagamentoId], nota);
      } catch (e) {
        console.error("[a-receber-dos-profissionais] nota sem comprovativo:", e instanceof Error ? e.message : e);
      }
    }
    return NextResponse.json({
      ...r,
      ...(comprovativo?.ok && !comprovativoGuardado
        ? { aviso: "Marcado, mas o comprovativo não ficou guardado — junte-o outra vez no registo." }
        : {}),
    });
  } catch (e) {
    console.error("[admin/pagamentos/a-receber-dos-profissionais] POST", e);
    return NextResponse.json({ error: "Não foi possível gravar." }, { status: 500 });
  }
}
