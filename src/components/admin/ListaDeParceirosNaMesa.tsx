"use client";

import { useCallback, useState } from "react";
import { Loader2, Send, Users } from "lucide-react";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { linkDeWhatsApp } from "@/lib/link-de-whatsapp";
import { horasEscritas } from "@/lib/tabela-das-mudancas";

const minimoEmTexto = (h: number) => `mínimo ${horasEscritas(h)} ${h === 1 ? "hora" : "horas"}`;

/**
 * A LISTA DE PARCEIROS DE UMA MUDANÇA, NA MESA E NO «REGISTAR PEDIDO» — d157
 * (CEO e dono, 29-11-2026). O 3.º caminho de uma mudança, ao lado da
 * «Negociação» e do «Trabalho CLYON»: o cliente recebe no WhatsApp os
 * parceiros da zona com os preços que cada um gravou, e escolhe.
 *
 * Fechado é só um botão (a lista faz-se ao abrir, não para cada cartão). Aberto
 * mostra a lista que vai sair (ou porque não há), e os botões:
 *   · «Enviar lista ao cliente» — pelo WhatsApp da CLYON;
 *   · «Enviar orçamento» — do seu telemóvel (abre o WhatsApp com o texto);
 *   · «Passar a lista de parceiros» — num pedido em negociação ou Trabalho CLYON;
 *   · «Mandar escolher outro da lista» — o escolhido não confirmou em 3 h, ou disse que não.
 */

type Linha = { n: number; nome: string; hora2Texto: string; hora3Texto: string | null; minimoHoras: number; kmTexto: string | null; kmIncluidos: number };
type Estado = {
  disponivel: boolean;
  porque: string | null;
  previa: string | null;
  linhas: Linha[];
  contratado: string | null;
  precisaDePassar: boolean;
  vivas: number;
  trabalhoClyon: boolean;
  ultima: null | {
    enviadaEm: string;
    validaAte: string;
    valida: boolean;
    origem: string;
    operador: string | null;
    escolhido: string | null;
    escolhidoN: number | null;
    estadoDoEscolhido: string | null;
    podeMandarOutro: boolean;
  };
};

const quando = (iso: string) =>
  new Date(iso).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon", dateStyle: "short", timeStyle: "short" });

export function ListaDeParceirosNaMesa({
  pedidoId,
  telefone,
  rotulo = "Lista de parceiros",
  onMudou,
}: {
  pedidoId: number;
  telefone: string | null;
  /** «Lista de parceiros» no registo; «Passar a lista de parceiros» num pedido já noutro caminho. */
  rotulo?: string;
  onMudou?: () => void;
}) {
  const { token } = useAdminAuth();
  const [aberto, setAberto] = useState(false);
  const [estado, setEstado] = useState<Estado | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState("");
  const [feito, setFeito] = useState("");

  const ler = useCallback(async () => {
    if (!token) return;
    setOcupado("ler");
    setErro("");
    try {
      const r = await fetch(`/api/admin/lista-de-parceiros?pedidoId=${pedidoId}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) setErro(d.error ?? "Não foi possível ler a lista.");
      else setEstado(d as Estado);
    } catch {
      setErro("Erro de rede.");
    } finally {
      setOcupado(null);
    }
  }, [token, pedidoId]);

  async function agir(accao: "enviar_pela_clyon" | "passar" | "escolher_outro") {
    if (!token) return;
    const perguntas: Record<typeof accao, string> = {
      enviar_pela_clyon: `Enviar a lista de parceiros do #${pedidoId} ao cliente, pelo WhatsApp da CLYON?`,
      passar: `Passar o #${pedidoId} à lista de parceiros?\n\nAs negociações abertas acabam${estado?.trabalhoClyon ? " e o valor fixo sai" : ""}. A seguir manda-se a lista ao cliente.`,
      escolher_outro: `Mandar ao cliente a mesma lista, sem o parceiro escolhido, para escolher outro?`,
    };
    if (!window.confirm(perguntas[accao])) return;
    setOcupado(accao);
    setErro("");
    setFeito("");
    try {
      const r = await fetch("/api/admin/lista-de-parceiros", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ accao, pedidoId }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) setErro(d.error ?? "Não foi possível.");
      else {
        setFeito(String(d.feito ?? "Feito."));
        onMudou?.();
      }
      await ler();
    } catch {
      setErro("Erro de rede.");
    } finally {
      setOcupado(null);
    }
  }

  /** «Enviar orçamento» do telemóvel: o separador abre-se no clique, e vai à conversa quando o texto (com o link) chega. */
  function enviarDoTelemovel() {
    if (!token) return;
    if (!linkDeWhatsApp(telefone, "x")) {
      setErro("Este cliente não tem um telemóvel que abra no WhatsApp.");
      return;
    }
    const janela = window.open("about:blank", "_blank");
    setOcupado("a_mao");
    setErro("");
    setFeito("");
    void (async () => {
      try {
        const r = await fetch("/api/admin/lista-de-parceiros", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ accao: "a_mao", pedidoId }),
        });
        const d = (await r.json().catch(() => ({}))) as { texto?: string; feito?: string; error?: string };
        if (!r.ok || !d.texto) {
          janela?.close();
          setErro(d.error ?? "Não foi possível preparar a lista.");
          return;
        }
        let final = d.texto;
        try {
          const t = await fetch("/api/admin/whatsapp/na-lingua", {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify({ telefone, texto: d.texto }),
          });
          const td = (await t.json().catch(() => ({}))) as { texto?: string };
          if (t.ok && typeof td.texto === "string" && td.texto.trim()) final = td.texto;
        } catch {
          /* sem rede: o texto como estava */
        }
        const destino = linkDeWhatsApp(telefone, final);
        if (janela && destino) {
          janela.location.href = destino;
          setFeito(d.feito ?? "A lista está pronta — envie-a no WhatsApp que abriu.");
        } else {
          try {
            await navigator.clipboard.writeText(final);
            setFeito("O browser bloqueou o separador do WhatsApp. A mensagem ficou copiada — cole-a na conversa.");
          } catch {
            setFeito(`Copie a mensagem:\n\n${final}`);
          }
        }
        onMudou?.();
        await ler();
      } catch {
        janela?.close();
        setErro("Erro de rede.");
      } finally {
        setOcupado(null);
      }
    })();
  }

  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => {
          setAberto(true);
          void ler();
        }}
        className="flex items-center gap-2 rounded-xl border border-emerald-600/60 px-4 py-2 text-sm font-bold text-emerald-200 transition hover:bg-emerald-600/10"
      >
        <Users className="h-4 w-4" aria-hidden="true" />
        {rotulo}
      </button>
    );
  }

  const e = estado;
  return (
    <div className="w-full rounded-xl border border-emerald-800/60 bg-emerald-950/20 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-emerald-200">Lista de parceiros — #{pedidoId}</p>
        <button type="button" onClick={() => setAberto(false)} className="text-xs text-slate-400 hover:text-slate-200">
          Fechar
        </button>
      </div>
      {ocupado === "ler" && !e && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> A fazer a lista da zona…
        </p>
      )}
      {e?.ultima && (
        <div className="mt-2 rounded-lg border border-slate-700 bg-slate-900/50 p-2 text-xs leading-relaxed text-slate-300">
          <p>
            Última lista: {e.ultima.origem === "a_mao" ? "aberta para o telemóvel" : "enviada pela CLYON"} a {quando(e.ultima.enviadaEm)}
            {e.ultima.operador ? `, por ${e.ultima.operador}` : ""} · {e.ultima.valida ? `válida até ${quando(e.ultima.validaAte)}` : "já não está válida"}.
          </p>
          {e.ultima.escolhido ? (
            <p className="mt-0.5">
              O cliente escolheu o n.º {e.ultima.escolhidoN}, <b>{e.ultima.escolhido}</b>
              {e.ultima.estadoDoEscolhido ? ` — ${e.ultima.estadoDoEscolhido}` : ""}.
            </p>
          ) : (
            <p className="mt-0.5">O cliente ainda não escolheu.</p>
          )}
          {e.ultima.podeMandarOutro && (
            <button
              type="button"
              onClick={() => void agir("escolher_outro")}
              disabled={ocupado != null}
              className="mt-2 flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
            >
              {ocupado === "escolher_outro" && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              Mandar escolher outro da lista
            </button>
          )}
        </div>
      )}
      {e?.contratado && <p className="mt-2 text-xs text-amber-200">{e.contratado} já está contratado: a lista já não se manda.</p>}
      {e && !e.disponivel && !e.contratado && (
        <p className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1.5 text-xs text-amber-200">
          A opção «Lista de parceiros» não está disponível: {e.porque}
        </p>
      )}
      {e && e.disponivel && !e.contratado && (
        <>
          <p className="mt-2 text-xs text-slate-300">
            {e.linhas.length === 1 ? "1 parceiro" : `${e.linhas.length} parceiros`} da zona, pelo preço da hora (com IVA). É isto que vai sair:
          </p>
          <ul className="mt-1 space-y-0.5 text-xs text-slate-300">
            {e.linhas.map((l) => (
              <li key={l.n}>
                {l.n}) <b className="text-slate-100">{l.nome}</b> — 2 pessoas {l.hora2Texto}
                {l.hora3Texto ? ` · 3 pessoas ${l.hora3Texto}` : " · sem preço de 3 pessoas"} · {minimoEmTexto(l.minimoHoras)}
                {l.kmTexto ? ` · ${l.kmIncluidos > 0 ? `${l.kmIncluidos} km incluídos (ida e volta), depois ` : ""}${l.kmTexto}` : ""}
              </li>
            ))}
          </ul>
          {e.previa && (
            <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-700 bg-slate-950/60 p-2 text-[11px] leading-snug text-slate-200">
              {e.previa}
            </pre>
          )}
          {e.precisaDePassar ? (
            <div className="mt-2">
              <p className="text-xs text-slate-400">
                Este pedido está {e.trabalhoClyon ? "como Trabalho CLYON (valor fixo)" : `em negociação (${e.vivas} ${e.vivas === 1 ? "aberta" : "abertas"})`}. Passar à lista
                acaba com isso; ninguém está contratado.
              </p>
              <button
                type="button"
                onClick={() => void agir("passar")}
                disabled={ocupado != null}
                className="mt-1.5 flex items-center gap-1.5 rounded-lg border border-emerald-600/60 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-600/10 disabled:opacity-50"
              >
                {ocupado === "passar" && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                Passar a lista de parceiros
              </button>
            </div>
          ) : (
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void agir("enviar_pela_clyon")}
                disabled={ocupado != null}
                className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {ocupado === "enviar_pela_clyon" ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Send className="h-3.5 w-3.5" aria-hidden="true" />}
                Enviar lista ao cliente
              </button>
              <button
                type="button"
                onClick={enviarDoTelemovel}
                disabled={ocupado != null}
                className="flex items-center gap-1.5 rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800/60 disabled:opacity-50"
              >
                {ocupado === "a_mao" && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                Enviar orçamento
              </button>
            </div>
          )}
        </>
      )}
      {erro && <p className="mt-2 whitespace-pre-wrap text-xs text-red-300">{erro}</p>}
      {feito && <p className="mt-2 whitespace-pre-wrap text-xs text-emerald-300">{feito}</p>}
    </div>
  );
}
