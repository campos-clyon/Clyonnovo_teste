import type { Metadata } from "next";
import Link from "next/link";
import { Camera, HandCoins, Lock, MapPin } from "lucide-react";
import { PROMESSA } from "@/lib/pagamento-na-plataforma";
import { taxasActuais } from "@/lib/db";
import { A_TAXA_PARA_CANDIDATOS, comoRecebe, comissaoEmPalavras } from "@/lib/como-funciona-para-o-profissional";
import { TAXA_DAS_MUDANCAS_PARA_CANDIDATOS } from "@/lib/taxas-plataforma";
import { promessaGeral } from "@/lib/pagamento-na-plataforma";
import { agoraDoModelo } from "@/lib/relogio-do-modelo";
import { modeloDeHoje } from "@/lib/iva-incluido";
import {
  A_TAXA_E_O_IVA_DELA_PASSAM_A_CLYON,
  FICA_CONSIGO,
  SO_A_TAXA_PASSA_A_CLYON_SEM_IVA,
  faturaUnicaEmVigor,
  fraseDoQueFicaEPassa,
  novoModeloEmVigor,
} from "@/lib/novo-modelo";
import ProfissionaisComPagina from "@/components/ProfissionaisComPagina";

export const metadata: Metadata = {
  title: "Receba Pedidos na Sua Zona — Para Profissionais",
  description: PROMESSA.metaDosProfissionais,
  alternates: { canonical: "https://clyon.pt/profissionais" },
};

export const revalidate = 3600;

/**
 * A página de quem vai trabalhar.
 *
 * O que ela tem de responder, por esta ordem, é o que um profissional pergunta
 * antes de se inscrever: o que me chega, quanto recebo, e quando recebo. Só
 * depois é que faz sentido pedir-lhe os dados.
 *
 * Sobre as percentagens: dizê-las na página em vez de as esconder no registo é
 * deliberado. Quem descobre a comissão depois de se inscrever sente-se
 * enganado, e um profissional que se sente enganado não volta — e conta aos
 * outros.
 */

const O_QUE_RECEBE = [
  {
    icon: Camera,
    title: "Pedidos com fotografias",
    description:
      "Vê o trabalho antes de responder. Com fotografias dá um valor a sério, em vez de um palpite que depois não se aguenta à porta do cliente.",
  },
  {
    icon: MapPin,
    title: "Só o que lhe serve",
    description:
      "Categorias que faz, dentro do raio que indicou. Não lhe mandamos o resto — ao terceiro email irrelevante cancelava a subscrição e perdia os que interessavam.",
  },
  {
    icon: HandCoins,
    title: "Sabe o que recebe",
    description:
      "O valor aparece líquido, já com a taxa da plataforma descontada. Sem contas para fazer e sem surpresas no fim.",
  },
  {
    icon: Lock,
    title: PROMESSA.recrutamentoTitulo,
    description: PROMESSA.recrutamentoCorpo,
  },
];

/**
 * O LÍQUIDO NO MODELO DE 15-11 — d65. O cliente paga-lhe a ele: o valor não
 * chega «já com a taxa descontada» — fica com ele, e a taxa e o IVA dela passam
 * à CLYON. d4 (18-11-2026): a frase única de `novo-modelo.ts`.
 */
const O_LIQUIDO_NO_NOVO_MODELO =
  `O valor aparece líquido: o cliente paga-lhe, ${FICA_CONSIGO} esse valor e ${A_TAXA_E_O_IVA_DELA_PASSAM_A_CLYON}. Sem contas para fazer e sem surpresas no fim.`;
/** d163: nos contratados a partir de 16-12-2026, só a taxa passa à CLYON, sem IVA. */
const O_LIQUIDO_NA_FATURA_UNICA =
  `O valor aparece líquido: o cliente paga-lhe, ${FICA_CONSIGO} esse valor e ${SO_A_TAXA_PASSA_A_CLYON_SEM_IVA}. Sem contas para fazer e sem surpresas no fim.`;
const notaDoRecebeNoNovoModelo = (agora: Date) => fraseDoQueFicaEPassa(faturaUnicaEmVigor(agora), true);

/** Pela data (d10): desde 15-11-2026 o cliente paga ao parceiro. */
const oQueRecebe = (agora: Date) =>
  O_QUE_RECEBE.map((v) =>
    v.description === PROMESSA.recrutamentoCorpo
      ? { ...v, description: promessaGeral(agora).recrutamentoCorpo }
      : v.icon === HandCoins && novoModeloEmVigor(agora)
        ? { ...v, description: faturaUnicaEmVigor(agora) ? O_LIQUIDO_NA_FATURA_UNICA : O_LIQUIDO_NO_NOVO_MODELO }
        : v,
  );

export default async function ProfissionaisPage() {
  /*
   * As taxas EM VIGOR, e não as de origem — 30-09-2026. O quadro dizia
   * «combina 200 €, recebe 188 €», com os 6 % de antes; desde 29-09-2026 a
   * CLYON fica com 11 % do que o cliente paga, e só as taxas gravadas no
   * backoffice o sabem. Sem base, `taxasActuais` devolve as de origem.
   */
  const exemplo = comissaoEmPalavras(await taxasActuais(), modeloDeHoje(), agoraDoModelo());

  return (
    <div className="min-h-screen bg-white">
      {/* ── Hero ──────────────────────────────────────────────────────── */}
      <section className="sob-o-menu bg-gradient-to-br from-cyan-50 via-white to-blue-50 pb-12 sm:pb-16">
        <div className="mx-auto max-w-3xl px-4 pt-12 text-center sm:px-6 sm:pt-16">
          <h1 className="text-3xl font-bold leading-tight tracking-tight text-[#0B1929] sm:text-4xl lg:text-5xl">
            Receba pedidos da sua zona
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Sem investir em publicidade e sem comprar contactos. O cliente descreve o
            trabalho com fotografias e diz quanto quer pagar — e é só responder com
            um valor.
          </p>
          <p className="mt-5 text-sm text-slate-500">
            Já se inscreveu?{" "}
            <Link
              href="/profissionais/entrar"
              className="font-semibold text-cyan-600 hover:underline"
            >
              Entrar no painel
            </Link>
          </p>
        </div>
      </section>

      {/* ── O que recebe ──────────────────────────────────────────────── */}
      <section className="py-10 sm:py-14">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-2">
            {oQueRecebe(agoraDoModelo()).map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-[#E2EEF3] bg-white p-5 shadow-sm"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-50">
                  <item.icon className="h-5 w-5 text-cyan-600" aria-hidden="true" />
                </div>
                <h2 className="mt-3 text-base font-bold text-[#0B1929]">{item.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Quanto custa ──────────────────────────────────────────────── */}
      <section className="bg-[#F4F8FB] py-10 sm:py-14">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h2 className="text-center text-2xl font-bold text-[#0B1929] sm:text-3xl">
            Quanto custa
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-sm text-slate-600 sm:text-base">
            Inscrever-se é gratuito. Não se paga por contacto nem por proposta — só há
            taxa da plataforma quando fecha um trabalho.
          </p>

          <div className="mt-6 overflow-hidden rounded-2xl border border-[#E2EEF3] bg-white">
            {/*
              Três números, e não dois: desde 29-09-2026 o cliente vê a
              proposta já com a taxa, e é bom o profissional saber que número
              o cliente tem à frente. Calculados das taxas em vigor, e não
              escritos à mão: quando as taxas mudaram (07-09-2026) este quadro
              ficou a dizer 190 € a quem ia receber 188 €.
            */}
            <div className="grid gap-px bg-[#E2EEF3] sm:grid-cols-3">
              <div className="bg-white px-6 py-6 text-center">
                <div className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                  Propõe
                </div>
                <div className="mt-1.5 text-3xl font-bold text-[#0B1929]">{exemplo.proposta}</div>
              </div>
              <div className="bg-white px-6 py-6 text-center">
                <div className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                  O cliente vê
                </div>
                <div className="mt-1.5 text-3xl font-bold text-[#0B1929]">{exemplo.cliente}</div>
                <p className="mt-1 text-xs text-slate-500">{exemplo.notaDoCliente}</p>

              </div>
              <div className="bg-white px-6 py-6 text-center">
                <div className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                  Recebe
                </div>
                <div className="mt-1.5 text-3xl font-bold text-emerald-600">{exemplo.recebe}</div>
                <p className="mt-1 text-xs text-slate-500">
                  {novoModeloEmVigor(agoraDoModelo()) ? notaDoRecebeNoNovoModelo(agoraDoModelo()) : "Já com a taxa da plataforma descontada"}
                </p>
              </div>
            </div>
            {/*
              Dizia "a fatura do serviço é sua, e o IVA depende do seu regime —
              a CLYON fatura apenas a comissão dela". A factura ao cliente é da
              parceira desde 22-09-2026; e o documento que o profissional passa
              à CLYON não se diz aqui, porque não está decidido (30-09-2026).
            */}
            <div className="border-t border-[#E2EEF3] bg-[#F4F8FB] px-6 py-4 text-left">
              <p className="text-xs leading-relaxed text-slate-600">{A_TAXA_PARA_CANDIDATOS}</p>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{TAXA_DAS_MUDANCAS_PARA_CANDIDATOS}</p>
              <ul className="mt-3 space-y-1.5">
                {comoRecebe(agoraDoModelo()).map((c) => (
                  <li key={c.forma} className="text-xs leading-relaxed text-slate-500">
                    <strong className="font-semibold text-slate-700">{c.forma}:</strong> {c.texto}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ── Como se entra ─────────────────────────────────────────────── */}
      <section className="py-10 sm:py-14">
        <div className="mx-auto max-w-2xl px-4 sm:px-6">
          {/*
            «ENTRA-SE POR CONVITE» EM CIMA DE UM BOTÃO QUE ABRE UM FORMULÁRIO.

            "Se ele preencheu um formulário, ele não é um convidado — ele está
            a candidatar-se." — 12-09-2026. O mesmo desencontro do
            /quero-ser-parceiro, um passo antes: o título prometia um convite e
            o botão levava a uma candidatura.

            O que filtra não é o convite: é não haver inscrição automática e
            haver uma pessoa a ler cada candidatura. Isso é verdade — e diz-se
            sem pedir a ninguém que espere por um convite que não vai chegar.
          */}
          <h2 className="text-2xl font-bold text-[#0B1929] sm:text-3xl">
            Não há inscrição automática
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Deixe a candidatura em dois minutos. É uma pessoa que a lê e, se avançar,
            recebe por email a ligação para escolher a palavra-passe e entrar. Os dados de
            faturação preenche-os já lá dentro, e avisamo-lo quando a conta ficar ativa.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-slate-500">
            É de propósito: assim cada profissional na plataforma é alguém com quem já
            falámos — e é isso que permite dizer ao cliente que quem lhe aparece foi
            aprovado.
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/quero-ser-parceiro"
              className="flex min-h-[52px] flex-1 items-center justify-center rounded-xl bg-acao px-6 text-base font-bold text-white transition hover:bg-acao-hover"
            >
              Quero candidatar-me
            </Link>
            <Link
              href="/profissionais/entrar"
              className="flex min-h-[52px] flex-1 items-center justify-center rounded-xl border-2 border-slate-200 px-6 text-base font-semibold text-slate-700 transition hover:border-slate-300"
            >
              Já tenho conta
            </Link>
          </div>
        </div>
      </section>

      {/*
        QUEM JÁ CÁ ESTÁ — prova para quem está a pensar candidatar-se, e o
        link interno de que as páginas deles precisavam.

        Serve as duas coisas ao mesmo tempo, e por isso vive aqui e não numa
        página nova: um transportador que está a decidir quer ver quem já
        trabalha connosco, e «tem uma página sua, que aparece no Google» deixa
        de ser uma promessa quando ele pode abrir as dos outros.
      */}
      <ProfissionaisComPagina
        titulo="Quem já trabalha na CLYON"
        descricao="Cada profissional aprovado tem uma página sua, que cresce sozinha com as avaliações dos trabalhos que faz. A sua também, assim que fechar o primeiro."
        fundo="bg-slate-50"
        limite={9}
      />
    </div>
  );
}
