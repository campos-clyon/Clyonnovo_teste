import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth-helper";
import {
  actualizarCandidatura,
  listarCandidaturas,
  candidaturaPorId,
  excluirCandidatura,
  marcarCandidatura,
} from "@/lib/candidaturas";
import { normalizarCategorias } from "@/lib/service-categories";
import { mudancaDasViaturas, textoDasViaturas, viaturasDeclaradas } from "@/lib/viaturas";
import {
  criarProfissional,
  profissionalPorEmail,
  slugLivreParaProfissional,
  guardarTokenDePalavraPasse,
  consumirConvitesDoEmail,
  guardarFotosDaViatura,
  apagarFotosDoBlob,
} from "@/lib/db";
import { gerarTokenDeAcesso } from "@/lib/pedido-acesso";
import { enviarEmailDeAprovacao } from "@/lib/email-aprovacao-profissional";
import { DIAS_DO_LINK_DE_SENHA } from "@/lib/convite-profissional";
import { geocodificarLocalidade } from "@/lib/geocodificar";
import { RAIO_POR_OMISSAO_KM, categoriasDoCorpo } from "@/lib/inscricao-profissional";
import { urlDeAccaoDoPedido } from "@/lib/url-do-site";
import { comChave } from "@/lib/acesso-mvp";
import { candidaturasForaDaZona } from "@/lib/parceiro-fora-da-zona-na-base";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * As candidaturas que chegam pelo site, e o que se faz com elas.
 *
 * APROVAR CRIA A CONTA. Não manda um segundo formulário.
 *
 * Até 11-09-2026 esta rota criava um CONVITE: o candidato — que já tinha
 * escrito o nome, o email, o telemóvel, a cidade, a viatura e os serviços —
 * recebia um link para preencher um formulário de dez campos onde metade era
 * a repetição do que acabara de escrever. O dono viu o painel e perguntou o
 * óbvio: «porque é que pede para enviar convite, se ele já preencheu tudo?
 * Esses pedidos deviam ir direto para a aprovação, onde após o admin verificar
 * os dados envia o link para definir palavra-passe».
 *
 * Tinha razão sobre a repetição. O que a candidatura não traz — NIF, morada
 * fiscal, IBAN, raio, regime de IVA — deixou de ser pedido à porta e passou a
 * ser pedido lá dentro, pelo cartão do perfil por completar, com o triângulo
 * em cada campo que falta. É a mesma informação, recolhida a quem já disse que
 * sim em vez de a quem ainda está a decidir.
 *
 * O QUE APROVAR FAZ, E O QUE NÃO FAZ. Cria o profissional em `pendente` e
 * manda-lhe o link para definir a palavra-passe. `pendente` abre o painel e
 * não abre a fila: quem decide que ele começa a receber pedidos continua a ser
 * uma pessoa, no ecrã dos profissionais, com a ficha dele à frente. São duas
 * decisões diferentes e é de propósito que estão separadas — a primeira é
 * «este existe e é quem diz ser», a segunda é «este pode ir a casa de um
 * cliente».
 *
 * O convite antigo não desapareceu: continua a servir quem a CLYON convida sem
 * candidatura, no formulário logo abaixo no mesmo ecrã.
 */

export async function GET(req: NextRequest) {
  const { err } = await requireAdmin(req);
  if (err) return err;
  try {
    const candidaturas = await listarCandidaturas();
    // d15 (27-11-2026): a marca âmbar de quem tem a base acima do limite das Configs.
    const fora = await candidaturasForaDaZona(candidaturas);
    return NextResponse.json({
      candidaturas: candidaturas.map((c) => ({ ...c, foraDaZona: fora.get(c.id) ?? null })),
    });
  } catch (e) {
    console.error("[admin/candidaturas GET]", e);
    return NextResponse.json({ candidaturas: [] });
  }
}

/**
 * CORRIGIR ANTES DE APROVAR.
 *
 * "Eu tenho que ter o poder de editar antes de aprovar." — 19-09-2026.
 *
 * Aprovar cria a conta com o que está escrito aqui: o nome vai para o perfil
 * público, o email é por onde ele entra e recebe o link da palavra-passe, o
 * telefone é por onde o cliente lhe liga. O que chega de um formulário aberto
 * chega como as pessoas escrevem — nomes em minúsculas, telefones com espaços
 * a mais, e «remodeklação».
 *
 * PATCH e não POST: o POST desta rota APROVA — cria uma conta e manda um email
 * a uma pessoa. Uma correcção de texto e uma aprovação a partilharem verbo era
 * um engano à espera de acontecer.
 */
export async function PATCH(req: NextRequest) {
  const { err } = await requireAdmin(req);
  if (err) return err;

  let corpo: Record<string, unknown>;
  try {
    corpo = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }

  const id = Number(corpo.id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Candidatura inválida." }, { status: 400 });
  }

  const texto = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const nome = texto(corpo.nome, 120);
  const email = texto(corpo.email, 200).toLowerCase();

  if (!nome) return NextResponse.json({ error: "O nome não pode ficar vazio." }, { status: 400 });
  /*
   * O email verifica-se a sério, e não só por ser não-vazio: é para ele que
   * sai o link da palavra-passe, e um endereço impossível aprovado é uma conta
   * que ninguém abre e um candidato que nunca mais aparece.
   */
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return NextResponse.json({ error: "Esse email não parece um email." }, { status: 400 });
  }

  // Só ids de serviços que existem: a lista do ecrã é a mesma, mas o corpo do
  // pedido é de quem o mandar.
  // Os grupos desde 29-10-2026 (`categoriasDoCorpo` aceita também serviços antigos).
  const servicos = Array.isArray(corpo.servicos) ? categoriasDoCorpo(corpo.servicos.map(String)) : [];

  /*
   * AS VIATURAS DA LISTA ÚNICA (d36): a mesma regra do perfil e da ficha do
   * parceiro. Sem `viaturas` nem `tipoVeiculo` no corpo, ficam como estavam.
   */
  const atual = await candidaturaPorId(id);
  const v = mudancaDasViaturas(corpo, atual);
  if (v.erro) return NextResponse.json({ error: v.erro.mensagem, erros: [v.erro] }, { status: 400 });

  try {
    const mudou = await actualizarCandidatura(id, {
      nome,
      email,
      telefone: texto(corpo.telefone, 30) || null,
      cidade: texto(corpo.cidade, 120) || null,
      tipoVeiculo: v.tipoVeiculo !== undefined ? v.tipoVeiculo : (atual?.tipoVeiculo ?? null),
      viaturas: v.viaturas,
      servicos,
      mensagem: texto(corpo.mensagem, 1000) || null,
    });
    if (!mudou) {
      /*
       * Ou já não existe, ou já foi tratada. Depois de aprovada existe uma
       * conta, e é ela que manda: editar aqui mudava um registo histórico e
       * deixava dois sítios a discordar sobre a mesma pessoa.
       */
      return NextResponse.json(
        { error: "Essa candidatura já foi tratada — corrija na ficha do profissional." },
        { status: 409 },
      );
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[admin/candidaturas PATCH]", e);
    return NextResponse.json({ error: "Não foi possível guardar." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const { err, colab } = await requireAdmin(req);
  if (err) return err;

  let corpo: { id?: unknown; accao?: unknown; nota?: unknown };
  try {
    corpo = await req.json();
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }

  const id = Number(corpo.id);
  const accao = typeof corpo.accao === "string" ? corpo.accao : "";
  const nota = typeof corpo.nota === "string" ? corpo.nota.slice(0, 500) : null;
  const quem = colab?.nome ?? "a equipa";

  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Candidatura inválida." }, { status: 400 });
  }

  const candidatura = await candidaturaPorId(id);
  if (!candidatura) {
    return NextResponse.json({ error: "Essa candidatura já não existe." }, { status: 404 });
  }

  /*
   * EXCLUIR — d206 (03-12-2026). «Arrumar» só a marcava como recusada e a
   * linha ficava; o dono quer que saia de vez. Apaga a candidatura e as
   * fotografias da carrinha, e fica no registo permanente quem e quando (sem
   * os dados apagados). Só as que nunca viraram conta de profissional.
   */
  if (accao === "excluir") {
    const jaTemConta = await profissionalPorEmail(candidatura.email).catch(() => null);
    if (jaTemConta) {
      return NextResponse.json(
        { error: "Já há uma conta de profissional com este email — não se exclui; trate-o na ficha do profissional." },
        { status: 409 },
      );
    }
    try {
      const r = await excluirCandidatura(id, quem);
      if (!r.ok) {
        return NextResponse.json(
          r.motivo === "tem_conta"
            ? { error: "Esta candidatura já deu uma conta de profissional — não se exclui; trate-o na ficha do profissional." }
            : { error: "Essa candidatura já não existe." },
          { status: r.motivo === "tem_conta" ? 409 : 404 },
        );
      }
      if (r.fotografias.length > 0) {
        const saiu = await apagarFotosDoBlob(r.fotografias).catch(() => 0);
        if (saiu < r.fotografias.length) console.error("[admin/candidaturas] fotografias por apagar no Blob:", r.fotografias.length - saiu);
      }
      return NextResponse.json({ ok: true, feito: "candidatura excluída" });
    } catch (e) {
      console.error("[admin/candidaturas excluir]", e);
      return NextResponse.json({ error: "Não foi possível excluir." }, { status: 500 });
    }
  }

  // «recusar» (o antigo «Arrumar») fica aceite para um ecrã por recarregar.
  if (accao === "recusar") {
    await marcarCandidatura(id, "recusada", quem, null, nota);
    return NextResponse.json({ ok: true, feito: "candidatura arrumada" });
  }

  // "convidar" continua a ser aceite: é o nome que o painel usava antes desta
  // mudança, e um ecrã por recarregar não deve dar erro.
  if (accao !== "aprovar" && accao !== "convidar") {
    return NextResponse.json({ error: "Ação desconhecida." }, { status: 400 });
  }

  // Já cá dentro: não se cria uma segunda conta com o mesmo email.
  const jaExiste = await profissionalPorEmail(candidatura.email);
  if (jaExiste) {
    // E o convite dele, se ficou algum aberto, fecha-se com a candidatura.
    // Um convite "à espera de resposta" de quem já é profissional é uma linha
    // que só serve para alguém lhe mandar um convite a mais.
    await consumirConvitesDoEmail(candidatura.email, jaExiste.id).catch(() => 0);
    await marcarCandidatura(id, "aprovada", quem, null, "Já era profissional.");
    return NextResponse.json({ ok: true, feito: "já é profissional — candidatura arrumada" });
  }

  try {
    const base = urlDeAccaoDoPedido(req.headers);

    /*
     * As coordenadas da base, para o raio dele poder ser medido.
     *
     * Falhar aqui não impede nada: sem coordenadas a elegibilidade cai nas
     * zonas, que continuam a funcionar. É degradação, não avaria — a mesma
     * decisão que a inscrição por convite já tomava.
     */
    const geo = candidatura.cidade ? await geocodificarLocalidade(candidatura.cidade) : null;
    if (candidatura.cidade && !geo) {
      console.warn("[admin/candidaturas] sem coordenadas para", candidatura.cidade);
    }

    const providerId = await criarProfissional({
      name: candidatura.nome,
      slug: await slugLivreParaProfissional(candidatura.nome),
      email: candidatura.email,
      phone: candidatura.telefone,
      city: candidatura.cidade,
      tipoVeiculo: candidatura.tipoVeiculo,
      // As viaturas passam para a conta (d36) — as escolhidas, ou as do tipo antigo.
      viaturas: textoDasViaturas(viaturasDeclaradas(candidatura.viaturas, candidatura.tipoVeiculo)),
      categorias: normalizarCategorias(candidatura.servicos),
      // O que a candidatura não pergunta fica por preencher, e é o cartão do
      // perfil por completar que lho vai pedir — com o triângulo ao lado de
      // cada campo e a razão por baixo. Ver `perfil-por-completar.ts`.
      nif: null,
      moradaFiscal: null,
      codigoPostalFiscal: null,
      localidadeFiscal: null,
      zonas: [],
      /*
       * O RAIO NÃO PODE NASCER NULO — ver `RAIO_POR_OMISSAO_KM`.
       *
       * Gravava `null`, e `avaliarElegibilidade` trata raio nulo como
       * `fora_de_alcance`: a conta era aprovada e não recebia pedido nenhum,
       * para sempre, sem nada no ecrã a dizer porquê. Sete aprovados e os
       * pedidos a chegar a três (12-09-2026).
       *
       * Ele muda-o no perfil quando quiser; o cartão de «perfil por
       * completar» pede-lho logo à entrada.
       */
      raioKm: RAIO_POR_OMISSAO_KM,
      emiteFatura: false,
      regimeIva: "",
      emiteGuiaTransporte: false,
      numeroTransportador: null,
      baseLat: geo?.lat ?? null,
      baseLng: geo?.lng ?? null,
    });

    /*
     * AS FOTOGRAFIAS DA CARRINHA PASSAM PARA A CONTA — 04-11-2026 (d17).
     *
     * São as mesmas que a ficha do parceiro mostra no backoffice e que ele
     * junta ou troca no perfil, em «A minha carrinha». Depois de aprovada é a
     * conta que manda; a candidatura fica como registo do que ele enviou.
     * Falhar aqui não impede nada: a conta está criada, e ele pode juntá-las.
     */
    if (candidatura.fotografiasDoVeiculo.length > 0) {
      await guardarFotosDaViatura(providerId, candidatura.fotografiasDoVeiculo).catch((e) =>
        console.error("[admin/candidaturas] fotografias da carrinha por passar:", e instanceof Error ? e.message : e),
      );
    }

    /*
     * O CONVITE FECHA-SE COM A CONTA.
     *
     * Esta é a segunda porta para alguém se tornar profissional, e durante
     * meses não fechava a porta atrás de si: o convite que tinha sido enviado
     * a partir desta mesma candidatura ficava "por usar" para sempre. O ecrã
     * dizia "4 convites à espera de resposta" sobre gente que estava inscrita e
     * aprovada na lista logo abaixo, com um botão de "Reenviar" ao lado.
     *
     * Não impede nada se falhar: a conta já está criada, e um convite por
     * fechar é um ecrã confuso, não uma avaria.
     */
    const convitesFechados = await consumirConvitesDoEmail(candidatura.email, providerId).catch(
      () => 0,
    );

    const acesso = gerarTokenDeAcesso();
    await guardarTokenDePalavraPasse(
      providerId,
      acesso.hash,
      new Date(Date.now() + DIAS_DO_LINK_DE_SENHA * 24 * 3600_000),
    );

    const enviado = await enviarEmailDeAprovacao({
      para: candidatura.email,
      nome: candidatura.nome,
      token: acesso.token,
      baseUrl: base,
      diasDeValidade: DIAS_DO_LINK_DE_SENHA,
    });

    await marcarCandidatura(id, "aprovada", quem, providerId, nota);

    return NextResponse.json({
      ok: true,
      enviado,
      providerId,
      convitesFechados,
      feito:
        (enviado ? "conta criada e ligação da palavra-passe enviada" : "conta criada, email NÃO saiu") +
        (convitesFechados > 0 ? ` — ${convitesFechados} convite(s) por usar arrumado(s)` : ""),
      // Sem email, o link vai para a mão de quem está no painel — é o que
      // permite mandá-lo por WhatsApp em vez de perder a candidatura.
      link: enviado
        ? null
        : comChave(`${base}/profissionais/definir-senha/${acesso.token}`),
    });
  } catch (e) {
    console.error("[admin/candidaturas POST]", e);
    return NextResponse.json({ error: "Não foi possível criar a conta." }, { status: 500 });
  }
}
