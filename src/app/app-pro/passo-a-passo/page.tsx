import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, Download, LogIn, Mail, Smartphone, UserCheck, type LucideIcon } from "lucide-react";
import {
  ABERTURA_DOS_PASSOS,
  NAO_DISPONIVEL_NO_PAIS,
  NO_IPHONE,
  PASSOS_DA_APP_PRO,
} from "@/lib/passos-da-app-pro";
import BotoesDosPassos from "./BotoesDosPassos";

/**
 * /app-pro/passo-a-passo — COMO INSTALAR A APP CLYON PRO (d156, 29-11-2026).
 *
 * Para os parceiros que ainda usam o painel do site: a janela do painel e a
 * ligação «Como instalar a app» trazem-nos aqui. Muitos têm 50–70 anos e nunca
 * instalaram uma app fora da loja: letra grande, um passo por bloco, frases
 * curtas, um desenho simples por passo (sem capturas com dados de ninguém).
 *
 * Para não se perderem ao saírem para a Play: o botão do passo 3 abre a Play
 * noutra aba (esta fica atrás), e podem guardar os passos em PDF (a própria
 * página, impressa), mandá-los para o email da conta ou pedir ajuda pelo
 * WhatsApp. Os passos vêm de `passos-da-app-pro.ts` — o mesmo texto do email.
 *
 * Sem cabeçalho nem rodapé do site (BARE_ROUTES apanha /app-pro/…), e fora do
 * Google: é um passo de quem já é parceiro.
 */

export const metadata: Metadata = {
  title: { absolute: "Como instalar a app CLYON Pro — CLYON" },
  description: "Os passos, um a um, para instalar a app CLYON Pro no telemóvel Android.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/app-pro/passo-a-passo" },
};

const DESENHOS: LucideIcon[] = [Smartphone, Mail, UserCheck, Download, LogIn];

export default function PassoAPassoDaAppPro() {
  return (
    <div className="min-h-[100dvh] bg-white text-slate-900">
      <main className="mx-auto w-full max-w-xl px-4 pb-16 pt-6 sm:pt-10">
        <Link
          href="/profissionais/painel"
          className="inline-flex min-h-[48px] items-center text-base font-semibold text-acao underline underline-offset-2 print:hidden"
        >
          Voltar ao painel
        </Link>

        <h1 className="mt-4 text-3xl font-bold leading-tight">Como instalar a app CLYON Pro</h1>
        <p className="mt-3 text-lg leading-relaxed text-slate-700">{ABERTURA_DOS_PASSOS}</p>

        <BotoesDosPassos />

        <ol className="mt-8 space-y-5">
          {PASSOS_DA_APP_PRO.map((p, i) => {
            const Desenho = DESENHOS[i] ?? Smartphone;
            return (
              <li key={p.titulo} className="break-inside-avoid rounded-2xl border-2 border-slate-200 p-5">
                <div className="flex items-center gap-4">
                  <span
                    aria-hidden="true"
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-acao text-acao"
                  >
                    <Desenho className="h-7 w-7" />
                  </span>
                  <h2 className="text-2xl font-bold leading-tight">
                    <span className="block text-base font-semibold text-slate-500">Passo {i + 1}</span>
                    {p.titulo}
                  </h2>
                </div>
                <div className="mt-4 space-y-3">
                  {p.frases.map((f) => (
                    <p key={f} className="text-lg leading-relaxed text-slate-700">
                      {f}
                    </p>
                  ))}
                </div>
                {p.botao &&
                  (p.botao.foraDoSite ? (
                    <a
                      href={p.botao.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-5 flex min-h-[60px] items-center justify-center rounded-2xl bg-acao px-5 text-center text-lg font-bold text-white transition hover:bg-acao-hover print:hidden"
                    >
                      {p.botao.rotulo}
                    </a>
                  ) : (
                    <Link
                      href={p.botao.href}
                      className="mt-5 flex min-h-[60px] items-center justify-center rounded-2xl border-2 border-slate-300 px-5 text-center text-lg font-bold text-slate-900 transition active:bg-slate-100 print:hidden"
                    >
                      {p.botao.rotulo}
                    </Link>
                  ))}
                {p.botao?.foraDoSite && (
                  <p className="mt-4 hidden break-all text-base text-slate-700 print:block">{p.botao.href}</p>
                )}
              </li>
            );
          })}
        </ol>

        <section className="mt-5 break-inside-avoid rounded-2xl border-2 border-amber-300 bg-amber-50 p-5">
          <div className="flex items-center gap-4">
            <span
              aria-hidden="true"
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-amber-500 text-amber-700"
            >
              <AlertTriangle className="h-7 w-7" />
            </span>
            <h2 className="text-xl font-bold leading-tight">{NAO_DISPONIVEL_NO_PAIS.titulo}</h2>
          </div>
          <div className="mt-4 space-y-3">
            {NAO_DISPONIVEL_NO_PAIS.frases.map((f) => (
              <p key={f} className="text-lg leading-relaxed text-slate-800">
                {f}
              </p>
            ))}
          </div>
        </section>

        <BotoesDosPassos noFim />

        <p className="mt-8 text-base leading-relaxed text-slate-600">
          <strong className="font-semibold text-slate-800">Tem iPhone?</strong> {NO_IPHONE}
        </p>
      </main>
    </div>
  );
}
