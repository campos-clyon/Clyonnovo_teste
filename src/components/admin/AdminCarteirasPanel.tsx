"use client";

import { useCallback, useEffect, useState } from "react";
import { useAutoRefresh } from "@/components/admin/useAutoRefresh";
import {
  Check,
  Copy,
  Loader2,
  RefreshCw,
  Wallet,
  AlertTriangle,
  Smartphone,
  Landmark,
  Pencil,
  ChevronDown,
  Clock,
} from "lucide-react";
import { useAdminAuth, useMexeNoDinheiro } from "@/hooks/useAdminAuth";
import { useProcuraDoBackoffice } from "@/components/admin/NoutrosSitios";
import { quantoOProfissionalRecebe } from "@/lib/taxas-plataforma";
import { descritivoDaTransferencia } from "@/lib/descritivo-da-transferencia";
import { combinaComABusca } from "@/lib/procurar-pedido";
import { diaEmLisboa } from "@/lib/hora-de-lisboa";
import { coresPelaOrdem } from "@/lib/cores-dos-profissionais";
import type { ContaDoPagamento as Conta } from "@/lib/conta-do-pagamento";
import ContaDoPagamento from "@/components/ContaDoPagamento";
import TelefoneComWhatsApp from "@/components/admin/TelefoneComWhatsApp";
import DinheiroDoProfissional from "@/components/admin/DinheiroDoProfissional";
import { estadoDaParteEmPalavras, type EstadoDaParte } from "@/lib/cobrancas-ao-profissional";

import { NOMES_DOS_SERVICOS } from "@/lib/service-categories";
import { isMudancaType } from "@/lib/e-mudanca";
import FolhaFinalDaMudanca from "@/components/admin/FolhaFinalDaMudanca";
/**
 * Quem tem dinheiro a receber, e por onde lho mandar.
 *
 * "Todos esses pedidos já foram concluídos e recebemos os pagamentos, mas não
 * tenho acesso aos dados dos pros para efectuar o pagamento deles manual."
 *
 * O ecrã dos Levantamentos mostra quem PEDIU para receber, e estava vazio — a
 * dizer "nada por transferir" com 570 € por transferir. Para pedir é preciso ter
 * IBAN gravado, e dois dos três profissionais com trabalho por pagar não o têm:
 * a fila estava vazia porque ninguém conseguia entrar nela.
 *
 * Este ecrã faz a pergunta ao contrário — não quem pediu, mas quem TEM A
 * RECEBER — que é a única que interessa enquanto o pagamento for feito à mão.
 */

type Trabalho = {
  negociacaoId: number;
  pedidoId: number;
  servico: string | null;
  cidade: string | null;
  /** Quem contratou, e onde. É por aqui que se reconhece o trabalho. */
  cliente: string | null;
  telefoneDoCliente: string | null;
  morada: string | null;
  quando: string | null;
  profissional: string;
  valorAcordado: number;
  recebe: number;
  confirmadoEm: string | null;
  aguardaConfirmacao: boolean;
  /** Confirmado, mas o cliente ainda não pagou à CLYON — ainda não se transfere (d31, o #612). */
  clienteAindaNaoPagou?: boolean;
  /** Quando ele deu o trabalho por feito. */
  feitoEm: string | null;
  /** O que o cliente pagou — com IVA incluído desde o corte (01-10-2026), sem IVA antes. */
  clientePaga: number;
  /** Trabalho CLYON de valor fixo: o preço do cliente passa por fora. */
  trabalhoClyon?: boolean;
  ivaIncluido: boolean;
  /** Em dinheiro com IVA incluído: o IVA e a comissão que o profissional deve à CLYON. */
  dividaDoProfissional: number | null;
  dividaPaga: boolean;
  /** O IVA e a taxa, cada um com o seu estado (11-11-2026) — os mesmos de Pagamentos › A receber dos profissionais. */
  partesDaDivida?: EstadoDaParte[] | null;
  /** Valor do trabalho menos o que ele recebe — a parte da CLYON do lado dele. */
  taxaDescontada: number;
  forma: "plataforma" | "dinheiro";
  /** O que a CLYON fica, sem IVA — ver a rota. Nulo num Trabalho CLYON sem o preço ao cliente. */
  lucroDaClyon?: number | null;
  /** O que o cliente paga, sem IVA. */
  clienteSemIva?: number | null;
  /** A conta em degraus (15-10-2026), feita na rota. */
  conta?: Conta | null;
};

/** «28/09» — o dia e o mês chegam; o ano é sempre este. */
function diaCurto(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const [, mes, dia] = diaEmLisboa(d).split("-");
  return `${dia}/${mes}`;
}

/** Dias inteiros desde uma data, contados pelo calendário de Lisboa. */
function diasDesde(iso: string | null): number | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const meiaNoite = (x: Date) => Date.parse(`${diaEmLisboa(x)}T00:00:00Z`);
  return Math.max(0, Math.round((meiaNoite(new Date()) - meiaNoite(d)) / 86_400_000));
}

/* O descritivo da transferência vive em `@/lib/descritivo-da-transferencia`. */

const somar = (valores: number[]) => Math.round(valores.reduce((s, v) => s + v, 0) * 100) / 100;

/*
 * AS COLUNAS DA TABELA — as mesmas no cabeçalho, em cada linha e no total.
 *
 * Num ecrã estreito não há tabela: cada trabalho empilha-se, e os números
 * levam o nome ao lado. A partir de `md` é uma grelha com as colunas
 * alinhadas, que é o que faz cada valor ler-se como sendo daquele trabalho.
 */
const COLUNAS =
  "md:grid md:grid-cols-[minmax(0,1fr)_8.5rem_7.5rem_7rem_7.5rem_8.5rem] md:items-start md:gap-4";

/**
 * QUEM, ONDE E QUANDO — a linha que faz o trabalho ser reconhecível.
 *
 * *«Para eu dizer se já paguei preciso saber de qual se trata: nome do
 * cliente, número e localidade. Também quem realizou.»* — 18-09-2026.
 *
 * O botão «Já paguei» tira dinheiro da conta da CLYON com base no
 * reconhecimento de quem carrega nele, e «#325 · Recolha de móveis ·
 * Carcavelos» não chega para reconhecer nada. Quem paga tem a transferência no
 * homebanking de um lado e esta lista do outro; o que faz a ponte entre as
 * duas é o NOME e o TELEFONE, não o número do pedido.
 *
 * O telemóvel é clicável: metade destas dúvidas resolve-se com uma chamada, e
 * obrigar a copiar o número para o telefone é a diferença entre ligar e deixar
 * para depois.
 *
 * Vive fora dos dois blocos — «por pagar» e «a decorrer» — porque os dois
 * mostram o mesmo trabalho e só diferem no botão da direita. Duas cópias
 * acabavam com dois formatos.
 */
function QuemOndeQuando({ t }: { t: Trabalho }) {
  /*
   * 01-10-2026: duas coisas saíram daqui. A DATA, que passou a ter coluna
   * própria na tabela (feito, confirmado, há quantos dias espera). E o «feito
   * por Revolution», que dentro do cartão do Revolution repetia o título em
   * cada linha. O que fica é o que faz a ponte com o homebanking: o nome, o
   * telefone e a morada do cliente.
   */
  if (!t.cliente && !t.telefoneDoCliente && !t.morada) return null;
  return (
    <div className="mt-1 text-[11px] leading-relaxed">
      <p className="text-slate-300">
        {t.cliente ?? "Cliente sem nome"}
        {t.telefoneDoCliente && (
          <>
            {" · "}
            {/* Abre o WhatsApp do cliente (21-10-2026). */}
            <TelefoneComWhatsApp telefone={t.telefoneDoCliente} className="text-cyan-400" />
          </>
        )}
      </p>
      {t.morada && <p className="truncate text-slate-500">{t.morada}</p>}
    </div>
  );
}

type Ficha = {
  id: number;
  nome: string;
  email: string | null;
  telefone: string | null;
  nif: string | null;
  activo: boolean;
  iban: string | null;
  ibanTitular: string | null;
  mbway: string | null;
  moradaFiscal: string | null;
  codigoPostalFiscal: string | null;
  localidadeFiscal: string | null;
  regimeIva: string | null;
  emiteFatura: boolean;
  porPagar: Trabalho[];
  porFinalizar: Trabalho[];
  jaPago: number;
  /** A carteira como o profissional a vê no painel e na app (30-10-2026): a mesma conta, `contaDaCarteira`. */
  comoEleVe?: { porReceber: number; podePedir: number; aCaminho: number; aEsperaDaConfirmacao: number; clienteAindaNaoPagou: number; recebidoEsteMes: number; recebidoUltimos12Meses: number; recebidoTotal: number; recebidoEmMao: number };
  totalPorPagar: number;
  totalPorFinalizar: number;
  /** O que ele deve à CLYON de trabalhos em dinheiro já confirmados. 01-10-2026. */
  aPagarAClyon?: number;
  /** Só no ecrã: a procura deixou neste cartão apenas os trabalhos que batem. */
  parcial?: boolean;
};

/** Os filtros das Carteiras — 14-10-2026. Um por gesto, como as secções. */
type Mostrar = "tudo" | "pagar" | "decorrer" | "deve" | "parados";
const FILTROS: Array<{ id: Mostrar; rotulo: string }> = [
  { id: "tudo", rotulo: "Tudo" },
  { id: "pagar", rotulo: "A pagar agora" },
  { id: "decorrer", rotulo: "A decorrer" },
  { id: "deve", rotulo: "Devem à CLYON" },
  { id: "parados", rotulo: "Sem movimento" },
];

const euros = (v: number) => v.toFixed(2).replace(".", ",") + " €";

const SERVICO: Record<string, string> = NOMES_DOS_SERVICOS;

/** Copiar sem transcrever: um IBAN à mão são 25 caracteres para enganar. */
function Copiar({ valor, rotulo, texto = "Copiar" }: { valor: string; rotulo: string; texto?: string }) {
  const [feito, setFeito] = useState(false);
  return (
    <button
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(valor);
          setFeito(true);
          setTimeout(() => setFeito(false), 2000);
        } catch {
          /* sem área de transferência: fica o texto à vista para copiar */
        }
      }}
      title={`Copiar ${rotulo}`}
      className="flex shrink-0 items-center gap-1 rounded-md border border-slate-700 px-2 py-1 text-[11px] font-semibold text-slate-300 hover:bg-slate-800"
    >
      {feito ? (
        <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
      ) : (
        <Copy className="h-3 w-3" aria-hidden="true" />
      )}
      {feito ? "Copiado" : texto}
    </button>
  );
}

/*
 * OS TEXTOS DO «A PAGAR AOS PROFISSIONAIS» NO MODELO DE HOJE — d236 (CEO e
 * dono, 06-12-2026). *«Se o trabalho é pago, vem pela API. Não entendo o
 * porquê da notificação se é tudo automático.»* Desde 15-11 o cliente paga ao
 * parceiro diretamente; os pagamentos pelo euPago (do cliente e as referências
 * do parceiro) fecham-se sozinhos pelo aviso do euPago. Aqui só fica o que
 * ainda depende de uma pessoa, e com o porquê.
 */
const TEXTO_DO_PAINEL_A_PAGAR =
  "Desde 15/11 o cliente paga ao profissional diretamente, e o que entra pelo euPago fecha-se sozinho. " +
  "Aqui só aparece o que ainda depende de alguém: uma transferência da CLYON de um trabalho antigo, " +
  "ou um profissional com IVA e taxa por pagar à CLYON.";
const PORQUE_DEVE_A_CLYON =
  "IVA e taxa de trabalhos que o cliente lhe pagou diretamente. Fecha-se sozinho quando ele paga a referência; só se regista aqui um pagamento feito por outra via.";

export default function AdminCarteirasPanel() {
  const { token } = useAdminAuth();
  // «Só ver» para o assistente — 03-10-2026: marcar pago e corrigir o valor
  // são do administrador (o servidor recusa-os na mesma).
  const mexeNoDinheiro = useMexeNoDinheiro();
  const [carteiras, setCarteiras] = useState<Ficha[]>([]);
  const [total, setTotal] = useState(0);
  const [porFinalizar, setPorFinalizar] = useState(0);
  const [jaPago, setJaPago] = useState(0);
  const [clyon, setClyon] = useState({ porFinalizar: 0, ganha: 0, fechada: 0, faturado: 0 });
  const [semComoPagar, setSemComoPagar] = useState(0);
  // O acerto de 01-11-2026 e o dinheiro de um profissional nas duas direcções.
  const [acerto, setAcerto] = useState<{ profissionais: number; dividas: number; total: number } | null>(null);
  const [dinheiroDe, setDinheiroDe] = useState<{ id: number; nome: string; deve: number } | null>(null);
  const [aCarregar, setACarregar] = useState(true);
  const [ocupado, setOcupado] = useState<number | null>(null);
  const [erro, setErro] = useState("");
  /*
   * CORRIGIR O VALOR DE UM TRABALHO FECHADO.
   *
   * "Me dê a opção de editar o valor, pois tem trabalhos que o orçamento é no
   * local e que muda — ex.: esse trabalho foi 230."
   *
   * Numa boa parte dos trabalhos o orçamento fecha-se à porta, com as coisas à
   * vista. O #242 foi combinado a 135 € e o trabalho foram 230: sem isto, ou
   * se pagava 128,25 € de um trabalho de 218,50 €, ou se pagava por fora — e
   * fora da carteira o dinheiro deixa de aparecer em conta nenhuma.
   */
  const [aCorrigir, setACorrigir] = useState<{
    t: Trabalho;
    nome: string;
    valor: string;
  } | null>(null);
  const [motivo, setMotivo] = useState("");
  const [precisaMotivo, setPrecisaMotivo] = useState(false);
  const [aGravar, setAGravar] = useState(false);

  async function gravarValor() {
    if (!token || !aCorrigir) return;
    const valor = Number(aCorrigir.valor.replace(",", "."));
    if (!Number.isFinite(valor) || valor <= 0) {
      setErro("Escreva um valor acima de zero.");
      return;
    }
    setAGravar(true);
    setErro("");
    try {
      const res = await fetch("/api/admin/negociacoes/valor", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          negociacaoId: aCorrigir.t.negociacaoId,
          valor,
          motivo: motivo.trim() || undefined,
        }),
      });
      const dados = await res.json();
      if (!res.ok) {
        // O servidor pede o motivo quando o trabalho já foi pago: a caixa
        // abre-se em vez de a mensagem morrer numa linha vermelha.
        if (dados.precisaMotivo) setPrecisaMotivo(true);
        setErro(dados.error ?? "Não foi possível gravar o valor.");
        return;
      }
      setACorrigir(null);
      setMotivo("");
      setPrecisaMotivo(false);
      await carregar(true);
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAGravar(false);
    }
  }

  const carregar = useCallback(
    async (silencioso = false) => {
      if (!token) return;
      if (!silencioso) setACarregar(true);
      try {
        const res = await fetch("/api/admin/carteiras", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const dados = await res.json();
        if (!res.ok) {
          setErro(dados.error ?? "Não foi possível ler as carteiras.");
          return;
        }
        setCarteiras(dados.carteiras ?? []);
        setTotal(dados.total ?? 0);
        setPorFinalizar(dados.totalPorFinalizar ?? 0);
        setJaPago(dados.totalJaPago ?? 0);
        setClyon(dados.clyon ?? { porFinalizar: 0, ganha: 0, fechada: 0, faturado: 0 });
        setSemComoPagar(dados.semComoPagar ?? 0);
        setAcerto(dados.acerto ?? null);
        setErro("");
      } catch {
        setErro("Erro de rede.");
      } finally {
        setACarregar(false);
      }
    },
    [token],
  );

  useEffect(() => {
    void carregar();
  }, [carregar]);

  /*
   * NOVIDADES SEM F5 — 16-09-2026.
   *
   * "sempre que quero ver as novidades tenho que ficar atualizando tudo, mas
   * isso não devia acontecer (…) como no WhatsApp, quando alguém envia
   * mensagem." Catorze dos dezasseis painéis deste backoffice não tinham
   * ciclo nenhum.
   *
   * Silencioso de propósito: não mexe no estado de carregamento, não grita
   * erros de rede, pára com o separador escondido e volta a buscar assim que
   * ele reaparece.
   */
  useAutoRefresh(() => carregar(true), { enabled: Boolean(token) });

  async function marcarPago(t: Trabalho, nome: string, motivo?: string, jaConfirmou = false) {
    if (!token) return;
    if (
      !jaConfirmou &&
      !window.confirm(
        `Marcar como pago a ${nome}?\n\n` +
          `${euros(t.recebe)} pelo pedido #${t.pedidoId}.\n\n` +
          `Faça a transferência PRIMEIRO no banco. Isto só regista que ela saiu — ` +
          `depois disto, o painel dele deixa de mostrar este valor como disponível.`,
      )
    )
      return;

    setOcupado(t.negociacaoId);
    setErro("");
    try {
      const res = await fetch("/api/admin/carteiras", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ negociacaoId: t.negociacaoId, ...(motivo ? { motivo } : {}) }),
      });
      const dados = await res.json();
      if (!res.ok) {
        // d5 (22/11): um Trabalho CLYON ainda não pago pelo cliente só se paga com um motivo escrito.
        if (dados.pedeMotivo && !motivo) {
          const m = window.prompt(`${dados.error}\n\nMotivo:`);
          if (m && m.trim().length >= 3) {
            setOcupado(null);
            await marcarPago(t, nome, m.trim(), true);
          } else {
            setErro(dados.error);
          }
          return;
        }
        setErro(dados.error ?? "Não foi possível marcar como pago.");
        return;
      }
      await carregar(true);
    } catch {
      setErro("Erro de rede.");
    } finally {
      setOcupado(null);
    }
  }

  /*
   * PROCURAR E FILTRAR — 14-10-2026. *«Os pedidos devem estar sempre por
   * ordem dos números do pedido, e deve ter barra de pesquisa assim como
   * filtros aqui.»* A procura é a das Negociações (`procurar-pedido.ts`).
   * Pelo profissional — nome, NIF, telefone, IBAN — fica o cartão inteiro;
   * por um trabalho — número, cliente, telefone, morada, serviço — fica o
   * cartão só com os que batem, e as contas dele passam a ser as desses.
   */
  // A procura é a da barra do topo (d79, 20-11-2026).
  const { termo: busca, mudar: setBusca } = useProcuraDoBackoffice();
  const [soDe, setSoDe] = useState("");
  const [mostrar, setMostrar] = useState<Mostrar>("tudo");
  const aProcurar = busca.trim().length > 0;
  const aFiltrar = aProcurar || soDe !== "" || mostrar !== "tudo";
  const trabalhoBate = (t: Trabalho) =>
    combinaComABusca(
      {
        id: t.pedidoId,
        contactName: t.cliente,
        contactPhone: t.telefoneDoCliente,
        address: t.morada,
        city: t.cidade,
        serviceType: t.servico,
      },
      busca,
    );
  const fichaBate = (c: Ficha) =>
    combinaComABusca(
      {
        id: 0,
        contactName: c.nome,
        contactPhone: [c.telefone, c.mbway].filter(Boolean).join(" "),
        contactEmail: c.email,
        profissionais: [c.nif, c.iban, c.ibanTitular],
      },
      busca,
    );
  const visiveis = carteiras.flatMap((c): Ficha[] => {
    if (soDe && String(c.id) !== soDe) return [];
    if (!aProcurar || fichaBate(c)) return [c];
    const porPagar = c.porPagar.filter(trabalhoBate);
    const porFinalizar = c.porFinalizar.filter(trabalhoBate);
    if (porPagar.length + porFinalizar.length === 0) return [];
    return [
      {
        ...c,
        porPagar,
        porFinalizar,
        totalPorPagar: somar(porPagar.map((t) => t.recebe)),
        totalPorFinalizar: somar(porFinalizar.map((t) => t.recebe)),
        parcial: true,
      },
    ];
  });

  /* Quem tem trabalho a decorrer não é «sem nada»: tem dinheiro a caminho. */
  // Quem deve à CLYON (IVA e comissão de trabalhos em dinheiro) também não
  // está «parado»: há uma referência por pagar. 01-10-2026.
  const deve = (c: Ficha) => (c.aPagarAClyon ?? 0) > 0;
  const comSaldoTodos = visiveis.filter((c) => c.totalPorPagar > 0);
  const aDecorrerTodos = visiveis.filter(
    (c) => c.totalPorPagar === 0 && (c.totalPorFinalizar > 0 || deve(c)),
  );
  const paradosTodos = visiveis.filter(
    (c) => c.totalPorPagar === 0 && c.totalPorFinalizar === 0 && !deve(c),
  );
  const naSeccao = (c: Ficha, seccao: Mostrar) => mostrar === "tudo" || mostrar === seccao || (mostrar === "deve" && deve(c));
  const comSaldo = comSaldoTodos.filter((c) => naSeccao(c, "pagar"));
  const aDecorrer = aDecorrerTodos.filter((c) => naSeccao(c, "decorrer"));
  const parados = paradosTodos.filter((c) => naSeccao(c, "parados"));
  const contas: Record<Mostrar, number> = {
    tudo: visiveis.length,
    pagar: comSaldoTodos.length,
    decorrer: aDecorrerTodos.length,
    deve: visiveis.filter(deve).length,
    parados: paradosTodos.length,
  };
  const nVisiveis = comSaldo.length + aDecorrer.length + parados.length;
  const nTrabalhos = [...comSaldo, ...aDecorrer, ...parados].reduce(
    (n, c) => n + c.porPagar.length + c.porFinalizar.length,
    0,
  );
  /*
   * UMA COR POR PROFISSIONAL, como nos Pagamentos — 09-10-2026. *«Faça o
   * mesmo nas Carteiras.»* Pela ordem dos cartões no ecrã: dois seguidos
   * nunca têm a mesma. Ver `cores-dos-profissionais.ts`.
   */
  const coresDosPros = coresPelaOrdem([...comSaldo, ...aDecorrer, ...parados].map((c) => c.id));

  /*
   * QUEM ESTÁ FECHADO E QUEM ESTÁ ABERTO.
   *
   * Os «sem movimento» ficam fechados em bloco — não há gesto nenhum a fazer
   * com eles. Os trabalhos «a decorrer» fecham-se por profissional: seis
   * linhas de três andares cada, vezes cinco profissionais, é o que fazia esta
   * página ter três ecrãs de altura sem nada para fazer em nenhum deles.
   */
  const [verParados, setVerParados] = useState(false);
  const [abertos, setAbertos] = useState<Record<number, boolean>>({});

  /**
   * UMA LINHA DA TABELA — um trabalho, e os números DELE ao lado.
   *
   * *«Está tudo muito confuso e misturado, não consigo ver de qual trabalho se
   * trata os valores; deve ter mais informações.»* — 01-10-2026.
   *
   * O que se transferia por cada trabalho estava numa linha cinzenta de onze
   * píxeis, «Acordado 190,00 € · ele recebe 178,60 €», e o botão verde «Já
   * paguei» ficava do outro lado do ecrã, alinhado com o nome do serviço. O
   * total do cartão (1 522,80 €) não aparecia em lado nenhum como a soma
   * destas linhas.
   *
   * Agora cada trabalho é uma linha de uma tabela com colunas: o trabalho e o
   * cliente, as datas, o valor do trabalho, a taxa descontada, e o que se
   * transfere — a negrito, encostado ao botão. E a tabela fecha com o total,
   * que é o número grande do cartão.
   */
  function LinhaDoTrabalho({ t, nome, pagavel }: { t: Trabalho; nome: string; pagavel: boolean }) {
    const servico = SERVICO[t.servico ?? ""] ?? t.servico ?? "Trabalho";
    const espera = pagavel ? diasDesde(t.confirmadoEm) : null;
    const percentagem =
      t.valorAcordado > 0 ? Math.round((t.taxaDescontada / t.valorAcordado) * 100) : null;
    return (
      <div className={`rounded-lg bg-slate-950/40 px-3 py-2.5 ${COLUNAS}`}>
        {/* ── O trabalho: o que é, de quem, onde ── */}
        <div className="min-w-0">
          <p className={`text-sm font-semibold ${pagavel ? "text-white" : "text-slate-300"}`}>
            <span className="mr-1.5 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-slate-300">
              #{t.pedidoId}
            </span>
            {servico}
            {t.cidade ? <span className="font-normal text-slate-400"> · {t.cidade}</span> : null}
          </p>
          <QuemOndeQuando t={t} />
        </div>

        {/* ── As datas: quando foi feito, quando foi confirmado, há quanto espera ── */}
        <div className="mt-2 space-y-0.5 text-[11px] leading-snug text-slate-400 md:mt-0">
          {t.feitoEm && <p>Feito {diaCurto(t.feitoEm)}</p>}
          {t.confirmadoEm && <p>Confirmado {diaCurto(t.confirmadoEm)}</p>}
          {!t.feitoEm && !t.confirmadoEm && t.quando && <p>Marcado {diaCurto(t.quando)}</p>}
          {espera != null && espera > 0 && (
            <p className={espera >= 7 ? "font-semibold text-amber-300" : "text-slate-500"}>
              à espera há {espera} {espera === 1 ? "dia" : "dias"}
            </p>
          )}
        </div>

        {/* ── Os números. No telemóvel levam o nome ao lado; na tabela, o nome está no cabeçalho. ── */}
        <div className="mt-2 grid grid-cols-3 gap-2 md:contents">
          <div className="md:text-right">
            <p className="text-[10px] uppercase tracking-wider text-slate-500 md:hidden">Valor do trabalho</p>
            <p className="text-sm tabular-nums text-slate-200">{euros(t.valorAcordado)}</p>
            <p className="text-[10px] tabular-nums text-slate-500">
              {t.trabalhoClyon ? (
                "trabalho CLYON · valor fixo"
              ) : (
                <>
                  cliente pagou {euros(t.clientePaga)} {t.ivaIncluido ? "c/ IVA" : "s/ IVA"}
                </>
              )}
            </p>
            {/*
              EM DINHEIRO COM IVA INCLUÍDO, O PROFISSIONAL DEVE À CLYON — 01-10-2026.
              O cliente pagou-lhe o preço com IVA em notas; o IVA e a comissão
              voltam por referência, gerada ao confirmar (ou no cartão do
              trabalho, em Negociações).
            */}
            {t.dividaDoProfissional != null && (
              <p
                className={`text-[10px] font-semibold tabular-nums ${
                  t.dividaPaga ? "text-emerald-400" : "text-amber-300"
                }`}
              >
                {t.dividaPaga
                  ? `pagou à CLYON ${euros(t.dividaDoProfissional)}`
                  : `deve à CLYON ${euros(t.dividaDoProfissional)}`}
              </p>
            )}
            {t.partesDaDivida && t.partesDaDivida.length > 0 && (
              <p className="text-[10px] tabular-nums text-slate-400">
                {t.partesDaDivida
                  .map((p) => `${p.parte === "iva" ? "IVA" : "taxa"} ${euros(p.valor)} · ${estadoDaParteEmPalavras(p)}`)
                  .join(" — ")}
              </p>
            )}
          </div>
          <div className="md:text-right">
            <p className="text-[10px] uppercase tracking-wider text-slate-500 md:hidden">Taxa da plataforma</p>
            <p className="text-sm tabular-nums text-slate-400">−{euros(t.taxaDescontada)}</p>
            {percentagem != null && <p className="text-[10px] text-slate-500">{percentagem} %</p>}
          </div>
          <div className="md:text-right">
            <p className="text-[10px] uppercase tracking-wider text-slate-500 md:hidden">
              {pagavel ? "A transferir" : "Vai receber"}
            </p>
            <p className={`text-base font-bold tabular-nums ${pagavel ? "text-emerald-300" : "text-slate-300"}`}>
              {euros(t.recebe)}
            </p>
          </div>
        </div>

        {/* ── A acção ── */}
        <div className="mt-3 flex flex-wrap items-center gap-2 md:mt-0 md:flex-col md:items-end">
          {pagavel && mexeNoDinheiro ? (
            <button
              onClick={() => marcarPago(t, nome)}
              disabled={ocupado === t.negociacaoId}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-50"
            >
              {ocupado === t.negociacaoId ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Já paguei
            </button>
          ) : (
            <span
              className={`rounded-full px-2.5 py-1 text-center text-[11px] font-semibold leading-tight ${
                t.forma === "dinheiro"
                  ? "max-w-[8.5rem] bg-slate-800 text-slate-300"
                  : t.aguardaConfirmacao
                    ? "bg-amber-500/15 text-amber-300"
                    : "bg-slate-800 text-slate-400"
              }`}
            >
              {pagavel
                ? "a transferir — marca o administrador"
                : t.forma === "dinheiro"
                ? "em dinheiro — nada a transferir"
                : t.clienteAindaNaoPagou
                  ? // 27-11-2026 (o #558): confirmado sem registo de a quem o cliente pagou.
                    t.confirmadoEm
                    ? "falta dizer a quem o cliente pagou"
                    : "o cliente ainda não pagou"
                  : t.aguardaConfirmacao
                  ? "falta confirmar"
                  : "por fazer"}
            </span>
          )}
          {mexeNoDinheiro && (
          <button
            onClick={() => setACorrigir({ t, nome, valor: String(t.valorAcordado) })}
            className="inline-flex items-center gap-1 rounded border border-slate-700 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 hover:border-slate-500 hover:text-slate-200"
          >
            <Pencil className="h-2.5 w-2.5" aria-hidden="true" />
            corrigir valor
          </button>
          )}
        </div>

        {/*
          POR EXTENSO — 09-10-2026. *«Como é que eu sei o valor que devo pagar
          ao pro?»* E *«quero saber em detalhes também quanto ganhamos com
          esse trabalho.»* Os números estavam nas colunas; a frase diz qual é
          qual — o que se transfere, a quem, e o que fica para a CLYON.
        */}
        {/*
          E A CONTA EM DEGRAUS AO LADO — 15-10-2026. *«Seja didático… na carteira
          toda, em todo o pagamento.»* A frase diz o que fazer; a conta mostra
          de onde vem cada número: o cliente, o IVA, as taxas, o profissional.
        */}
        <div className="mt-2 grid gap-2 md:col-span-6 md:mt-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start">
        <div className="rounded-md bg-slate-900/70 px-2.5 py-1.5 text-[11px] leading-relaxed text-slate-300">
          <p>
            {t.forma === "dinheiro" ? (
              <>
                Em dinheiro: {nome} recebe do cliente em mão — <strong>nada a transferir</strong>.
              </>
            ) : pagavel ? (
              <>
                Transfira <strong className="text-emerald-300">{euros(t.recebe)}</strong> a {nome}
                {t.trabalhoClyon
                  ? t.taxaDescontada > 0
                    ? ` — o valor do Trabalho CLYON, ${euros(t.valorAcordado)}, menos ${percentagem ?? 0} % de taxa.`
                    : " — é o valor fixo do Trabalho CLYON, sem taxa."
                  : ` — ${euros(t.valorAcordado)} do trabalho menos ${euros(t.taxaDescontada)} de taxa da plataforma.`}
              </>
            ) : (
              <>
                Depois de confirmado, transfere-se <strong>{euros(t.recebe)}</strong> a {nome}.
              </>
            )}
          </p>
          <p>
            {t.lucroDaClyon != null ? (
              <>
                A CLYON fica com <strong className="text-cyan-300">{euros(t.lucroDaClyon)}</strong> sem IVA
                {t.clienteSemIva != null && (
                  <>
                    {" "}— o cliente paga {euros(t.clienteSemIva)} sem IVA, {nome} recebe {euros(t.recebe)}
                  </>
                )}
                .
              </>
            ) : (
              <span className="text-amber-300">
                Quanto a CLYON fica: falta o preço ao cliente deste Trabalho CLYON — escreva-o em Trabalhos CLYON.
              </span>
            )}
          </p>
        </div>
        {t.conta && <ContaDoPagamento conta={t.conta} />}
        </div>
      </div>
    );
  }

  /**
   * A TABELA: o cabeçalho, as linhas, e o total que é o número do cartão.
   *
   * O total é somado aqui, das linhas que estão à vista — e não lido de outro
   * sítio —, para que o que se vê em baixo seja literalmente a soma do que se
   * vê em cima. Se não bater com o número grande do cartão, é porque alguma
   * coisa está mal, e vê-se.
   */
  function TabelaDeTrabalhos({
    lista,
    nome,
    pagavel,
  }: {
    lista: Trabalho[];
    nome: string;
    pagavel: boolean;
  }) {
    const totalValor = somar(lista.map((t) => t.valorAcordado));
    const totalTaxa = somar(lista.map((t) => t.taxaDescontada));
    const totalRecebe = somar(lista.map((t) => t.recebe));
    // O que a CLYON fica, só com os trabalhos que o sabem — e quais ficam de fora.
    const comLucro = lista.filter((t) => t.lucroDaClyon != null);
    const totalLucro = somar(comLucro.map((t) => t.lucroDaClyon ?? 0));
    const semLucro = lista.filter((t) => t.lucroDaClyon == null).map((t) => `#${t.pedidoId}`);
    return (
      <div className="space-y-1.5">
        <div
          className={`hidden px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500 ${COLUNAS}`}
          aria-hidden="true"
        >
          <span>Trabalho e cliente</span>
          <span>Datas</span>
          <span className="text-right">Valor do trabalho</span>
          <span className="text-right">Taxa da plataforma</span>
          <span className="text-right">{pagavel ? "A transferir" : "Vai receber"}</span>
          <span />
        </div>
        {/* POR NÚMERO DE PEDIDO, do maior para o menor — 29-10-2026 (era do mais baixo para o mais alto desde 14-10). */}
        {[...lista]
          .sort((a, b) => b.pedidoId - a.pedidoId)
          .map((t) =>
          pagavel ? (
            <LinhaDoTrabalho key={t.negociacaoId} t={t} nome={nome} pagavel />
          ) : (
            <LinhaDoTrabalho key={t.negociacaoId} t={t} nome={nome} pagavel={false} />
          ),
        )}
        <div className={`rounded-lg border border-slate-800 px-3 py-2 ${COLUNAS}`}>
          <p className="text-xs font-semibold text-slate-300">
            Total · {lista.length} {lista.length === 1 ? "trabalho" : "trabalhos"}
          </p>
          <span className="hidden md:block" />
          <p className="hidden text-right text-xs tabular-nums text-slate-400 md:block">{euros(totalValor)}</p>
          <p className="hidden text-right text-xs tabular-nums text-slate-500 md:block">−{euros(totalTaxa)}</p>
          <p
            className={`mt-1 text-right text-base font-bold tabular-nums md:mt-0 ${
              pagavel ? "text-emerald-300" : "text-slate-300"
            }`}
          >
            {euros(totalRecebe)}
          </p>
          <span className="hidden md:block" />
          {lista.length > 1 && (
            <p className="mt-1 text-[11px] text-slate-400 md:col-span-6">
              A CLYON fica com <strong className="text-cyan-300">{euros(totalLucro)}</strong> sem IVA nestes
              trabalhos{semLucro.length > 0 ? ` (sem contar ${semLucro.join(", ")}: falta o preço ao cliente)` : ""}.
            </p>
          )}
        </div>
      </div>
    );
  }

  /**
   * O CARTÃO DE UM PROFISSIONAL, em três pesos.
   *
   * O mesmo profissional, com a mesma informação por trás, mostrado conforme o
   * que há para fazer com ele:
   *
   *   · «pagar»    — vai abrir-se o banco. O IBAN à vista, o trabalho
   *                  identificado, e o botão de dar por pago;
   *   · «decorrer» — não se faz nada hoje. Só quanto aí vem e quantos trabalhos;
   *   · «parado»   — não se faz nada nunca. Uma linha, e o IBAN só se existir.
   *
   * O BLOCO DE PAGAMENTO SÓ APARECE ONDE SE PAGA. Era isto que enchia o ecrã:
   * duas caixas grandes de IBAN e MB WAY, mais a morada fiscal, repetidas em
   * cada um dos dezoito profissionais — incluindo os dezasseis a quem não se
   * devia nada.
   */
  function Cartao({ c, modo }: { c: Ficha; modo: "pagar" | "decorrer" | "parado" }) {
    const aberto = abertos[c.id] ?? false;
    const semComoReceber = !c.iban && !c.mbway;
    const cor = coresDosPros.get(c.id) ?? null;

    return (
      <article
        // A cor do profissional: contorno, faixa e fundo. O «a pagar agora» di-lo o título da secção.
        className={`rounded-2xl border ${cor ? `border-l-4 ${cor.grupo}` : "bg-slate-900"} ${
          modo === "pagar"
            ? `${cor ? "" : "border-emerald-500/25 "}p-4`
            : modo === "decorrer"
              ? `${cor ? "" : "border-slate-800 "}p-3.5`
              : `${cor ? "" : "border-slate-800/70 "}p-3`
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3
              className={`flex items-center gap-2 font-bold ${
                modo === "parado" ? "text-sm" : "text-lg"
              } ${cor ? cor.nome : modo === "parado" ? "text-slate-300" : "text-white"}`}
            >
              <Wallet className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
              {c.nome}
              {!c.activo && (
                <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-400">
                  inactivo
                </span>
              )}
            </h3>
            {(c.aPagarAClyon ?? 0) > 0 && (
              <p className="mt-1 inline-block rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                deve à CLYON {euros(c.aPagarAClyon ?? 0)} — {PORQUE_DEVE_A_CLYON}
              </p>
            )}
            {/* O dinheiro dele nas duas direcções, e o pagamento à CLYON (01-11-2026). */}
            <div className="mt-1">
              <button
                onClick={() => setDinheiroDe({ id: c.id, nome: c.nome, deve: c.aPagarAClyon ?? 0 })}
                className="text-[11px] font-semibold text-cyan-300 underline-offset-2 hover:underline"
              >
                {mexeNoDinheiro && (c.aPagarAClyon ?? 0) > 0
                  ? "Histórico do dinheiro · Registar um pagamento feito por outra via"
                  : "Histórico do dinheiro"}
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {c.nif ? `NIF ${c.nif}` : "sem NIF"}
              {" · "}
              {c.emiteFatura
                ? `passa fatura (${c.regimeIva ?? "regime por indicar"})`
                : "não passa fatura"}
              {/* Abre o WhatsApp do profissional (21-10-2026). */}
              {c.telefone && (
                <>
                  {" · "}
                  <TelefoneComWhatsApp telefone={c.telefone} className="text-cyan-300" />
                </>
              )}
            </p>
            {c.parcial && (
              <p className="mt-1 text-[11px] font-semibold text-cyan-300">
                Só os trabalhos que batem com a procura — e as contas são as deles.
              </p>
            )}
          </div>
          <div className="text-right">
            <p
              className={`font-[Poppins] font-bold ${
                modo === "pagar" ? "text-xl text-emerald-300" : "text-base text-slate-400"
              }`}
            >
              {euros(modo === "pagar" ? c.totalPorPagar : c.totalPorFinalizar)}
            </p>
            <p className="text-[11px] text-slate-500">
              {modo === "pagar"
                ? `a transferir · ${c.porPagar.length} ${c.porPagar.length === 1 ? "trabalho" : "trabalhos"}`
                : modo === "decorrer"
                  ? "a caminho"
                  : c.jaPago > 0
                    ? `${euros(c.jaPago)} já pagos`
                    : "nada em curso"}
            </p>
            {/*
              O DESCRITIVO, para a transferência dizer o que paga. Sem ele, o
              profissional vê 1 522,80 € entrar e não sabe de que trabalhos.
            */}
            {modo === "pagar" && c.porPagar.length > 0 && (
              <div className="mt-1.5 flex justify-end">
                <Copiar
                  valor={descritivoDaTransferencia(c.porPagar.map((t) => t.pedidoId))}
                  rotulo="o descritivo da transferência"
                  texto="Copiar descritivo"
                />
              </div>
            )}
          </div>
        </div>

{c.comoEleVe && (          <p className="mt-2 text-xs text-slate-400">            Na carteira dele: por receber {euros(c.comoEleVe.porReceber)} (pode pedir {euros(c.comoEleVe.podePedir)}) · recebido {euros(c.comoEleVe.recebidoUltimos12Meses)} em 12 meses · à espera da confirmação {euros(c.comoEleVe.aEsperaDaConfirmacao + c.comoEleVe.clienteAindaNaoPagou)}          </p>        )}
        {/* ── Por onde lhe pagar: só onde se vai pagar ──────────────────── */}
        {modo === "pagar" && (
          <>
            {/*
              `grid-cols-1` e `min-w-0` nas caixas: sem eles o IBAN, que nao
              parte, alargava a coluna para alem do cartao no telemovel — o
              `truncate` do codigo so encolhe se a caixa a volta puder encolher.
            */}
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="min-w-0 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
                  Transferência
                </p>
                {c.iban ? (
                  <>
                    <div className="mt-1.5 flex items-center gap-2">
                      <code className="min-w-0 flex-1 break-all font-mono text-sm text-slate-100">
                        {c.iban}
                      </code>
                      <Copiar valor={c.iban} rotulo="o IBAN" />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {c.ibanTitular ? (
                        <>
                          Titular: <span className="text-slate-300">{c.ibanTitular}</span>
                        </>
                      ) : (
                        /* Um nome que não bate com o IBAN é transferência devolvida. */
                        <span className="text-amber-400">Sem titular indicado.</span>
                      )}
                    </p>
                  </>
                ) : (
                  <p className="mt-1.5 text-sm text-amber-400">Sem IBAN.</p>
                )}
              </div>

              <div className="min-w-0 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                  MB WAY
                </p>
                {c.mbway ? (
                  <div className="mt-1.5 flex items-center gap-2">
                    <code className="min-w-0 flex-1 font-mono text-sm text-slate-100">
                      {c.mbway}
                    </code>
                    <Copiar valor={c.mbway} rotulo="o MB WAY" />
                  </div>
                ) : (
                  <p className="mt-1.5 text-sm text-slate-500">Sem MB WAY.</p>
                )}
              </div>
            </div>

            {/* A morada fiscal é para o documento, não para o pagamento —
                por isso vem depois, e mais discreta. */}
            <p className="mt-2 text-xs text-slate-500">
              {c.moradaFiscal ? (
                <>
                  Morada fiscal:{" "}
                  <span className="text-slate-400">
                    {[c.moradaFiscal, c.codigoPostalFiscal, c.localidadeFiscal]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                </>
              ) : (
                <span className="text-amber-500/80">Morada fiscal por indicar.</span>
              )}
            </p>
          </>
        )}

        {/*
          NOS OUTROS DOIS, UMA LINHA E SÓ QUANDO É PRECISA.

          Um bloco de IBAN em quem não tem nada a receber é ruído. Mas a quem
          tem dinheiro A CAMINHO vale a pena avisar já, para se pedir o IBAN
          antes de o trabalho fechar — e não depois, com o dinheiro parado e o
          profissional à espera.
        */}
        {modo === "decorrer" && semComoReceber && (
          <p className="mt-2 flex items-center gap-1.5 text-xs text-amber-400">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Sem IBAN nem MB WAY — peça-lhos antes de o trabalho fechar.
          </p>
        )}
        {modo === "parado" && (
          <p className="mt-1.5 truncate font-mono text-xs text-slate-600">
            {c.iban ?? (c.mbway ? `MB WAY ${c.mbway}` : "sem IBAN nem MB WAY")}
          </p>
        )}

        {/* ── Os trabalhos por pagar, um a um ───────────────────────────── */}
        {modo === "pagar" && c.porPagar.length > 0 && (
          <div className="mt-4 border-t border-slate-800 pt-3">
            <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
              A transferir agora — feitos e confirmados
            </h4>
            <TabelaDeTrabalhos lista={c.porPagar} nome={c.nome} pagavel />
          </div>
        )}

        {/*
          O QUE ESTÁ A DECORRER — fechado, e sem botão de pagar.

          Não é dinheiro dele ainda: está do lado do cliente e só se solta
          quando o trabalho for confirmado. Um botão aqui seria um convite a
          pagar por trabalho que ainda não foi feito.

          Fechado porque ninguém faz nada com ele hoje — mas contam-se quantos
          são e quanto valem, que é o que decide se vale a pena esperar pela
          próxima transferência ou fazer já esta.
        */}
        {modo !== "parado" && c.porFinalizar.length > 0 && (
          <div className="mt-3 border-t border-slate-800 pt-3">
            <button
              onClick={() => setAbertos((a) => ({ ...a, [c.id]: !aberto }))}
              className="flex w-full items-center justify-between gap-2 text-left"
            >
              {/*
                «A DECORRER · 5 TRABALHOS · 1945,80 €» por baixo de um cartão que
                diz «1522,80 € por transferir» eram dois totais lado a lado sem
                dizer qual é qual. Diz-se o que é: ainda não se transfere.
              */}
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Ainda não se transfere · {c.porFinalizar.length}{" "}
                {c.porFinalizar.length === 1 ? "trabalho" : "trabalhos"} por fazer, por confirmar ou à espera do cliente ·{" "}
                {euros(c.totalPorFinalizar)}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform ${
                  aberto ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </button>
            {aberto && (
              <div className="mt-2">
                <TabelaDeTrabalhos lista={c.porFinalizar} nome={c.nome} pagavel={false} />
              </div>
            )}
          </div>
        )}
      </article>
    );
  }


  return (
    <section className="rounded-[28px] border border-slate-700/60 bg-slate-900/80 p-6 shadow-[0_8px_32px_rgba(0,0,0,0.28)]">
      {/*
        A CAIXA DE CORRIGIR O VALOR.

        Fecha-se pelo botão e não por clicar fora: já se perdeu trabalho a
        meio por um toque ao lado, e aqui o que se perde é um número que se
        acabou de acertar ao telefone.
      */}
      {dinheiroDe && (
        <DinheiroDoProfissional
          providerId={dinheiroDe.id}
          nome={dinheiroDe.nome}
          deve={dinheiroDe.deve}
          token={token}
          podeRegistar={mexeNoDinheiro}
          onFechar={() => setDinheiroDe(null)}
          onRegistado={() => void carregar(true)}
        />
      )}
      {aCorrigir && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl">
            <h3 className="font-[Poppins] text-lg font-bold text-white">
              Corrigir o valor
            </h3>
            <p className="mt-1 text-sm text-slate-400">
              #{aCorrigir.t.pedidoId} · {aCorrigir.nome}
            </p>
            {/* Numa mudança, a folha final (d38 v2) no lugar do valor à mão. */}
            {isMudancaType(aCorrigir.t.servico) ? (
              <FolhaFinalDaMudanca pedidoId={aCorrigir.t.pedidoId} negociacaoId={aCorrigir.t.negociacaoId} onGravado={() => void carregar(true)} comEnvioAoCliente={false} />
            ) : (<>
            <p className="mt-3 text-xs text-slate-500">
              Estava acordado {euros(aCorrigir.t.valorAcordado)}. O que ficar aqui
              refaz o que ele recebe, o que o cliente paga e a taxa da plataforma — e fica no
              histórico do pedido.
            </p>

            <label className="mt-4 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              Valor do trabalho (sem IVA)
              <input
                autoFocus
                value={aCorrigir.valor}
                onChange={(e) => setACorrigir({ ...aCorrigir, valor: e.target.value })}
                inputMode="decimal"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-lg font-bold text-white outline-none focus:border-cyan-600"
              />
            </label>

            {/* A conta refeita, antes de gravar: ver o número antes de o fixar. */}
            {Number(aCorrigir.valor.replace(",", ".")) > 0 && (
              <p className="mt-2 text-xs text-cyan-300">
                Ele passa a receber{" "}
                <strong>
                  {/* Da constante, e não de um 0,95 escrito aqui: a taxa
                      mudou uma vez e este número ficou a mentir. */}
                  {euros(quantoOProfissionalRecebe(Number(aCorrigir.valor.replace(",", "."))))}
                </strong>
                .
              </p>
            )}

            {(precisaMotivo || aCorrigir.t.confirmadoEm) && (
              <label className="mt-3 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                Porquê
                <input
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  placeholder="orçamento fechado no local"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-cyan-600"
                />
              </label>
            )}

            </>)}
            {erro && (
              <p className="mt-3 rounded-lg border border-rose-800 bg-rose-950/40 px-3 py-2 text-sm text-rose-300">
                {erro}
              </p>
            )}

            <div className="mt-4 flex gap-2">
              <button
                hidden={isMudancaType(aCorrigir.t.servico)}
                onClick={gravarValor}
                disabled={aGravar}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-acao px-4 py-2 text-sm font-semibold text-white hover:bg-acao-hover disabled:opacity-50"
              >
                {aGravar && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                Gravar
              </button>
              <button
                onClick={() => {
                  setACorrigir(null);
                  setMotivo("");
                  setPrecisaMotivo(false);
                  setErro("");
                }}
                className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-400">
            Plataforma
          </p>
          <h2 className="mt-1 font-[Poppins] text-2xl font-bold text-white">A pagar aos profissionais</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">
            {/* d236 (06-12-2026): o texto do modelo de hoje — o cliente paga ao parceiro; o que entra pelo euPago fecha-se sozinho. */}
            {TEXTO_DO_PAINEL_A_PAGAR}
          </p>
        </div>
        <button
          onClick={() => carregar()}
          className="flex items-center gap-2 rounded-xl border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Atualizar
        </button>
      </div>

      {/* O número que interessa, em cima. */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {/*
          TRÊS MONTES, e cada trabalho está exactamente num deles.

          "A carteira deve mostrar os valores já pagos, por pagar, e por
          finalizar — seriam os trabalhos acordados mas ainda não realizados."

          O do meio é o que exige acção hoje, e por isso é o que tem cor. O da
          esquerda diz o que aí vem — é o que decide se vale a pena esperar
          pela próxima transferência ou fazer já esta. O da direita é a conta
          feita, e serve para conferir.
        */}
        <div className="rounded-2xl border border-slate-700 bg-slate-950/50 px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Por finalizar
          </p>
          <p className="font-[Poppins] text-2xl font-bold text-slate-300">
            {euros(porFinalizar)}
          </p>
          <p className="text-xs text-slate-500">acordado, ainda por fazer</p>
        </div>

        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
            Por transferir
          </p>
          <p className="font-[Poppins] text-2xl font-bold text-white">{euros(total)}</p>
          <p className="text-xs text-emerald-300/70">
            {comSaldo.length} {comSaldo.length === 1 ? "profissional" : "profissionais"}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-700 bg-slate-950/50 px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Já pagos
          </p>
          <p className="font-[Poppins] text-2xl font-bold text-slate-300">{euros(jaPago)}</p>
          <p className="text-xs text-slate-500">desde o início</p>
        </div>

        {/*
          O aviso que explica o ecrã vazio dos Levantamentos: sem IBAN nem MB
          WAY, o profissional não consegue sequer PEDIR para receber. O dinheiro
          fica parado e ninguém vê porquê.
        */}
        {/* O acerto de 01-11-2026: o que ficou quitado (decisão da CLYON). */}
        {acerto && acerto.profissionais > 0 && (
          <p className="rounded-2xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-xs text-slate-400">
            Acerto de 01/11/2026: tudo quitado até esta data (decisão da CLYON) — {acerto.profissionais}{" "}
            {acerto.profissionais === 1 ? "profissional" : "profissionais"}, {acerto.dividas}{" "}
            {acerto.dividas === 1 ? "dívida" : "dívidas"}, {euros(acerto.total)} fechados.
          </p>
        )}
        {semComoPagar > 0 && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-amber-200">
                {semComoPagar} {semComoPagar === 1 ? "não tem" : "não têm"} para onde receber
              </p>
              <p className="text-xs text-amber-300/80">
                Sem IBAN nem MB WAY. Peça-lhos antes de transferir seja o que for.
              </p>
            </div>
          </div>
        )}
      </div>

      {/*
        A CONTA DA CASA.

        "Coloque também os ganhos da CLYON."

        A comissão vem das duas pontas — 5% que o cliente paga a mais e 6% que
        se desconta ao profissional (trocadas em 07-09-2026) — e por isso não
        se lê nem do que entra nem do que sai. É a diferença entre os dois, e
        não estava em lado nenhum.

        Segue os mesmos três estados do dinheiro deles, de propósito: uma
        comissão de um trabalho por fazer ainda não é ganho, é uma promessa.
        Só o número da direita está fechado dos dois lados.
      */}
      <div className="mt-4 rounded-2xl border border-cyan-500/25 bg-[#06B6D4]/[0.06] p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
            A taxa da plataforma
          </p>
          <p className="text-xs text-slate-400">
            {euros(clyon.faturado)} faturados aos clientes até hoje
          </p>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div>
            <p className="text-[11px] text-slate-500">A caminho</p>
            <p className="font-[Poppins] text-lg font-bold text-slate-300">
              {euros(clyon.porFinalizar)}
            </p>
            <p className="text-[11px] text-slate-600">de trabalho por fazer</p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500">Ganha, por liquidar</p>
            <p className="font-[Poppins] text-lg font-bold text-slate-300">
              {euros(clyon.ganha)}
            </p>
            <p className="text-[11px] text-slate-600">falta transferir a parte dele</p>
          </div>
          <div>
            <p className="text-[11px] text-cyan-300">Fechada</p>
            <p className="font-[Poppins] text-xl font-bold text-white">{euros(clyon.fechada)}</p>
            <p className="text-[11px] text-cyan-300/70">trabalho feito e pago</p>
          </div>
        </div>
      </div>

      {erro && (
        <p className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {erro}
        </p>
      )}

      {/* PROCURAR E FILTRAR — 14-10-2026. Ver `visiveis`. */}
      {carteiras.length > 0 && (
        <div className="mt-6">
          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              value={soDe}
              onChange={(e) => setSoDe(e.target.value)}
              aria-label="Filtrar por profissional"
              className={`rounded-xl border bg-slate-950 px-3 py-2.5 text-sm outline-none transition focus:border-cyan-500 sm:w-64 ${
                soDe ? "border-cyan-500 text-cyan-200" : "border-slate-700 text-slate-300"
              }`}
            >
              <option value="">Todos os profissionais</option>
              {[...carteiras]
                .sort((a, b) => a.nome.localeCompare(b.nome, "pt"))
                .map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.nome}
                  </option>
                ))}
            </select>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="Mostrar">
            {FILTROS.map((fl) => {
              const activo = mostrar === fl.id;
              return (
                <button
                  key={fl.id}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => setMostrar(fl.id)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                    activo
                      ? "border-cyan-500 bg-cyan-500/15 text-cyan-200"
                      : "border-slate-700 text-slate-300 hover:border-slate-500"
                  }`}
                >
                  {fl.rotulo}
                  <span className="tabular-nums text-slate-400"> · {contas[fl.id]}</span>
                </button>
              );
            })}
            {aFiltrar && (
              <button
                type="button"
                onClick={() => {
                  setBusca("");
                  setSoDe("");
                  setMostrar("tudo");
                }}
                className="ml-1 text-xs font-semibold text-cyan-400 hover:underline"
              >
                Limpar filtros
              </button>
            )}
          </div>
          {aFiltrar && (
            <p className="mt-2 text-xs text-slate-400" aria-live="polite">
              {nVisiveis === 0
                ? aProcurar
                  ? "Nada com isto — experimente o nome do profissional, o número do pedido ou o telefone do cliente."
                  : "Nenhum profissional neste filtro."
                : `${nVisiveis} profissiona${nVisiveis === 1 ? "l" : "is"} · ${nTrabalhos} trabalho${nTrabalhos === 1 ? "" : "s"}.`}
            </p>
          )}
        </div>
      )}

      {/*
        «A ler» só quando não há nada lido — ver a nota igual na Agenda.

        Voltar a esta secção trocava as carteiras todas por «A ler…», mesmo
        com os saldos já na memória. Quem já tem números fica a vê-los; a
        actualização entra por baixo.
      */}
      {aCarregar && carteiras.length === 0 ? (
        <p className="mt-6 text-sm text-slate-500">A ler…</p>
      ) : carteiras.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-slate-800 bg-slate-900 px-4 py-8 text-center text-sm text-slate-500">
          Ainda não há profissionais com trabalho fechado.
        </p>
      ) : (
        <>
          {/*
            ⚠️ TRÊS SECÇÕES, E NÃO UMA LISTA — 18-09-2026.

            "Muitas informações nessa tela misturadas; organize tudo de modo
            profissional."

            Estavam todos na mesma lista e com o mesmo cartão: quem tem 500 €
            à espera de transferência e quem nunca fez um trabalho ocupavam o
            mesmo espaço, cada um com o seu bloco de IBAN, de MB WAY e de
            morada fiscal. Num ecrã com dezoito profissionais, os dois que
            precisam de alguma coisa desaparecem no meio dos dezasseis que não.

            A separação é pelo GESTO, que é o que muda de um grupo para o
            outro:

              · A PAGAR    — abre-se o banco e transfere-se. Precisa do IBAN à
                             vista e do trabalho identificado;
              · A DECORRER — não se faz nada hoje. Basta saber quanto aí vem;
              · SEM NADA   — não se faz nada nunca. Só existe para se poder
                             procurar alguém, e por isso está fechado.
          */}
          {comSaldo.length > 0 && (
            <section className="mt-6">
              <h3 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-300">
                <Landmark className="h-3.5 w-3.5" aria-hidden="true" />A pagar agora ·{" "}
                {euros(aFiltrar ? somar(comSaldo.map((c) => c.totalPorPagar)) : total)}
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Trabalho feito e confirmado. Transfira no banco e marque aqui.
              </p>
              <div className="mt-3 space-y-3">
                {comSaldo.map((c) => (
                  <Cartao key={c.id} c={c} modo="pagar" />
                ))}
              </div>
            </section>
          )}

          {aDecorrer.length > 0 && (
            <section className="mt-7">
              <h3 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />A decorrer ·{" "}
                {euros(aFiltrar ? somar(aDecorrer.map((c) => c.totalPorFinalizar)) : porFinalizar)}
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Fechado com o profissional e ainda por fazer ou por confirmar. Nada a
                transferir hoje.
              </p>
              <div className="mt-3 space-y-2">
                {aDecorrer.map((c) => (
                  <Cartao key={c.id} c={c} modo="decorrer" />
                ))}
              </div>
            </section>
          )}

          {parados.length > 0 && (
            <section className="mt-7">
              {/*
                FECHADO POR OMISSÃO. São profissionais sem nada a receber e sem
                nada a caminho — não há gesto nenhum a fazer com eles. Ficam
                atrás de um clique para se poder confirmar um IBAN ou procurar
                um nome, que é a única razão para os abrir.
              */}
              <button
                onClick={() => setVerParados((v) => !v)}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-2.5 text-left transition hover:border-slate-700"
              >
                <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                  Sem movimento · {parados.length}
                </span>
                <span className="flex items-center gap-1.5 text-xs text-slate-500">
                  {verParados ? "esconder" : "ver"}
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${verParados ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />
                </span>
              </button>
              {(verParados || aFiltrar) && (
                <div className="mt-2 space-y-2">
                  {parados.map((c) => (
                    <Cartao key={c.id} c={c} modo="parado" />
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </section>
  );
}
