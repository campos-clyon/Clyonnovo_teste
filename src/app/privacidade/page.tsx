import type { Metadata } from "next";
import Link from "next/link";

import { BUSINESS_EMAIL, BUSINESS_NAME, BUSINESS_PHONE, SITE_URL } from "@/lib/seo-data";
import { EMPRESA_PARCEIRA_AO_PUBLICO, linhaDeIdentificacao } from "@/lib/identificacao-legal";
import {
  DIAS_DE_RETENCAO_DOS_PEDIDOS,
  DIAS_DOS_CONTACTOS_A_MEIO,
  DIAS_PARA_AS_RECOLHAS_DO_WHATSAPP,
  DIAS_PARA_OS_ABANDONADOS,
  DIAS_DOS_ERROS_DA_APP,
  DIAS_DO_PERCURSO_DO_CONVITE_DA_APP,
  DIAS_DAS_FOTOS_SEM_PEDIDO,
  MESES_ATE_ANONIMIZAR_O_ARQUIVO,
} from "@/lib/retencao";
/* 12-11-2026 (d6): a transferência, a folha da mudança e a lista pública — números e nomes das constantes. */
import { LIMITE_DA_TRANSFERENCIA } from "@/lib/transferencia-bancaria";
import { DIAS_QUE_SE_GUARDAM } from "@/lib/sinais-da-app-de-cliente";
import { TEXTOS_DOS_PRECOS_DAS_MUDANCAS } from "@/lib/precos-das-mudancas-do-profissional";
/*
 * A PRIVACIDADE DE 15-11-2026 — d10 (Jurídico; CEO e dono): o cliente paga ao
 * parceiro, o IBAN e o MB WAY do parceiro passam ao cliente que o contratou, o
 * nome e o NIF do cliente passam ao parceiro para a fatura, duas faturas, e o
 * euPago só para a taxa da plataforma. Só a partir da data (`novoModeloEmVigor`);
 * antes, a página é a de 12-11-2026. O texto antigo fica para os trabalhos já
 * pagos à CLYON antes da data (`RegrasAnteriores` e as frases «nos trabalhos
 * pagos à CLYON antes de…»). `termos-15-11.test.ts` desenha os dois lados.
 */
import {
  PAGAMENTO_AO_PARCEIRO_DESDE_POR_EXTENSO,
  VERSAO_DOS_TERMOS_POR_EXTENSO,
  VERSAO_DOS_TERMOS_DE_15_11_POR_EXTENSO,
  FATURA_UNICA_DESDE_POR_EXTENSO,
  novoModeloEmVigor,
} from "@/lib/novo-modelo";
import { agoraDoModelo } from "@/lib/relogio-do-modelo";
/*
 * A VERSÃO DE 30-11-2026 — d163 (CEO e dono): a fatura única, para os trabalhos
 * contratados a partir de 16-12-2026. A CLYON fatura a taxa ao parceiro (os dados
 * fiscais dele, 10 anos) e o NIF do cliente vai só para a fatura do parceiro; a
 * empresa que faturava a taxa ao cliente sai do texto novo. O texto de 15-11 fica
 * na caixa dos contratados até 15-12 (`RegrasAte15De12`).
 */
import { CONTRATADOS_ATE_POR_EXTENSO, RegrasAte15De12 } from "@/components/RegrasAnteriores";
import { DIAS_ATE_ANONIMIZAR_OS_TRABALHOS } from "@/lib/regras-novas-da-retencao";
import { DIAS_DAS_CONVERSAS_DE_SUPORTE, MESES_DAS_CONVERSAS_DE_PEDIDO } from "@/lib/retencao";

/** O modelo de 15-11 muda o texto pela data: a página relê-se de hora a hora. */
export const revalidate = 3600;

/** «700 €» — o limite da transferência, sem cêntimos quando é redondo. */
const LIMITE_EM_EUROS = `${String(Math.round(LIMITE_DA_TRANSFERENCIA)).replace(/\B(?=(\d{3})+(?!\d))/g, " ")} €`;

export const metadata: Metadata = {
  title: "Política de Privacidade",
  // Até 155 caracteres, o essencial primeiro e sem frases cortadas: o
  // Google mostra uns 155 e corta o resto a meio (29-09-2026).
  description:
    "Como a CLYON trata os dados de quem pede recolhas, esvaziamentos ou mudanças em Lisboa, Margem Sul e Setúbal, e os seus direitos ao abrigo do RGPD.",
  alternates: { canonical: `${SITE_URL}/privacidade` },
  robots: { index: true, follow: true },
};

export default function PrivacidadePage() {
  const novo = novoModeloEmVigor(agoraDoModelo());
  return (
    <div className="min-h-screen bg-white">
      {/* ── Hero ── */}
      <section className="sob-o-menu relative overflow-hidden bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,0.16),transparent_24%),linear-gradient(135deg,#ecfeff_0%,#ffffff_42%,#f8fafc_100%)]">
        <div className="mx-auto max-w-5xl px-4 pb-14 pt-24 sm:px-6 lg:px-8 lg:pb-16">
          <h1 className="max-w-4xl text-[2.4rem] font-bold leading-[1.05] tracking-tight text-slate-950 sm:text-[3.6rem]">
            Política de Privacidade
          </h1>
          <p className="mt-5 max-w-3xl text-base leading-8 text-slate-600">
            A {BUSINESS_NAME} respeita a privacidade dos clientes que contactam o site para pedir
            <strong> recolha de móveis</strong>, <strong>esvaziamento de casa</strong>,
            <strong> recolha de entulho</strong> ou <strong>mudanças</strong> em Lisboa, Margem Sul e
            Setúbal. Esta política explica que dados recolhemos, para que os usamos e quais os seus
            direitos ao abrigo do Regulamento Geral sobre a Proteção de Dados (RGPD). Os
            parceiros que usam a app <strong>CLYON Pro</strong> encontram nas secções
            11 e 12 o que a app trata e como apagar a conta; os clientes que usam a app{" "}
            <strong>CLYON</strong> encontram-no nas secções 13 e 14.
          </p>
          {novo ? (
            <p className="mt-3 text-sm text-slate-500">
              Versão de {VERSAO_DOS_TERMOS_POR_EXTENSO}. Em vigor a partir de{" "}
              {FATURA_UNICA_DESDE_POR_EXTENSO}, para os trabalhos contratados a partir desse
              dia; até lá, e para os contratados até {CONTRATADOS_ATE_POR_EXTENSO}, vale a
              versão de {VERSAO_DOS_TERMOS_DE_15_11_POR_EXTENSO}, que se mantém nas caixas
              «Trabalhos contratados até {CONTRATADOS_ATE_POR_EXTENSO}». O pagamento ao
              parceiro está em vigor desde {PAGAMENTO_AO_PARCEIRO_DESDE_POR_EXTENSO}. Última atualização: 5 de dezembro de 2026.
            </p>
          ) : (
          <p className="mt-3 text-sm text-slate-500">
            Última atualização: 12 de novembro de 2026.
          </p>
          )}
        </div>
      </section>

      {/* ── Índice rápido ── */}
      <section className="mx-auto max-w-5xl px-4 pt-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-cyan-100 bg-cyan-50/40 p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-acao">Navegação rápida</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {[
              ["#responsavel", "1. Responsável pelo tratamento"],
              ["#dados", "2. Que dados recolhemos"],
              ["#finalidade", "3. Para que servem os dados"],
              ["#base-legal", "4. Base legal do tratamento"],
              ["#partilha", "5. Com quem partilhamos"],
              ["#conservacao", "6. Prazo de conservação"],
              ["#direitos", "7. Os seus direitos (RGPD)"],
              ["#seguranca", "8. Segurança dos dados"],
              ["#cookies", "9. Cookies"],
              ["#contacto", "10. Contacto"],
              ["#app-pro", "11. A app CLYON Pro, para parceiros"],
              ["#apagar-conta", "12. Apagar a conta de profissional"],
              ["#app-cliente", "13. A app CLYON, para clientes"],
              ["#apagar-conta-cliente", "14. Apagar a conta de cliente"],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="text-sm text-acao hover:text-cyan-900 hover:underline"
              >
                {label}
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* ── Corpo ── */}
      <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="space-y-6">
          <PolicySection
            id="responsavel"
            title="1. Responsável pelo tratamento"
            body={
              <>
                O responsável pelo tratamento dos dados é{" "}
                <strong>{linhaDeIdentificacao()}</strong>.
                <br />
                <br />
                {/*
                  Dizia "quem executa o trabalho e emite a fatura é o
                  profissional". A metade da factura deixou de ser verdade a
                  22-09-2026, e faltava dizer que os pagamentos pela plataforma
                  passam pela CLYON (30-09-2026).
                */}
                A CLYON opera uma plataforma que <strong>liga clientes a
                parceiros independentes</strong> — recolha de móveis,
                esvaziamento de casas e apartamentos, recolha de entulho,
                recolha de monos e mudanças em Lisboa, Margem Sul e Setúbal.
                {novo ? (
                  <>
                    Quem executa o trabalho é o parceiro que o cliente escolher; é a
                    ele que o cliente paga o trabalho, e é ele que lhe passa a fatura,
                    pelo total. A taxa da plataforma é faturada pela CLYON ao parceiro.
                    <RegrasAte15De12>
                      <p>
                        A fatura da taxa da plataforma ao cliente é emitida pela{" "}
                        {EMPRESA_PARCEIRA_AO_PUBLICO}, e a do trabalho pelo parceiro.
                      </p>
                    </RegrasAte15De12>
                  </>
                ) : (
                  <>
                Quem executa o trabalho é o parceiro que o cliente
                escolher; os pagamentos feitos pela plataforma são recebidos
                pela CLYON; e quem emite a fatura é a {EMPRESA_PARCEIRA_AO_PUBLICO}.
                  </>
                )}
                <br />
                <br />
                Isto tem uma consequência que interessa: quando contrata um
                parceiro, os dados necessários ao trabalho passam para ele,
                e a partir desse momento{" "}
                <strong>ele é responsável autónomo por esses dados</strong> —
                não é nosso subcontratante, e responde por eles perante si.
                <br />
                <br />
                <strong>Contactos:</strong>
                <br />
                Telefone: {BUSINESS_PHONE}
                <br />
                Email: {BUSINESS_EMAIL}
                <br />
                Site: {SITE_URL}
              </>
            }
          />

          <PolicySection
            id="dados"
            title="2. Que dados recolhemos"
            body={
              <>
                Recolhemos apenas os dados necessários para pôr um pedido à
                frente dos parceiros certos e acompanhar o que se combina.
                De quem pede um serviço:
                <ul className="mt-3 list-disc space-y-1.5 pl-5">
                  <li>
                    <strong>Dados de identificação:</strong> nome, telefone, email.
                  </li>
                  <li>
                    <strong>Dados do serviço:</strong> morada de recolha ou esvaziamento, tipo de
                    móveis a recolher, volume estimado, número de andar, existência de elevador,
                    data pretendida.
                  </li>
                  <li>
                    <strong>Fotos e descrições:</strong> imagens e descrições enviadas
                    voluntariamente para orçamento de recolha ou esvaziamento.
                  </li>
                  <li>
                    <strong>Dados de faturação (opcionais):</strong> NIF e morada de faturação
                    {novo
                      ? ", se os quiser na fatura do parceiro (nos trabalhos contratados até " +
                        CONTRATADOS_ATE_POR_EXTENSO +
                        ", também na da taxa da plataforma)."
                      : " quando o cliente solicita recibo ou fatura."}
                  </li>
                  {/* d185 (Jurídico, 01-12-2026): os formulários e a origem, que não estavam escritos. */}
                  <li>
                    <strong>Formulários de contacto:</strong> o nome, o telefone, o email e a mensagem
                    que escreve num formulário do site (por exemplo, na página dos anúncios).
                  </li>
                  <li>
                    <strong>De onde chegou:</strong> a página ou o anúncio por onde chegou, ligado ao
                    seu telefone por um código cifrado (que não deixa ler o número), para sabermos
                    que canais trazem pedidos.
                  </li>
                  {/* 12-11-2026 (d6) — a transferência e a folha da mudança (Jurídico; CEO e dono). */}
                  <li>
                    <strong>Pagamento por transferência:</strong>{" "}
                    {novo ? <>nos trabalhos pagos à CLYON antes de {PAGAMENTO_AO_PARCEIRO_DESDE_POR_EXTENSO}, </> : null}
                    nos trabalhos de {LIMITE_EM_EUROS} ou
                    mais, com IVA, o nome do titular e a conta de onde transferiu, como aparecem no
                    extrato da CLYON, e a conta para a devolução, se a houver.
                  </li>
                  {novo && (
                    <li>
                      <strong>Pagamento ao parceiro:</strong> a forma que escolheu para
                      pagar ao parceiro (transferência, MB WAY ou dinheiro) e a fatura do
                      parceiro, que fica junta ao pedido (nos trabalhos contratados até{" "}
                      {CONTRATADOS_ATE_POR_EXTENSO}, as duas faturas do trabalho). A fatura
                      do parceiro chega-nos dele e tem os seus dados de faturação.
                    </li>
                  )}
                  <li>
                    <strong>Folha da mudança:</strong> nas mudanças com a lista de parceiros, as horas
                    de início e de fim, as pausas, os quilómetros, o material e as localidades de origem
                    e de destino, registados pelo parceiro, e a sua confirmação ou contestação, com o
                    motivo.
                  </li>
                  <li>
                    <strong>Dados técnicos:</strong> endereço IP, tipo de browser, páginas
                    visitadas — recolhidos automaticamente para análise agregada.
                  </li>
                  {/* 01-11-2026 — as avaliações que o parceiro dá ao cliente (Jurídico; dono). */}
                  <li>
                    <strong>Avaliações que recebe:</strong> se o parceiro que fez o seu trabalho o
                    avaliar, guardamos as estrelas (1 a 5), o comentário que ele escreveu (até 500
                    caracteres) e o dia, ligados ao seu email e a esse pedido. Estes dados não nos
                    chegam de si, mas do parceiro.
                  </li>
                  {/* 22-11-2026 (d85) — a assistente do WhatsApp (Jurídico; CEO e dono). */}
                  <li>
                    <strong>Conversas com a assistente do WhatsApp:</strong> o que nos escreve no
                    WhatsApp, as respostas da assistente e o registo do que ela fez em cada conversa —
                    por exemplo, que dado anotou no pedido ou que passou a conversa a uma pessoa da
                    equipa.
                  </li>
                </ul>
              </>
            }
          />

          <PolicySection
            id="finalidade"
            title="3. Para que servem os dados"
            body={
              <>
                Os dados recolhidos são utilizados exclusivamente para:
                <ul className="mt-3 list-disc space-y-1.5 pl-5">
                  <li>Calcular a estimativa automática a partir do que nos descreve.</li>
                  <li>
                    Mostrar o pedido aos parceiros que trabalham na sua zona e
                    fazem esse tipo de serviço — <strong>sem a morada exata nem
                    o seu contacto</strong>, que só passam depois de contratar.
                  </li>
                  <li>Gerir as propostas, as contrapropostas e o registo do que foi combinado.</li>
                  <li>Comunicar consigo por email, telefone ou WhatsApp sobre o pedido.</li>
                  {/* 24-11-2026 (d106/d109): o convite para o teste da app de cliente, à letra do Jurídico (aprovado pelo dono). */}
                  <li>
                    Convidar quem tem um pedido connosco, e quem se ofereça, a experimentar a app CLYON
                    durante o teste na Google Play — uma só vez, com a opção de recusar no próprio
                    convite — e perceber em que passo a adesão falhou, para a corrigir.
                  </li>
                  {/*
                    22-11-2026 (d85) — a Vitória com o Claude (Anthropic). O ensaio
                    à parte: a conversa vai sem dados de pessoas (anonimizar.ts) e a
                    resposta dela não é enviada (vitoria-agente/na-base.ts).
                    23-11-2026 (d99, ok do Jurídico): a recolha dos dados do pedido
                    desde a primeira mensagem (vitoria-agente/recolha-em-ensaio.ts).
                  */}
                  <li>
                    Responder às mensagens que nos escreve no WhatsApp através da Vitória, a nossa
                    assistente automática: perceber o que pede, responder às dúvidas, recolher, desde
                    a primeira mensagem, os dados necessários para criar o seu pedido e anotar nele o
                    que nos diz, e passar a conversa a uma pessoa da equipa quando é preciso.
                    Para isso usamos um modelo de inteligência artificial da Anthropic (Claude), que
                    também lê as fotografias e faz as traduções. Só as mensagens de voz (áudios) são
                    passadas a texto pelo Google (Gemini).
                    <br />
                    Antes de a pôr a responder, testamo-la à parte: a conversa segue para o modelo
                    sem nome, telefone, email, morada nem código postal, e o que ela responderia não
                    lhe é enviado — serve só para a equipa o comparar com a resposta real.
                  </li>
                  <li>
                    Passar ao parceiro que contratar a morada e o contacto, para
                    ele poder lá chegar e falar consigo.
                  </li>
                  {novo && (
                    <li>
                      Mostrar-lhe, depois de contratar, o IBAN e o número MB WAY do
                      parceiro, para lhe pagar o trabalho; e passar ao parceiro o seu
                      nome e, se o indicar, o NIF, para ele emitir a fatura do trabalho.
                    </li>
                  )}
                  <li>
                    {novo ? <>Nos trabalhos pagos à CLYON antes de {PAGAMENTO_AO_PARCEIRO_DESDE_POR_EXTENSO}, gerar</> : "Gerar"} as referências de pagamento (MB WAY ou Multibanco), confirmar os
                    pagamentos feitos pela plataforma e entregar ao parceiro o valor que
                    lhe cabe.
                  </li>
                  <li>
                    Confirmar as transferências bancárias, nos trabalhos de {LIMITE_EM_EUROS} ou
                    mais, e fazer as devoluções a que houver lugar.
                  </li>
                  <li>
                    Calcular o valor final de uma mudança com a lista de parceiros pela folha que
                    confirma, e tratar a contestação, se a fizer.
                  </li>
                  <li>
                    {novo ? (
                      <>
                        Juntar ao pedido a fatura do parceiro, emitir ao parceiro a fatura
                        da taxa da plataforma, e cumprir as obrigações contabilísticas.
                      </>
                    ) : (
                      <>
                    Emitir, através da {EMPRESA_PARCEIRA_AO_PUBLICO}, a fatura que o
                    cliente pedir, e cumprir as obrigações contabilísticas.
                      </>
                    )}
                  </li>
                  <li>
                    Guardar as avaliações: as que dá ao parceiro, que ele vê sem saber quem as
                    escreveu; e as que o parceiro lhe dá a si, que só o próprio cliente vê, com o
                    primeiro nome de quem as escreveu.
                  </li>
                  <li>Melhorar o serviço através da análise agregada da utilização do site.</li>
                  <li>Responder a reclamações e ajudar a resolver desacordos.</li>
                  {/*
                    O PROFISSIONAL COMO TITULAR, e não só como destinatário.

                    Esta lista falava dos dados do CLIENTE do princípio ao fim.
                    Desde 20-09-2026 a CLYON manda mensagens para o telemóvel do
                    PROFISSIONAL, e isso faz dele titular de dados aqui — com uma
                    finalidade que tem de estar escrita antes de acontecer, e uma
                    base legal que é o consentimento dele e mais nada.
                  */}
                  <li>
                    Avisar o <strong>parceiro</strong>, por email, de que lhe
                    foi enviado um pedido — e, <strong>só se ele o activar no
                    painel dele</strong>, também por WhatsApp. Esse aviso leva a
                    localidade, a descrição do trabalho e o valor; desliga-se no
                    painel ou respondendo «parar».
                  </li>
                  {novo && (
                    <li>
                      Faturar e cobrar ao <strong>parceiro</strong> a taxa da plataforma
                      (sem IVA; nos trabalhos contratados até {CONTRATADOS_ATE_POR_EXTENSO}, com o
                      IVA dela): emitir-lhe a fatura, com o NIF e a morada fiscal dele,
                      gerar a referência ou o pedido MB WAY no euPago, registar o valor
                      em atraso e o pagamento confirmado, e pôr a conta em stand-by, ou
                      tirá-la, conforme o ponto 10 dos Termos.
                    </li>
                  )}
                </ul>
                Não usamos os dados para publicidade a terceiros nem os vendemos.
              </>
            }
          />

          <PolicySection
            id="base-legal"
            title="4. Base legal do tratamento"
            body={
              <>
                Tratamos os dados ao abrigo das seguintes bases legais previstas no RGPD:
                <ul className="mt-3 list-disc space-y-1.5 pl-5">
                  <li>
                    <strong>Execução de contrato</strong> — quando o cliente pede orçamento e contrata
                    {novo ? (
                      <>
                        {" "}o serviço; e, para os parceiros, o acordo de parceria. É nesta
                        base que mostramos o IBAN e o número MB WAY do parceiro ao cliente
                        que o contratou (e só a ele), para que o parceiro receba o
                        pagamento do trabalho que aceitou, e que passamos ao parceiro o
                        nome e o NIF do cliente para a fatura. É também nesta base que
                        guardamos a aceitação dos Termos pelo parceiro (data, hora e
                        versão).
                      </>
                    ) : (
                      " o serviço de recolha ou esvaziamento."
                    )}{" "}
                    É também nesta base que a assistente do WhatsApp responde às suas mensagens e
                    anota o seu pedido.
                  </li>
                  <li>
                    <strong>Obrigação legal</strong> — para faturação, contabilidade e requisitos
                    fiscais{novo ? ", incluindo a fatura da taxa da plataforma que a CLYON passa ao parceiro" : ""}.
                  </li>
                  <li>
                    <strong>Consentimento</strong> — para cookies opcionais (analítica e marketing) e
                    para comunicações comerciais.
                  </li>
                  <li>
                    <strong>Interesse legítimo</strong> — para segurança do site, prevenção de
                    fraude e melhoria contínua do serviço, para testar a assistente do WhatsApp com
                    conversas sem os dados que o identificam, antes de ela responder a clientes, e
                    para lhe mostrar as avaliações que os
                    parceiros lhe dão, para que saiba como correu cada trabalho do lado de quem o
                    fez, e para lhe dizer, uma só vez, que pode acompanhar o seu pedido na app CLYON
                    enquanto ela está em teste, e saber em que passo o convite falhou. Pode recusar no
                    próprio convite, ou escrevendo-nos, e não voltamos a falar-lhe da app. Pode opor-se
                    a este tratamento escrevendo-nos.
                  </li>
                </ul>
              </>
            }
          />

          <PolicySection
            id="partilha"
            title="5. Com quem partilhamos os dados"
            body={
              <>
                Os dados dos clientes são partilhados apenas com:
                <ul className="mt-3 list-disc space-y-1.5 pl-5">
                  <li>
                    <strong>Parceiros independentes</strong> que respondem ao pedido. Antes de os
                    contratar veem a zona, as fotografias e o valor que indicou — nunca a morada
                    exata nem o seu contacto, que só passam depois de os escolher.
                    {novo
                      ? " Ao parceiro que contratar passam também o seu nome e, se o indicar, o NIF e a morada de faturação, para a fatura do trabalho."
                      : null}
                  </li>
                  {novo && (
                    <li>
                      <strong>O cliente que contrata um parceiro</strong> — vê, na página
                      desse pedido, o IBAN, o titular da conta e o número MB WAY do
                      parceiro, para lhe pagar. Mais ninguém os vê.
                    </li>
                  )}
                  {/*
                    22-11-2026 (d85): dizia «ambos na União Europeia». Desde
                    07-10-2026 as funções correm em Singapura (vercel.json,
                    "regions": ["sin1"]), ao pé da base no Railway, também em
                    Singapura (regiao-das-funcoes.test.ts), e a ponte do WhatsApp.
                  */}
                  <li>
                    <strong>Alojamento e base de dados</strong> — Vercel (alojamento do site) e
                    Railway (base de dados e serviço do WhatsApp). As funções do site (na Vercel), a
                    base de dados e o serviço do WhatsApp (no Railway) correm em Singapura, fora da
                    União Europeia. A transferência faz-se ao abrigo das cláusulas contratuais-tipo
                    aprovadas pela Comissão Europeia, que fazem parte dos acordos de tratamento de
                    dados da Vercel e do Railway. O limitador de pedidos (que conta as tentativas por
                    endereço, para travar abusos) corre nos Estados Unidos. Pode pedir-nos uma cópia
                    destas garantias pelo email {BUSINESS_EMAIL}.
                  </li>
                  <li>
                    <strong>Envio de email</strong> — Resend, para lhe enviar o link do pedido e os
                    avisos de propostas.
                  </li>
                  <li>
                    <strong>Comunicação</strong> — WhatsApp Business (Meta), quando fala connosco por
                    essa via.
                  </li>
                  <li>
                    <strong>Mapas e moradas</strong> — Google Maps e OpenStreetMap/Nominatim, para
                    sugerir a morada e calcular distâncias.
                  </li>
                  {/*
                    OS TRÊS QUE FALTAVAM — 30-09-2026, conferidos no código.

                    · euPago: o corpo do MB WAY leva o valor e o telemóvel, e
                      o do Multibanco só o valor (eupago.ts, corpoDoMbway e
                      corpoDoMultibanco); nenhum leva nome nem email.
                    · a parceira que factura: recebe o que vai na factura —
                      os dados de facturação da conta (Faturacao.tsx).
                    · Anthropic (Claude), desde a d228 (05-12-2026): a análise
                      do pedido manda as fotografias, a descrição, a morada e os
                      acessos (api/simulator/analyze), e a compreensão do
                      WhatsApp manda o texto das mensagens
                      (whatsapp-compreensao.ts, modelo-da-ia.ts).
                    · Google (Gemini): só os áudios do WhatsApp
                      (whatsapp-audio.ts).
                  */}
                  <li>
                    {novo ? (
                      <>
                        <strong>Pagamentos</strong> — euPago, para gerar as referências MB
                        WAY e Multibanco com que os parceiros pagam a taxa da plataforma e
                        confirmar esses pagamentos (e, nos trabalhos pagos à CLYON antes de{" "}
                        {PAGAMENTO_AO_PARCEIRO_DESDE_POR_EXTENSO}, os pagamentos dos clientes). Recebe o valor a pagar e, no MB
                        WAY, o número de telemóvel para onde vai o pedido de pagamento. O
                        pagamento do trabalho ao parceiro não passa pelo euPago.
                      </>
                    ) : (
                      <>
                    <strong>Pagamentos</strong> — euPago, para gerar as referências MB WAY e
                    Multibanco e confirmar os pagamentos. Recebe o valor a pagar e, no MB WAY, o
                    número de telemóvel para onde vai o pedido de pagamento.
                      </>
                    )}
                  </li>
                  {/*
                    PELA CATEGORIA, SEM O NOME — 26-10-2026, decisão do dono:
                    a parceira não se expõe ao público (o RGPD, art. 13.º,
                    n.º 1, al. e), aceita «destinatários ou categorias de
                    destinatários»).
                  */}
                  {novo ? null : (
                    <li>
                    <strong>Faturação</strong> — a {EMPRESA_PARCEIRA_AO_PUBLICO} que emite as
                    faturas. Recebe os dados de faturação — nome, NIF e morada — e os valores do
                    trabalho.
                    </li>
                  )}
                  <li>
                    <strong>Análise dos pedidos</strong> — Anthropic (Claude), para ler as
                    fotografias e a descrição de um pedido, para perceber as mensagens escritas no
                    WhatsApp e para as traduzir. Recebe as fotografias e os dados do pedido —
                    descrição, morada, andar e acessos — e o texto dessas mensagens, nas mesmas
                    condições do assistente do WhatsApp (abaixo).
                  </li>
                  <li>
                    <strong>Mensagens de voz</strong> — Google (Gemini), para passar a texto os áudios
                    que nos manda no WhatsApp. Recebe o áudio. O Google pode tratar estes dados nos
                    Estados Unidos, ao abrigo das cláusulas contratuais-tipo aprovadas pela Comissão
                    Europeia, que fazem parte dos termos de tratamento de dados do Google.
                  </li>
                  {/*
                    22-11-2026 (d85) — a Vitória com o Claude. Conferido no código:
                    o pedido ao modelo (vitoria-agente/cliente.ts) leva o aviso fixo,
                    a conversa anonimizada (anonimizar.ts: telefones, emails, IBAN,
                    códigos postais, o nome e a rua do pedido) e os resultados das
                    ferramentas (ferramentas.ts: o pedido sem nome, telefone, email
                    nem morada; as propostas como o cliente as vê). O telefone só
                    serve para escolher os pedidos deste número; nunca vai ao modelo.
                  */}
                  <li>
                    <strong>Assistente do WhatsApp</strong> — Anthropic (Anthropic Ireland, Limited,
                    e o grupo Anthropic nos Estados Unidos), para perceber e responder às mensagens
                    que nos escreve no WhatsApp. Recebe o texto da conversa — com o que nele
                    escrever — e os dados do pedido de que precisa para responder: serviço,
                    localidade, andar e acessos, datas, e as propostas dos parceiros (nome do
                    parceiro, valor e condições). Não recebe o seu número de telefone nem o seu
                    email. A Anthropic trata estes dados só por nossa conta (é nossa
                    subcontratante), não os usa para treinar os modelos dela e apaga-os no prazo de
                    30 dias, salvo se a lei a obrigar a guardá-los ou se uma conversa for assinalada
                    por violar as regras de utilização dela (neste caso, até 2 anos).
                  </li>
                  <li>
                    <strong>Medição e publicidade</strong> — Google Analytics, Google Ads e Vercel
                    Analytics. <strong>Os cookies só se guardam se aceitar</strong> a analítica ou o
                    marketing. O Google Analytics e o Google Ads carregam nas páginas públicas
                    no modo de consentimento do Google: se recusar, ou enquanto não responder ao
                    aviso de cookies, funcionam sem cookies e sem identificadores de anúncios, e o
                    Google recebe apenas esses sinais (por exemplo, que houve uma visita ou um
                    pedido; como qualquer pedido na internet, levam o endereço IP e o tipo de
                    navegador), usados para medir as campanhas de forma agregada. O remarketing
                    (anúncios da CLYON a quem visitou o site) só acontece se aceitar o marketing. O Vercel Analytics
                    conta as visitas sem cookies e sem identificar ninguém, aceite-se ou não.
                  </li>
                  <li>
                    <strong>Contabilidade e autoridades fiscais</strong> — quando aplicável para
                    cumprimento de obrigações legais.
                  </li>
                </ul>
                {novo && (
                  <div className="mt-3">
                    <RegrasAte15De12>
                      <p>
                        <strong>Faturação</strong> — a {EMPRESA_PARCEIRA_AO_PUBLICO}, que emite
                        a fatura da taxa da plataforma ao cliente. Recebe os dados de
                        faturação — nome, NIF e morada — e o valor da taxa.
                      </p>
                    </RegrasAte15De12>
                  </div>
                )}
                <p className="mt-3">
                  <strong>Transferência para fora da União Europeia.</strong> A Anthropic trata estes
                  dados nos Estados Unidos e, para gerar as respostas, pode usar infraestrutura
                  noutros países. A transferência faz-se ao abrigo das cláusulas contratuais-tipo
                  aprovadas pela Comissão Europeia (Decisão de Execução (UE) 2021/914), que fazem
                  parte do acordo de tratamento de dados da Anthropic. Pode pedir-nos uma cópia
                  destas garantias pelo email {BUSINESS_EMAIL}.
                </p>
                <p className="mt-3">
                  Não vendemos dados a terceiros nem partilhamos com fins de marketing externo.
                </p>
              </>
            }
          />

          <PolicySection
            id="conservacao"
            title="6. Prazo de conservação"
            body={
              <>
                {/*
                  OS PRAZOS SÃO OS DO CÓDIGO — 30-09-2026.

                  Dizia "12 meses" para os pedidos não convertidos, e nenhum
                  código fazia isso. O que corre todos os dias é a purga de
                  retencao.ts e db.ts (purgarPedidosTerminados): 60 dias para
                  os terminados, 90 para os abandonados, nunca um pedido com
                  dinheiro combinado, feito ou pago, nem um com data marcada
                  ainda por chegar. O que ela apaga deixa uma cópia em
                  `arquivoDePedidos`, e isso também se diz — com o prazo
                  que o código lhe dá desde 01-10-2026 (ver em baixo).
                */}
                Os dados são conservados apenas pelo tempo necessário:
                <ul className="mt-3 list-disc space-y-1.5 pl-5">
                  <li>
                    <strong>Pedidos que não chegaram a trabalho combinado:</strong> apagados{" "}
                    {DIAS_DE_RETENCAO_DOS_PEDIDOS} dias depois de terminados (concluídos,
                    cancelados ou arquivados), ou {DIAS_PARA_OS_ABANDONADOS} dias depois da última
                    actividade quando ficaram a meio — com a morada, a descrição e as fotografias.
                    Um pedido com data marcada não é apagado antes dessa data.
                  </li>
                  {/* 14-10-2026 — o contacto guardado no passo 1 da página inicial. */}
                  <li>
                    <strong>Nome e telefone de um pedido não terminado:</strong> se começar um pedido
                    na página inicial e não o enviar, o nome e o telefone que escreveu no primeiro
                    passo ficam guardados {DIAS_DOS_CONTACTOS_A_MEIO} dias, para a equipa da CLYON o
                    poder ajudar a terminá-lo. Se enviar o pedido, saem logo.
                  </li>
                  <li>
                    <strong>Pedidos com trabalho combinado, feito ou pago:</strong> não são apagados,
                    porque guardam o registo do dinheiro — valores, taxa e pagamentos —, que a lei
                    fiscal obriga a conservar durante 10 anos. {DIAS_ATE_ANONIMIZAR_OS_TRABALHOS} dias
                    depois da última alteração, com o dinheiro acertado, ficam sem o nome completo,
                    os contactos, a morada, a descrição e as fotografias.
                  </li>
                  {/*
                    01-10-2026 — «Anonimizar ao fim de 12 meses», e também
                    quando o cliente apaga a conta (decisão do dono). O prazo
                    é MESES_ATE_ANONIMIZAR_O_ARQUIVO (retencao.ts), contado da
                    data em que a cópia foi arquivada; o que sai e o que fica
                    está em arquivo-anonimo.ts.
                  */}
                  <li>
                    <strong>Cópia dos pedidos apagados:</strong> quando um pedido é apagado, fica uma
                    cópia num arquivo interno, só acessível à administração da CLYON, para responder
                    a reclamações ou litígios. Ao fim de {MESES_ATE_ANONIMIZAR_O_ARQUIVO} meses — ou
                    antes, quando apaga a sua conta — essa cópia é anonimizada: deixa de ter o que o
                    identifica (nome, contactos, morada, texto escrito e fotografias) e fica só com
                    as datas, os valores, o serviço e a zona.
                  </li>
                  <li>
                    <strong>Registo do que aconteceu em cada pedido</strong> (datas, valores,
                    serviço, zona e nomes): conservado como prova e para as obrigações fiscais,
                    por agora sem prazo de apagamento. Quando apaga a sua conta, o seu nome e o seu
                    contacto são retirados dele.
                  </li>
                  <li>
                    <strong>Formulários de contacto:</strong> por agora sem prazo de apagamento
                    automático; apagamo-los quando o pedir.
                  </li>
                  <li>
                    <strong>De onde chegou</strong> (o código cifrado do telefone): por agora sem
                    prazo de apagamento.
                  </li>
                  <li>
                    <strong>Lista de quem pediu para não ser contactado</strong> (o telefone guardado
                    como código cifrado): enquanto não nos pedir o contrário.
                  </li>
                  <li>
                    <strong>Conversas na app CLYON:</strong> {MESES_DAS_CONVERSAS_DE_PEDIDO} meses as
                    de um pedido; {DIAS_DAS_CONVERSAS_DE_SUPORTE} dias as do suporte.
                  </li>
                  <li>
                    <strong>Mensagens de WhatsApp:</strong> {DIAS_DE_RETENCAO_DOS_PEDIDOS} dias. As
                    conversas com o assistente do WhatsApp que não chegaram a pedido:{" "}
                    {DIAS_PARA_AS_RECOLHAS_DO_WHATSAPP} dias.
                  </li>
                  {/* 23-11-2026 (d98, com o ok do Jurídico): DIAS_DAS_FOTOS_SEM_PEDIDO (retencao.ts) — o mesmo prazo da junção e do rascunho. */}
                  <li>
                    <strong>Fotografias enviadas pelo WhatsApp antes de haver pedido:</strong>{" "}
                    {DIAS_DAS_FOTOS_SEM_PEDIDO} dias; se o pedido for criado nesse prazo, passam a fazer
                    parte dele.
                  </li>
                  {/* 22-11-2026 (d85): vitoriaAccoes e vitoriaEnsaios, na purga da noite (vitoria-agente/purga-do-registo.ts). */}
                  <li>
                    <strong>Registo do que a assistente do WhatsApp fez e os testes dela:</strong>{" "}
                    {DIAS_DE_RETENCAO_DOS_PEDIDOS} dias.
                  </li>
                  {/*
                    01-11-2026 (dono): as avaliações ao cliente não têm prazo na
                    purga — saem com a conta, em apagarContaDeCliente (db.ts).
                    Os erros das apps: DIAS_DOS_ERROS_DA_APP (retencao.ts).
                  */}
                  <li>
                    <strong>Avaliações que recebe dos parceiros:</strong> guardadas enquanto a sua
                    conta existir e apagadas logo que a apague.
                  </li>
                  <li>
                    <strong>Erros das apps:</strong> {DIAS_DOS_ERROS_DA_APP} dias.
                  </li>
                  <li>
                    <strong>O link do convite para a app CLYON:</strong>{" "}
                    {DIAS_DO_PERCURSO_DO_CONVITE_DA_APP} dias depois da última vez que o abriu.
                  </li>
                  <li>
                    <strong>Dados de faturação:</strong> 10 anos, conforme legislação em vigor.
                  </li>
                  {/*
                    12-11-2026 (d6). A folha vive na negociação (folha-da-mudanca.ts),
                    que fica com o registo do dinheiro do trabalho. Não há campo para
                    o IBAN da devolução: chega por escrito e usa-se só para ela.
                  */}
                  <li>
                    <strong>Folha da mudança e dados da transferência:</strong> guardados como o resto
                    do registo do dinheiro do trabalho (10 anos). A conta que nos indicar para uma
                    devolução usa-se só para essa devolução.
                  </li>
                  {novo && (
                    <>
                      <li>
                        <strong>As faturas do trabalho:</strong> a do parceiro (e, nos
                        trabalhos contratados até {CONTRATADOS_ATE_POR_EXTENSO}, a da taxa da
                        plataforma), guardadas com o pedido, como o resto do registo do
                        dinheiro do trabalho (10 anos).
                      </li>
                      <li>
                        <strong>A fatura da taxa da plataforma ao parceiro</strong>, com o
                        NIF e a morada fiscal dele: 10 anos (art. 52.º do CIVA). A limpeza
                        dos pedidos antigos não a apaga.
                      </li>
                      <li>
                        <strong>IBAN, titular e número MB WAY do parceiro:</strong>{" "}
                        enquanto a conta do parceiro existir. O cliente vê-os só na página
                        do pedido que contratou.
                      </li>
                      <li>
                        <strong>Aceitação dos Termos pelo parceiro:</strong> enquanto a
                        conta existir.
                      </li>
                    </>
                  )}
                  <li>
                    <strong>Cookies e dados de navegação:</strong> conforme indicado na política de
                    cookies.
                  </li>
                </ul>
              </>
            }
          />

          <PolicySection
            id="direitos"
            title="7. Os seus direitos ao abrigo do RGPD"
            body={
              <>
                Como titular dos dados, tem direito a:
                <ul className="mt-3 list-disc space-y-1.5 pl-5">
                  <li>
                    <strong>Aceder</strong> aos dados que temos sobre si.
                  </li>
                  <li>
                    <strong>Rectificar</strong> dados incorretos ou desatualizados.
                  </li>
                  <li>
                    <strong>Apagar</strong> os dados (direito ao esquecimento), quando aplicável.
                  </li>
                  <li>
                    <strong>Limitar</strong> ou <strong>opor-se</strong> ao tratamento em situações
                    específicas.
                  </li>
                  <li>
                    <strong>Portabilidade</strong> — receber os dados num formato estruturado.
                  </li>
                  <li>
                    <strong>Retirar o consentimento</strong> a qualquer momento, quando o tratamento
                    se baseia nele.
                  </li>
                  <li>
                    <strong>Falar com uma pessoa</strong> — na conversa com a assistente do WhatsApp,
                    pode pedir a qualquer momento para falar com uma pessoa da equipa e contestar o
                    que ela tiver anotado no seu pedido.
                  </li>
                  <li>
                    <strong>Reclamar</strong> junto da <a
                      href="https://www.cnpd.pt"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-acao hover:underline"
                    >
                      Comissão Nacional de Proteção de Dados (CNPD)
                    </a>.
                  </li>
                </ul>
                Para exercer estes direitos envie um email para <strong>{BUSINESS_EMAIL}</strong>. Respondemos
                no prazo de 30 dias.
              </>
            }
          />

          <PolicySection
            id="seguranca"
            title="8. Segurança dos dados"
            body={
              <>
                {/*
                  "Cópias de segurança periódicas e formação das equipas" saiu
                  a 30-09-2026: não há cópias automáticas da base, e nenhuma
                  formação está feita. Fica o que o código faz — HTTPS, acesso
                  com sessão, as chaves dos pedidos guardadas só em hash
                  (acessoTokenHash) e fora das medições (endereco-sem-segredos.ts).
                */}
                Adoptamos medidas técnicas para proteger os dados: comunicações encriptadas
                (HTTPS), acesso restrito às bases de dados e ao painel de administração, e as
                chaves de acesso aos pedidos guardadas só como resumo criptográfico (hash) e nunca
                enviadas às ferramentas de medição. Ainda assim, nenhum sistema é 100% imune —
                recomendamos que não envie dados sensíveis por canais não seguros.
              </>
            }
          />

          <PolicySection
            id="cookies"
            title="9. Cookies"
            body={
              <>
                O uso de cookies no site clyon.pt está descrito em detalhe na{" "}
                <Link href="/cookies" className="text-acao hover:underline">
                  Política de Cookies
                </Link>
                . Pode aceitar, recusar ou personalizar as suas preferências no banner apresentado à
                entrada do site.
              </>
            }
          />

          <PolicySection
            id="contacto"
            title="10. Contacto"
            body={
              <>
                Para qualquer dúvida sobre esta política ou sobre o tratamento dos seus dados
                pessoais:
                <br />
                <br />
                <strong>Email:</strong> {BUSINESS_EMAIL}
                <br />
                <strong>Telefone / WhatsApp:</strong> {BUSINESS_PHONE}
                <br />
                <br />
                Serviços cobertos por esta política:{" "}
                <Link href="/recolha-de-moveis" className="text-acao hover:underline">
                  recolha de móveis
                </Link>
                ,{" "}
                <Link href="/esvaziamento-de-casas" className="text-acao hover:underline">
                  esvaziamento de casa
                </Link>
                ,{" "}
                <Link href="/recolha-de-entulho" className="text-acao hover:underline">
                  recolha de entulho
                </Link>
                ,{" "}
                <Link href="/recolha-de-monos" className="text-acao hover:underline">
                  recolha de monos
                </Link>{" "}
                e{" "}
                <Link href="/mudancas" className="text-acao hover:underline">
                  mudanças
                </Link>
                , montagem de móveis e manutenção da casa, em Lisboa, Margem Sul e Setúbal.
              </>
            }
          />

          {/*
            A APP DOS PROFISSIONAIS — 19-10-2026, conferido no código da app
            (app-pro/) e das rotas /api/profissionais/*.

            A Google Play pede que a política diga o que a app recolhe e com
            quem passa. A app não lê a localização, os contactos, o calendário
            nem o microfone (não há expo-location nem expo-calendar, e o
            app.json bloqueia o RECORD_AUDIO); não tem publicidade nem medição;
            desde 25-10-2026 envia os seus erros, sem conta nem endereço
            (erros-da-app.ts, 30 dias); o token dos avisos sai ao «Sair» e ao apagar
            a conta (avisos.ts, db.ts). O IBAN nunca volta inteiro à app
            (api/profissionais/perfil).
          */}
          <PolicySection
            id="app-pro"
            title="11. A app CLYON Pro, para parceiros"
            body={
              <>
                A CLYON Pro é a app dos parceiros. Entra-se com a mesma conta do
                painel no site, e os dados que usa são os dessa conta. Além do que está nas secções
                anteriores, a app trata:
                <ul className="mt-3 list-disc space-y-1.5 pl-5">
                  <li>
                    <strong>Dados da conta:</strong> nome ou empresa, email, telefone, morada da base
                    (e a localização dessa morada, que o Google Maps calcula), os serviços que faz, o
                    raio de trabalho, a viatura e as fotografias da viatura.
                  </li>
                  <li>
                    <strong>Dados de faturação:</strong> NIF, morada fiscal, regime de IVA e, para o
                    entulho e os monos, a guia de transporte de resíduos e o código APA do registo de
                    transportador.
                    {novo
                      ? " O NIF e a morada fiscal servem também para a CLYON lhe emitir a fatura da taxa da plataforma, que se guarda 10 anos (art. 52.º do CIVA)."
                      : null}
                  </li>
                  {/* 12-11-2026 (d5): a prova do registo e o destino do entulho; (d6) a lista pública. */}
                  <li>
                    <strong>Guia de resíduos:</strong> a prova do registo de transportador no SILiAmb
                    que nos enviar (uma imagem ou um PDF, que só a administração da CLYON vê e que não
                    mostramos a clientes) e o nome do operador onde descarrega o entulho. Servem para
                    verificar o registo antes de poder ser contratado em trabalhos com entulho.
                  </li>
                  <li>
                    <strong>Lista das mudanças:</strong> se ligar «
                    {TEXTOS_DOS_PRECOS_DAS_MUDANCAS.interruptor}», mostramos aos clientes da sua zona o
                    seu nome, os seus preços, a nota na CLYON e, se a sua ficha no Google tiver sido
                    confirmada por nós, a nota e o número de avaliações do Google, que pedimos no
                    momento e não guardamos. Desliga-se quando quiser.
                  </li>
                  <li>
                    {novo ? (
                      <>
                        <strong>Dados para receber e pagar:</strong> IBAN, titular da conta
                        e número MB WAY, obrigatórios para receber trabalhos. Mostramo-los ao
                        cliente que o contratar, na página desse pedido e só a ele, para que
                        lhe pague o trabalho; nos trabalhos pagos à CLYON antes de {PAGAMENTO_AO_PARCEIRO_DESDE_POR_EXTENSO}, o
                        IBAN serve também para lhe transferirmos o que ganhou. O número MB
                        WAY serve ainda para pagar a taxa da plataforma. A sua app nunca lhe
                        mostra o IBAN inteiro e não guarda cartões.
                      </>
                    ) : (
                      <>
                    <strong>Dados para receber e pagar:</strong> IBAN e titular da conta, para lhe
                    transferirmos o que ganhou, e o número MB WAY, se o indicar, para pagar o que deve
                    à CLYON. A app nunca mostra o IBAN inteiro e não guarda cartões.
                      </>
                    )}
                  </li>
                  {novo && (
                    <li>
                      <strong>Faturas e taxa:</strong> a fatura que passa ao cliente e junta
                      ao pedido (com os dados do cliente que ela tiver), a fatura da taxa da
                      plataforma que a CLYON lhe passa, o valor em atraso de cada trabalho,
                      as referências do euPago e o pagamento confirmado, e se a conta está
                      em stand-by.
                    </li>
                  )}
                  {novo && (
                    <li>
                      <strong>Aceitação dos Termos:</strong> a data e a hora em que aceitou
                      os Termos e a versão que aceitou, e de onde o fez (painel ou app).
                      Servem para provar o que foi acordado consigo.
                    </li>
                  )}
                  <li>
                    <strong>O que junta a um trabalho:</strong> as fotografias e a nota de um ajuste ao
                    valor no local ou da prova de que o trabalho está feito, e a hora a que diz que vai
                    a caminho e que chegou. O cliente que o contratou vê essas fotografias e a nota,
                    pode receber por WhatsApp os avisos de «a caminho» e «cheguei», e vê o seu nome e o
                    seu telefone.
                  </li>
                  <li>
                    <strong>Avaliações que dá aos clientes:</strong> as estrelas e o comentário que
                    escrever sobre um cliente no fim de um trabalho. O cliente vê-os com o seu
                    primeiro nome. Se apagar a conta, ficam sem o seu nome.
                  </li>
                  <li>
                    <strong>Mensagens à CLYON</strong> escritas na Ajuda da app.
                  </li>
                  <li>
                    <strong>Avisos no telemóvel:</strong> se os autorizar, a app regista um
                    identificador do telemóvel para os avisos, que serve só para lhe mandar avisos dos
                    seus pedidos e trabalhos — por exemplo, que entrou um pedido para si ou que um
                    trabalho é seu. Sai quando carrega em «Sair» ou apaga a conta.
                  </li>
                  <li>
                    <strong>Erros da app:</strong> quando a app falha, envia-nos a versão, o ecrã, uma
                    mensagem curta do erro e a hora — sem a sua conta, o seu telemóvel ou o endereço de
                    onde veio, e com emails, números e códigos retirados da mensagem. Serve só para
                    corrigir a app e é apagado ao fim de {DIAS_DOS_ERROS_DA_APP} dias.
                  </li>
                </ul>
                A app <strong>não lê</strong> a localização do telemóvel, os contactos, o calendário
                nem o microfone, e não tem publicidade nem ferramentas de medição. A câmara e as
                fotografias só são usadas quando escolhe juntar uma imagem. O botão «Pôr no calendário
                do telemóvel» abre o Google Calendar com os dados desse trabalho, para os guardar na
                sua agenda se quiser.
                <br />
                <br />
                Além dos que estão na secção 5, estes dados passam por: <strong>Expo</strong> e{" "}
                <strong>Google (Firebase Cloud Messaging)</strong>, para entregar os avisos no
                telemóvel; <strong>Vercel</strong>, onde ficam guardadas as fotografias;{" "}
                <strong>Google Maps</strong>, para encontrar a morada da base;{" "}
                <strong>euPago</strong>, para gerar as referências{" "}
                {novo ? "da taxa da plataforma" : "das dívidas"} e, no MB WAY, o número
                para onde vai o pedido de pagamento; e <strong>Anthropic</strong>, quando um
                cliente pergunta pelas propostas no WhatsApp: a assistente lê o seu nome de
                parceiro, o valor e as condições da proposta.
                {novo
                  ? " O IBAN, o titular e o número MB WAY passam também ao cliente que o contratar (secção 5)."
                  : null}{" "}
                A base legal é a execução do acordo de parceria,
                as obrigações fiscais para a faturação e, nos avisos no telemóvel e no WhatsApp, o
                seu consentimento. Os dados ficam enquanto a conta existir; para a apagar, veja a
                secção seguinte.
              </>
            }
          />

          {/*
            APAGAR A CONTA — 19-10-2026. A Google Play pede uma página pública
            com os passos, o que se apaga e o que fica. O que se apaga é o da
            função que apaga a conta do profissional (db.ts) e do texto do
            ecrã da app (app-pro/src/app/conta/palavra-passe.tsx). As
            fotografias dos trabalhos não saem: ficam com o trabalho, que fica
            sem o nome dele. O email já estava prometido nos Termos (§12).
          */}
          <PolicySection
            id="apagar-conta"
            title="12. Apagar a conta de profissional"
            body={
              <>
                Pode apagar a sua conta de profissional da CLYON — a mesma da app CLYON Pro — quando
                quiser, sem custo, de três maneiras:
                <ul className="mt-3 list-disc space-y-1.5 pl-5">
                  <li>
                    <strong>Na app CLYON Pro:</strong> separador «Conta» › «Palavra-passe» › «Apagar a
                    conta», escreva ELIMINAR e confirme.
                  </li>
                  <li>
                    <strong>No site:</strong> entre no{" "}
                    <Link href="/profissionais/entrar" className="text-acao hover:underline">
                      painel do parceiro
                    </Link>
                    , abra «Palavra-passe» e carregue em «Apagar a conta».
                  </li>
                  <li>
                    <strong>Por email:</strong> peça-o para <strong>{BUSINESS_EMAIL}</strong>.
                    Respondemos no prazo de 30 dias.
                  </li>
                </ul>
                <strong>O que se apaga:</strong> nome, email, telefone, NIF, IBAN e titular, número
                MB WAY, morada fiscal, morada da base, número de registo de transportador e a prova
                desse registo, serviços, fotografias da viatura, palavra-passe e os identificadores dos avisos no
                telemóvel. Deixa de receber pedidos.
                <br />
                <br />
                <strong>O que fica:</strong> os trabalhos que já fez continuam no histórico dos
                clientes que o contrataram, sem o seu nome, com as fotografias e as notas que lhes
                juntou; e o registo do dinheiro desses trabalhos é guardado durante 10 anos, como a lei
                fiscal obriga (secção 6).
                <br />
                <br />
                {novo
                  ? "Se houver um valor em atraso por pagar à CLYON, dinheiro seu por receber ou um trabalho por confirmar"
                  : "Se houver dinheiro seu por pagar ou um trabalho por confirmar"}
                , o pedido é recusado e a
                conta fica suspensa — deixa de receber pedidos — até isso estar resolvido. A app e o
                painel dizem o que falta; depois, pode apagá-la.
              </>
            }
          />

          {/*
            A APP DOS CLIENTES — 01-11-2026, para a Google Play. Conferido no
            código de app-cliente/ e das rotas /api/cliente/*: a app abre sem
            conta; entra-se pelo link por email (preso ao código do aparelho,
            codigo-do-aparelho.ts) ou pelo Google (só nome e email,
            api/cliente/entrar); o convidado tem um código à parte e a sessão
            nunca passa os 30 dias do link (convidado.ts, pedido-do-link.ts);
            o rascunho e a última lista ficam num ficheiro da app e a morada
            no cofre (e na conta, com sessão) — tudo sai ao «Sair»
            (guardado.ts, morada-do-cliente.ts). O app.json bloqueia a
            localização e o RECORD_AUDIO; o vídeo é só da galeria.
          */}
          <PolicySection
            id="app-cliente"
            title="13. A app CLYON, para clientes"
            body={
              <>
                A app CLYON é a app dos clientes. Abre sem conta: ver os serviços, os valores de
                referência e a informação útil não pede dados nenhuns. A conta pede-se só para enviar
                um pedido, e é a mesma da área de cliente do site. Entra-se com um link de uso único
                enviado para o seu email, ou com a sua conta Google (neste caso, a Google dá-nos o seu
                nome e o seu email; não recebemos a sua palavra-passe). Além do que está nas secções
                anteriores, a app trata:
                <ul className="mt-3 list-disc space-y-1.5 pl-5">
                  <li>
                    <strong>Dados do pedido:</strong> o serviço, a descrição, a morada e as condições de
                    acesso, o dia que prefere, o seu nome, telefone e email e, se pedir fatura com NIF, o
                    NIF. São os mesmos dados do pedido feito no site (secção 2), e passam ao parceiro da
                    mesma maneira (secção 5).
                  </li>
                  <li>
                    <strong>Fotografias e vídeos</strong> que escolhe juntar ao pedido. A câmara e a
                    galeria só são usadas quando carrega em «Tirar fotografia», «Da galeria» ou «Juntar
                    um vídeo».
                  </li>
                  <li>
                    <strong>Mensagens à CLYON</strong> escritas num pedido, e as{" "}
                    <strong>avaliações</strong> que dá aos parceiros.
                  </li>
                  <li>
                    <strong>Pagamentos:</strong>{" "}
                    {novo ? (
                      <>
                        a forma que escolheu para pagar ao parceiro (transferência, MB WAY
                        ou dinheiro) e a fatura do parceiro (nos trabalhos contratados até{" "}
                        {CONTRATADOS_ATE_POR_EXTENSO}, as duas faturas do trabalho). Depois de contratar, a
                        app mostra-lhe o IBAN e o número MB WAY do parceiro, só para lhe
                        pagar. Nos trabalhos pagos à CLYON antes de {PAGAMENTO_AO_PARCEIRO_DESDE_POR_EXTENSO}:{" "}
                      </>
                    ) : null}
                    o método escolhido (MB WAY, Referência Multibanco ou,
                    nos trabalhos de {LIMITE_EM_EUROS} ou mais, transferência bancária) e, no MB WAY, o
                    número para onde vai o pedido de pagamento. A app não guarda cartões.
                  </li>
                  <li>
                    <strong>O que fica no telemóvel:</strong> o rascunho do pedido, a última lista dos
                    seus pedidos e a morada que escolheu no Início ficam guardados dentro da app (a
                    morada também na sua conta, se tiver entrado), e apagam-se quando carrega em
                    «Sair».
                  </li>
                  <li>
                    <strong>Código do aparelho:</strong> quando pede o link de entrada na app, ela cria
                    um código aleatório que fica só no cofre do telemóvel e manda-nos uma impressão
                    dele, para o link só abrir a sua conta neste telemóvel. Abrir um pedido pelo link
                    sem conta usa um código igual, à parte, e essa sessão dura no máximo 30 dias.
                  </li>
                  <li>
                    <strong>Avisos no telemóvel:</strong> se os autorizar, a app regista um
                    identificador do telemóvel para os avisos, que serve só para lhe mandar avisos dos
                    seus pedidos — por exemplo, que chegou uma proposta. Sai quando carrega em «Sair»
                    ou apaga a conta.
                  </li>
                  <li>
                    <strong>Erros da app:</strong> quando a app falha, envia-nos a versão, o ecrã, uma
                    mensagem curta do erro e a hora — sem a sua conta, o seu telemóvel ou o endereço de
                    onde veio, e com emails, números e códigos retirados da mensagem. Serve só para
                    corrigir a app e é apagado ao fim de {DIAS_DOS_ERROS_DA_APP} dias.
                  </li>
                  {/*
                    24-11-2026 (d106/d109/d108): o teste na Google Play, o link do convite
                    (percursoDoConviteDaApp, DIAS_DO_PERCURSO_DO_CONVITE_DA_APP), a contagem das
                    primeiras aberturas e o «Algo não funciona?» (d108, 90 dias). À letra do Jurídico.
                  */}
                  <li>
                    <strong>Teste na Google Play:</strong> se aceitar entrar no teste, o email da conta
                    Google que nos indicar é posto na lista de testadores da app na Google Play (Google),
                    só para lhe dar acesso à app de teste. Sai da lista quando o teste acabar ou quando
                    nos pedir.
                  </li>
                  <li>
                    <strong>O link do convite:</strong> se abrir o link do convite, registamos que o
                    abriu, se foi num Android, num iPhone ou num computador (não guardamos o endereço de
                    onde veio), o passo onde ficou e, se nos disser, porque não conseguiu. Serve só para
                    corrigir o convite e a app e é apagado ao fim de {DIAS_DO_PERCURSO_DO_CONVITE_DA_APP}{" "}
                    dias.
                  </li>
                  <li>
                    <strong>Contagem de instalações:</strong> na primeira vez que abre a app, ela
                    avisa-nos de que foi instalada, com a versão e a plataforma e sem nada que o
                    identifique a si ou ao seu telemóvel (não guardamos o endereço de onde veio).
                    Guardamos esta contagem {DIAS_QUE_SE_GUARDAM} dias.
                  </li>
                  <li>
                    <strong>«Algo não funciona?»:</strong> se nos escrever na Ajuda da app, recebemos o
                    que escreveu, onde aconteceu, a versão da app, o modelo e o sistema do telemóvel e,
                    se tiver entrado na conta, o email da conta. Serve só para corrigir a app e é
                    apagado ao fim de {DIAS_QUE_SE_GUARDAM} dias.
                  </li>
                </ul>
                A app <strong>não lê</strong> a localização do telemóvel (a morada é a que escreve ou
                escolhe na lista), os contactos, o calendário nem o microfone, e não tem publicidade
                nem ferramentas de medição de terceiros; a única contagem é a da primeira abertura,
                descrita acima.
                <br />
                <br />
                Além dos que estão na secção 5, estes dados passam por: <strong>Expo</strong> e{" "}
                <strong>Google (Firebase Cloud Messaging)</strong>, para entregar os avisos no
                telemóvel; <strong>Google</strong>, se escolher entrar com a conta Google;{" "}
                <strong>Vercel</strong>, onde ficam guardadas as fotografias e os vídeos;{" "}
                <strong>Google Maps</strong>, para encontrar a morada; e <strong>euPago</strong>,
                {novo ? <> nos trabalhos pagos à CLYON antes de {PAGAMENTO_AO_PARCEIRO_DESDE_POR_EXTENSO},</> : null} para
                gerar as referências e os pedidos MB WAY. A base legal é a execução do pedido que faz
                e, nos avisos no telemóvel, o seu consentimento. Os prazos são os da secção 6; para
                apagar a conta, veja a secção seguinte.
              </>
            }
          />

          {/*
            APAGAR A CONTA DE CLIENTE — 01-11-2026. A Play Console aponta para
            /privacidade#apagar-conta-cliente. O que se apaga é o de
            apagarContaDeCliente (db.ts): simulatorOrders e users anonimizados
            (o email baralhado), pushSubscriptions e avaliacoesAoCliente
            apagadas, sessoesClienteDesde, os eventos da agenda e as fotografias
            do Blob depois da transacção (api/users/me), as conversas. Na app:
            perfil.tsx, duas confirmações; no site: Segurança › «Apagar a minha
            conta» › ELIMINAR (ApagarContaModal.tsx).
          */}
          <PolicySection
            id="apagar-conta-cliente"
            title="14. Apagar a conta de cliente"
            body={
              <>
                Pode apagar a sua conta de cliente da CLYON — a mesma da app CLYON — quando quiser,
                sem custo, de três maneiras:
                <ul className="mt-3 list-disc space-y-1.5 pl-5">
                  <li>
                    <strong>Na app CLYON:</strong> separador «Perfil» › «Apagar a conta» (por baixo de
                    «Sair») e confirme duas vezes.
                  </li>
                  <li>
                    <strong>No site:</strong> entre na{" "}
                    <Link href="/conta" className="text-acao hover:underline">
                      sua conta
                    </Link>
                    , abra «Segurança», carregue em «Apagar a minha conta», escreva ELIMINAR e confirme.
                  </li>
                  <li>
                    <strong>Por email:</strong> peça-o para <strong>{BUSINESS_EMAIL}</strong>.
                    Respondemos no prazo de 30 dias.
                  </li>
                </ul>
                <strong>O que se apaga:</strong> o nome, o email, o telefone, as moradas, o NIF e os
                dados de faturação da conta; nos seus pedidos, o nome, o telefone, o email, o NIF, a
                morada, o andar, a descrição, as fotografias e os vídeos, as conversas e o histórico;
                os eventos dos seus pedidos na agenda; os identificadores dos avisos no telemóvel; e as
                avaliações que os parceiros lhe deram. As sessões abertas noutros telemóveis terminam.
                <br />
                <br />
                <strong>O que fica:</strong> os pedidos ficam sem os seus dados, e o registo do
                dinheiro dos trabalhos pagos é guardado durante 10 anos, como a lei fiscal obriga
                (secção 6).
                <br />
                <br />
                Se tiver um trabalho contratado por confirmar, o pedido é recusado até ele estar
                confirmado; a app e o site dizem-lhe o que falta.
              </>
            }
          />
        </div>
      </section>
    </div>
  );
}

function PolicySection({
  id,
  title,
  body,
}: {
  id: string;
  title: string;
  body: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-24 rounded-[28px] border border-cyan-100 bg-white p-7 shadow-[0_20px_50px_-38px_rgba(14,116,144,0.16)]"
    >
      <h2 className="text-2xl font-bold text-slate-950">{title}</h2>
      <div className="mt-4 text-base leading-8 text-slate-600">{body}</div>
    </section>
  );
}
