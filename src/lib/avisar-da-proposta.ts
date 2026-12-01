import { valorUnicoDaLinha } from "@/lib/valor-unico-ao-cliente";
import {
  getSimulatorOrderById,
  negociacoesDoPedido,
  perfilDoProfissional,
  substituirTokenDoPedido,
  substituirTokenDaNegociacao,
  existeContaComEmail,
} from "./db";
import { gerarTokenDeAcesso } from "./pedido-acesso";
import { avisarClienteDaProposta, avisarProfissionalDaProposta } from "./email-proposta";
import { avisarClientePorPush, avisarProfissionalDaContrapropostaPorPush } from "./avisar-por-push";
import { lerBase } from "./base-do-preco";
import { quantoOProfissionalRecebe, taxasDaNegociacao } from "./taxas-plataforma";
import { precoDoCliente, precoParaOCliente } from "./preco-do-cliente";
import { modeloDaNegociacao } from "./iva-incluido";
import { eDoNovoModelo } from "./novo-modelo";
import { agoraDoModelo } from "./relogio-do-modelo";
import { perfilFiscalDoParceiro } from "./perfil-fiscal";
import { totalAoClienteDaNegociacao } from "./total-ao-cliente";

/**
 * Avisar o outro lado de que há uma proposta à espera.
 *
 * Chamado das três rotas que gravam propostas — o link do email, o painel do
 * profissional e a conta do cliente. Vive aqui e não em cada uma delas porque
 * já são três, e uma regra de aviso escrita três vezes acaba com três
 * comportamentos.
 *
 * NUNCA lança. A proposta já está gravada quando isto corre: um email que
 * falhe não pode transformar-se num erro para quem acabou de propor.
 */

type Lado = "cliente" | "profissional";

export async function avisarDaProposta(dados: {
  pedidoId: number;
  negociacaoId: number;
  /** Quem fez a proposta. Avisa-se o outro. */
  quemPropos: Lado;
  /** O valor DO PROFISSIONAL, como ficou gravado — nunca o preço do cliente. */
  valor: number;
  baseUrl?: string;
}): Promise<void> {
  try {
    const pedido = await getSimulatorOrderById(dados.pedidoId);
    if (!pedido) return;

    // Pelo trabalho todo ou por carga: vai agarrada ao valor em todos os avisos.
    const base = lerBase(pedido.baseDoPreco);

    const negociacoes = await negociacoesDoPedido(dados.pedidoId);
    const negociacao = negociacoes.find((n) => n.id === dados.negociacaoId);
    if (!negociacao) return;
    const taxas = taxasDaNegociacao(negociacao);

    /*
     * O VALOR ÚNICO (d39, 15-11-2026): o cliente recebeu um valor só, sem nomes,
     * e é a CLYON quem escolhe. As propostas que chegam depois não lhe são
     * anunciadas — nem por email, nem pelo WhatsApp, nem no telemóvel.
     */
    if (dados.quemPropos === "profissional" && valorUnicoDaLinha((pedido as { valorUnicoCliente?: unknown }).valorUnicoCliente) != null) {
      return;
    }

    if (dados.quemPropos === "profissional") {
      /*
       * AO CLIENTE DIZ-SE O PREÇO DELE, já com a taxa — 29-09-2026.
       *
       * O email e o aviso no telemóvel diziam o valor do profissional, e a
       * taxa aparecia depois, no ecrã. Agora o número que lhe chega é o que
       * ele paga, sem IVA. O WhatsApp faz a mesma conta lá dentro, porque
       * guarda o valor do profissional para as chaves dos avisos.
       */
      // E no modelo dela — com IVA incluído desde o corte de 01-10-2026.
      const modelo = modeloDaNegociacao(negociacao.createdAt);
      /*
       * NO MODELO DE 15-11 (d17), O TOTAL DO REGIME DO PARCEIRO — o mesmo número
       * do cartão da proposta, do bloco «Pagar a …» e da app (`total-ao-cliente.ts`).
       * Uma negociação aberta ainda não tem nada pago: basta a data e a marca de
       * Trabalho CLYON.
       */
      const doNovoModelo = eDoNovoModelo(
        {
          ofertaClyon: negociacao.ofertaClyon,
          // d33: a criação do pedido decide o modelo de um Trabalho CLYON.
          pedidoCriadoEm: (pedido as { createdAt?: Date | string | null }).createdAt ?? null,
        },
        agoraDoModelo(),
      )
        ? // d163: uma proposta ainda por contratar — a fatura que vale hoje.
          totalAoClienteDaNegociacao(negociacao, dados.valor, agoraDoModelo())
        : null;
      const preco = doNovoModelo ? doNovoModelo.total : precoParaOCliente(dados.valor, taxas, modelo);
      // E de que é feito — o sem IVA e o imposto, para o email (03-10-2026).
      const conta = doNovoModelo ? { semIva: doNovoModelo.semIva, iva: doNovoModelo.iva } : precoDoCliente(dados.valor, taxas, modelo);
      const email = pedido.contactEmail;
      /*
       * SEM EMAIL, A PROPOSTA SEGUE PARA O WHATSAPP — com botões.
       *
       * Até aqui um cliente de telefone não recebia NADA quando um
       * profissional propunha: a proposta ficava no painel à espera de que o
       * Wanderson a escrevesse à mão no WhatsApp pessoal. Com a Cloud API
       * configurada, o site fala com o cliente directamente — fechar,
       * recusar ou contrapropor sem ninguém no meio. Sem configuração, o
       * envio devolve false em silêncio e tudo fica como estava.
       */
      if (!email) {
        if (pedido.contactPhone) {
          const { propostaParaOWhatsApp } = await import("@/lib/whatsapp-negociacao");
          await propostaParaOWhatsApp({
            telefone: pedido.contactPhone,
            pedidoId: dados.pedidoId,
            negociacaoId: dados.negociacaoId,
            profissionalNome: negociacao.profissionalNome,
            valor: dados.valor,
            servico: pedido.serviceType ?? null,
            base,
          });
        }
        return;
      }

      /*
       * Quem tem conta vai para /conta e o link que guardou continua válido.
       *
       * Quem não tem precisa de um token, e cada token novo mata o anterior —
       * por isso só se emite quando não há alternativa. Com duas propostas
       * seguidas, rodar sempre matava o link do primeiro aviso antes de a
       * pessoa lhe chegar.
       */
      let token: string;
      if (await existeContaComEmail(email)) {
        // Sem token: o email aponta para a conta. O linkDoPedido exige um, e
        // este valor nunca chega a ser usado nesse caso — mas o tipo pede-o.
        token = "";
      } else {
        const novo = gerarTokenDeAcesso();
        await substituirTokenDoPedido(dados.pedidoId, novo.hash, novo.expiraEm);
        token = novo.token;
      }

      await avisarClienteDaProposta({
        para: email,
        nomeDoCliente: pedido.contactName ?? null,
        pedidoId: dados.pedidoId,
        profissionalNome: negociacao.profissionalNome,
        preco,
        ivaIncluido: doNovoModelo != null || modelo === "iva_incluido",
        // Quem passa a fatura do trabalho, no modelo novo (d17).
        fatura: doNovoModelo ? perfilFiscalDoParceiro(negociacao).fatura : null,
        // E de que é feito — o sem IVA e o imposto (03-10-2026).
        semIvaEIva: { semIva: conta.semIva, iva: conta.iva },
        base,
        // d91: até quando vale, com a validade dos orçamentos ligada (d62).
        validaAte: await validadeDaPropostaNoEmail(new Date()),
        token,
        baseUrl: dados.baseUrl,
        // d106 (v3 da d107, secção 0): a linha da app, só com o interruptor das Configs ligado e uma vez por pessoa.
        linhaDaApp: await linhaDaAppParaEsteAvisoSemFalhar(email),
      });

      /*
       * E NO TELEMÓVEL, se ele tiver os avisos ligados.
       *
       * Depois do email e não em vez dele: o email é o registo e chega a toda
       * a gente; o push é a velocidade e só chega a quem o pediu. Uma proposta
       * que fica duas horas por ver já não é a primeira — e a primeira ganha
       * quase sempre.
       */
      await avisarClientePorPush({
        email,
        profissionalNome: negociacao.profissionalNome,
        valor: preco,
        base,
        pedidoId: dados.pedidoId,
        token: token || null,
      });
      return;
    }

    // ── O cliente propôs: avisar o profissional ──────────────────────────
    const perfil = await perfilDoProfissional(negociacao.providerId);
    const email = typeof perfil?.email === "string" ? perfil.email : null;
    if (!email) return;

    // O token da negociação também só existe em hash. Aqui rodar é barato: o
    // link anterior dele já tinha servido para responder a esta mesma
    // negociação, e o painel continua a abri-la sem token nenhum.
    const novo = gerarTokenDeAcesso();
    await substituirTokenDaNegociacao(dados.negociacaoId, novo.hash, novo.expiraEm);

    await avisarProfissionalDaProposta({
      para: email,
      nomeDoProfissional: String(perfil?.name ?? ""),
      pedidoId: dados.pedidoId,
      valor: dados.valor,
      base,
      taxas,
      token: novo.token,
      baseUrl: dados.baseUrl,
      // d65: no modelo de 15-11 o valor fica com ele, e a taxa passa-a à CLYON — a mesma regra do lado do cliente.
      noNovoModelo: eDoNovoModelo(
        {
          ofertaClyon: negociacao.ofertaClyon,
          pedidoCriadoEm: (pedido as { createdAt?: Date | string | null }).createdAt ?? null,
        },
        agoraDoModelo(),
      ),
    });

    /*
     * E NO TELEMÓVEL — 28-10-2026 (d5). Só ia por email, e a app promete
     * «Avisamos quando ele responder». As mesmas contas do email: o valor e o
     * que ele recebe, com as taxas DESTA negociação. Nunca lança.
     */
    // d182: no modelo de 15-11, também o que o cliente lhe paga por esse valor (o valor final).
    const valorFinal = await (await import("./valor-final-do-parceiro-no-servidor")).valorFinalDoParceiroNoServidor(
      dados.negociacaoId,
      dados.valor,
      taxas,
    );
    await avisarProfissionalDaContrapropostaPorPush({
      email,
      pedidoId: dados.pedidoId,
      negociacaoId: dados.negociacaoId,
      valor: dados.valor,
      // Numa proposta não há reserva: o que fica para si é o mesmo líquido de sempre.
      recebe: quantoOProfissionalRecebe(dados.valor, taxas),
      base,
      token: novo.token,
      clientePaga: valorFinal?.clientePaga ?? null,
    });
  } catch (err) {
    console.error("[avisar-da-proposta] falhou:", err);
  }
}

/**
 * A VALIDADE NO EMAIL «TEM UMA PROPOSTA» — d91 (23-11-2026, 3.11). Com o
 * interruptor «Validade dos orçamentos» ligado, o dia da linha de sempre
 * (`diaDaValidade`: o de hoje + 3, Lisboa); desligado, ou na dúvida, null.
 */
async function linhaDaAppParaEsteAvisoSemFalhar(email: string): Promise<{ link: string } | null> {
  try {
    const { linhaDaAppParaEsteAviso } = await import("./linha-da-app-nas-propostas-na-base");
    return await linhaDaAppParaEsteAviso(email);
  } catch {
    return null;
  }
}

async function validadeDaPropostaNoEmail(agora: Date): Promise<string | null> {
  try {
    const { interruptorDaValidade } = await import("./validade-do-orcamento-na-base");
    if (!(await interruptorDaValidade()).ligado) return null;
    const { diaDaSemanaEDia, diaDaValidade } = await import("./validade-do-orcamento");
    return diaDaSemanaEDia(diaDaValidade(agora));
  } catch {
    return null;
  }
}
