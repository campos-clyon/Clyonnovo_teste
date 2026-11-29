"use client";

import { useState } from "react";
import Link from "next/link";
import { FileDown, Loader2, Mail, MessageCircle } from "lucide-react";
import { CAMINHO_DOS_PASSOS, WHATSAPP_DA_AJUDA } from "@/lib/passos-da-app-pro";

/**
 * Os botões para os passos nunca se perderem (d156): guardar em PDF (a página
 * impressa — no Android, «Guardar como PDF»), mandar para o email da conta
 * (só quando ele carrega; o email é o da sessão, nunca escrito aqui) e pedir
 * ajuda pelo WhatsApp da CLYON. No fim da página, só o WhatsApp.
 */

const BOTAO =
  "flex min-h-[60px] w-full cursor-pointer items-center justify-center gap-3 rounded-2xl border-2 border-slate-300 bg-white px-5 text-center text-lg font-bold text-slate-900 transition active:bg-slate-100 disabled:opacity-60";

const ENTRAR = `/profissionais/entrar?destino=${encodeURIComponent(CAMINHO_DOS_PASSOS)}`;

type Estado = "parado" | "a-enviar" | "enviado" | "sem-sessao" | "erro";

export default function BotoesDosPassos({ noFim = false }: { noFim?: boolean }) {
  const [estado, setEstado] = useState<Estado>("parado");
  const [erro, setErro] = useState("");

  async function enviar() {
    setEstado("a-enviar");
    setErro("");
    try {
      const r = await fetch("/api/profissionais/passos-da-app", { method: "POST", credentials: "include" });
      if (r.status === 401) {
        setEstado("sem-sessao");
        return;
      }
      const d = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (r.ok && d.ok) {
        setEstado("enviado");
        return;
      }
      setErro(d.error || "Não conseguimos enviar agora. Tente daqui a pouco, ou peça-nos ajuda pelo WhatsApp.");
      setEstado("erro");
    } catch {
      setErro("Não conseguimos enviar agora. Tente daqui a pouco, ou peça-nos ajuda pelo WhatsApp.");
      setEstado("erro");
    }
  }

  const whatsapp = (
    <a href={WHATSAPP_DA_AJUDA} target="_blank" rel="noopener noreferrer" className={BOTAO}>
      <MessageCircle className="h-6 w-6 shrink-0 text-acao" aria-hidden="true" />
      Pedir ajuda pelo WhatsApp
    </a>
  );

  if (noFim) return <div className="mt-8 print:hidden">{whatsapp}</div>;

  return (
    <div className="mt-6 space-y-3 print:hidden">
      <button type="button" onClick={() => window.print()} className={BOTAO}>
        <FileDown className="h-6 w-6 shrink-0 text-acao" aria-hidden="true" />
        Guardar estes passos (PDF)
      </button>
      <p className="px-1 text-base leading-relaxed text-slate-600">
        No telemóvel, escolha «Guardar como PDF» e carregue no botão de guardar.
      </p>

      <button type="button" onClick={enviar} disabled={estado === "a-enviar"} className={BOTAO}>
        {estado === "a-enviar" ? (
          <Loader2 className="h-6 w-6 shrink-0 animate-spin text-acao" aria-hidden="true" />
        ) : (
          <Mail className="h-6 w-6 shrink-0 text-acao" aria-hidden="true" />
        )}
        Enviar estes passos para o meu email
      </button>
      <div aria-live="polite">
        {estado === "enviado" && (
          <p className="px-1 text-base leading-relaxed text-slate-700">
            Enviámos os passos para o email da sua conta. Veja também na pasta de spam.
          </p>
        )}
        {estado === "sem-sessao" && (
          <p className="px-1 text-base leading-relaxed text-slate-700">
            Para enviarmos para o seu email, entre primeiro na sua conta.{" "}
            <Link href={ENTRAR} className="font-semibold text-acao underline underline-offset-2">
              Entrar
            </Link>
          </p>
        )}
        {estado === "erro" && <p className="px-1 text-base leading-relaxed text-red-700">{erro}</p>}
      </div>

      {whatsapp}
    </div>
  );
}
