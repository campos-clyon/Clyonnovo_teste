"use client";

import { useState } from "react";
import { Clock3, Mail, MapPin, MessageCircle, Phone, CheckCircle2 } from "lucide-react";
import {
  trackLeadFormSubmit, trackWhatsAppClick, trackPhoneCall, trackEmailClick,
} from "@/lib/analytics";
import { contarPedidoNoGoogleAds } from "@/lib/conversao-do-anuncio";
import { origemDaVisita } from "@/lib/origem-da-visita";
import { PRAZO_DE_RESPOSTA } from "@/lib/seo-data";
import { ATENDIMENTO_CURTO } from "@/lib/horario-de-atendimento";
import { MORADA_DA_CLYON } from "@/lib/identificacao-legal";
import { problemaDoTelefone } from "@/lib/telefone-do-cliente";
import { TELEFONE_DA_CLYON, TELEFONE_DA_CLYON_LEGIVEL, TEL_DA_CLYON, WHATSAPP_DA_CLYON } from "@/lib/telefone-da-clyon";
import { SERVICOS_PUBLICOS } from "@/lib/service-categories";

export default function ContactosClient() {
  // O tipo de serviço entra aqui porque sem ele TODOS os pedidos deste
  // formulário chegavam ao painel como "Outro", e alguém tinha de telefonar
  // só para saber do que se tratava.
  const [form, setForm] = useState({ nome: "", telemovel: "", email: "", morada: "", servico: "" });
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  /** O que está errado no telemóvel — dito por baixo do próprio campo. */
  const [erroTelemovel, setErroTelemovel] = useState("");
  /** O que o servidor devolveu ao gravar: o número do pedido e para onde vai o link. */
  const [enviado, setEnviado] = useState<{ id: number | null; emailDoLink: string | null } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    // A mesma regra da rota, antes de enviar: "abc" passava como telemóvel.
    const problema = problemaDoTelefone(form.telemovel);
    setErroTelemovel(problema ?? "");
    if (problema) {
      document.getElementById("telemovel")?.focus();
      return;
    }

    setStatus("loading");

    try {
      const res = await fetch("/api/simulador/pedido", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order: {
            serviceType: form.servico || "outro",
            origemPedido: "formulario_contactos",
            description: `Contacto direto via página de contactos. Morada: ${form.morada}`,
            address: { formattedAddress: form.morada },
            receiver: {
              name: form.nome,
              phone: form.telemovel,
              email: form.email,
            },
            // De onde veio a visita (14-10-2026).
            origemDaVisita: origemDaVisita() ?? undefined,
          },
          estimate: null,
          chatHistory: null,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data?.campo === "telefone" && data?.error) {
          setErroTelemovel(data.error);
          setStatus("idle");
          return;
        }
        throw new Error(data?.error || "Não foi possível enviar o pedido. Tente novamente.");
      }

      // Sem isto, o pedido entra mas o canal não fica registado: o painel
      // mostrava "Forms 0" com formulários a chegar todos os dias.
      trackLeadFormSubmit("contactos", form.servico || "outro");
      contarPedidoNoGoogleAds(Number(data?.id));
      setEnviado({
        id: Number(data?.id) > 0 ? Number(data.id) : null,
        emailDoLink: typeof data?.emailDoLink === "string" ? data.emailDoLink : null,
      });
      setStatus("success");
      setForm({ nome: "", telemovel: "", email: "", morada: "", servico: "" });
    } catch (err) {
      setStatus("error");
      setErrorMsg(err instanceof Error ? err.message : "Erro inesperado.");
    }
  };

  const field = (
    id: keyof typeof form,
    label: string,
    type = "text",
    placeholder = "",
    erro = "",
    obrigatorio = true,
  ) => (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-slate-700">
        {label}
      </label>
      <input
        id={id}
        type={type}
        required={obrigatorio}
        value={form[id]}
        onChange={(e) => {
          setForm((f) => ({ ...f, [id]: e.target.value }));
          if (id === "telemovel" && erroTelemovel) setErroTelemovel("");
        }}
        placeholder={placeholder}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? `${id}-erro` : undefined}
        className={`h-10 w-full rounded-xl border bg-white px-3.5 text-sm text-slate-900 outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20 ${
          erro ? "border-red-400" : "border-slate-200"
        }`}
      />
      {erro && (
        <p id={`${id}-erro`} role="alert" className="mt-1 text-xs font-medium text-red-600">
          {erro}
        </p>
      )}
    </div>
  );

  /*
   * So os canais e o formulario — a parte que precisa de correr no browser.
   *
   * O involucro, o titulo e todo o texto passaram para a page.tsx, que corre
   * no servidor. Ficavam aqui dois problemas: um SEGUNDO <h1> na mesma pagina
   * (o Google escolhe um e o outro dilui), e um `min-h-screen` com padding
   * proprio dentro de outro, que empurrava a pagina inteira para baixo.
   */
  return (
    <div className="grid gap-6 lg:grid-cols-2">

          {/* Contacto direto */}
          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-tinta">Contacto direto</h2>
            <ul className="mt-5 space-y-4">
              <li className="flex items-start gap-3">
                <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-acao">
                  <Phone className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-acao">Telefone</p>
                  <a
                    href={TEL_DA_CLYON}
                    onClick={() => trackPhoneCall("contactos_lista", TELEFONE_DA_CLYON)}
                    className="text-sm font-bold text-slate-900 hover:text-acao-hover"
                  >
                    {TELEFONE_DA_CLYON_LEGIVEL}
                  </a>
                  <p className="text-xs text-tinta-fraca">Pedidos rápidos e marcações</p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-acao">
                  <Mail className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-acao">Email</p>
                  <a
                    href="mailto:geral@clyon.pt"
                    onClick={() => trackEmailClick("contactos_lista", "geral@clyon.pt")}
                    className="text-sm font-bold text-slate-900 hover:text-acao-hover"
                  >
                    geral@clyon.pt
                  </a>
                  <p className="text-xs text-tinta-fraca">Pedidos detalhados e dúvidas</p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-acao">
                  <MapPin className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-acao">Morada</p>
                  <p className="text-sm text-slate-700">
                    {MORADA_DA_CLYON.rua}, {MORADA_DA_CLYON.localidade} · {MORADA_DA_CLYON.codigoPostal}{" "}
                    {MORADA_DA_CLYON.concelho}
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-acao">
                  <Clock3 className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-acao">Horário</p>
                  <p className="text-sm text-slate-700">{ATENDIMENTO_CURTO}</p>
                  <p className="text-xs text-tinta-fraca">Domingo: por mensagem</p>
                </div>
              </li>
            </ul>

            <div className="mt-6 flex gap-3">
              <a
                href={TEL_DA_CLYON}
                onClick={() => trackPhoneCall("contactos_botao", TELEFONE_DA_CLYON)}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-acao py-2.5 text-sm font-semibold text-white transition hover:bg-acao-hover"
              >
                <Phone className="h-4 w-4" />
                Ligar
              </a>
              <a
                href={`${WHATSAPP_DA_CLYON}?text=Ol%C3%A1!%20Gostava%20de%20pedir%20um%20or%C3%A7amento%20%C3%A0%20CLYON.`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackWhatsAppClick("contactos_botao", "orcamento")}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#25D366] py-2.5 text-sm font-semibold text-whatsapp-tinta transition hover:bg-[#1ebe5d]"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp
              </a>
            </div>
          </div>

          {/* Formulário */}
          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
            {status === "success" ? (
              <div className="flex h-full flex-col items-center justify-center gap-4 py-8 text-center">
                <CheckCircle2 className="h-12 w-12 text-cyan-500" />
                <h2 className="text-lg font-bold text-tinta">Pedido recebido!</h2>
                {/*
                  Dizia "O profissional entra em contacto em breve" — e nenhum
                  profissional recebe o contacto do cliente antes de ser
                  escolhido. Este formulário cria um pedido (api/simulador/
                  pedido): a CLYON confere-o e envia-o aos profissionais da
                  zona, e as propostas chegam pelo link do email.
                */}
                <p className="text-sm text-slate-500">
                  A CLYON confere o pedido e envia-o aos parceiros da sua zona. As propostas
                  chegam em menos de {PRAZO_DE_RESPOSTA.porExtenso}
                  {enviado?.emailDoLink ? (
                    <>
                      , pela ligação que segue por email para{" "}
                      <strong className="text-slate-700">{enviado.emailDoLink}</strong>.
                    </>
                  ) : (
                    <>, por WhatsApp ou telefone.</>
                  )}
                </p>
                {enviado?.id && (
                  <p className="text-xs text-slate-500">
                    Guarde o número do pedido: <strong className="text-slate-700">#{enviado.id}</strong>
                  </p>
                )}
                <button
                  onClick={() => setStatus("idle")}
                  className="mt-2 rounded-xl bg-acao px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-acao-hover"
                >
                  Novo pedido
                </button>
              </div>
            ) : (
              <>
                <h2 className="text-base font-bold text-tinta">Enviar pedido</h2>
                <p className="mt-1 text-xs text-tinta-fraca">
                  Preencha os dados — os parceiros da sua zona respondem em menos de{" "}
                  {PRAZO_DE_RESPOSTA.porExtenso}.
                </p>
                <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
                  {field("nome", "Nome completo", "text", "Ana Silva")}
                  {field("telemovel", "Telemóvel", "tel", "+351 9xx xxx xxx", erroTelemovel)}
                  {/* Opcional desde 14-10-2026 (auditoria): a equipa responde pelo
                      telemóvel; o email só serve para lhe mandar o link do pedido. */}
                  {field("email", "Email (opcional)", "email", "ana@exemplo.com", "", false)}
                  {field("morada", "Morada do serviço", "text", "Rua ..., Lisboa")}

                  <div>
                    <label htmlFor="servico" className="mb-1 block text-xs font-semibold text-slate-700">
                      Tipo de serviço
                    </label>
                    <select
                      id="servico"
                      required
                      value={form.servico}
                      onChange={(e) => setForm((f) => ({ ...f, servico: e.target.value }))}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20"
                    >
                      <option value="">Escolha o serviço…</option>
                      {/* A lista única dos serviços (29-10-2026). */}
                      {SERVICOS_PUBLICOS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {status === "error" && (
                    <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-600">
                      {errorMsg}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={status === "loading"}
                    className="mt-1 inline-flex h-10 w-full items-center justify-center rounded-xl bg-acao text-sm font-semibold text-white shadow-sm transition hover:bg-acao-hover disabled:opacity-60"
                  >
                    {status === "loading" ? "A enviar…" : "Enviar pedido"}
                  </button>
                </form>
              </>
            )}
      </div>
    </div>
  );
}
