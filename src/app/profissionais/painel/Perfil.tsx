"use client";

import { useState, useEffect } from "react";
import { AlertTriangle, Check, ChevronRight, Eye, EyeOff, Loader2, X } from "lucide-react";
import { CATEGORIAS_DOS_PROFISSIONAIS } from "@/lib/service-categories";
import { CabecalhoDeEcra, PorPreencher } from "@/components/portal/Portal";
import {
  faltaPelaChave,
  faltasDaSeccao,
  oQueFaltaNoPerfil,
  type Falta,
} from "@/lib/perfil-por-completar";
import Nota from "@/components/Nota";
import { etiquetaDoVeiculo } from "@/lib/convite-profissional";
import EscolhaDasViaturas from "@/components/EscolhaDasViaturas";
import {
  AJUDA_DA_PROVA_DA_GUIA,
  EXEMPLO_DO_CODIGO_APA,
  EXEMPLO_DO_DESTINO_DOS_RESIDUOS,
  MAXIMO_DO_DESTINO_DOS_RESIDUOS,
  MENSAGENS_DA_PROVA,
  ROTULO_DA_PROVA_DA_GUIA,
  ROTULO_DO_CODIGO_APA,
  ROTULO_DO_DESTINO_DOS_RESIDUOS,
  avisoDoCodigoApa,
} from "@/lib/guia-de-residuos";
import AjudaDaGuia from "@/components/AjudaDaGuia";
import ApagarContaModal, { LinhaApagarConta } from "@/components/ApagarContaModal";
import { AJUDA_DO_RAIO, RAIO_MAXIMO_KM, RAIO_MINIMO_KM, raioDentroDosLimites } from "@/lib/inscricao-profissional";
import { MINIMO_DA_PALAVRA_PASSE } from "@/lib/palavra-passe-minima";
import { haQuantoTempo, mudancaDosDadosDePagamento } from "@/lib/dados-de-pagamento-mudados";
import { instanteDaBase } from "@/lib/hora-de-lisboa";
import {
  RUBRICAS_DOS_CUSTOS_FIXOS,
  custosFixosPorTrabalhoDe,
  totalDosCustosFixosAnuais,
} from "@/lib/custos-fixos-do-profissional";
import type { Perfil as PerfilTipo } from "./tipos";
import MoradaDaBase from "./MoradaDaBase";
import Avaliacoes from "./Avaliacoes";
import {
  AJUDA_DAS_FOTOGRAFIAS_DA_CARRINHA,
  MAXIMO_DE_FOTOGRAFIAS_DA_CARRINHA,
} from "@/lib/fotografias-da-carrinha";

/**
 * O perfil, em secções pequenas.
 *
 * Cada secção grava sozinha. Um formulário único com tudo lá dentro obrigava a
 * mexer no IBAN para corrigir o telefone, e um erro em qualquer campo bloqueava
 * a gravação de todos os outros — que é como se desiste de corrigir seja o que
 * for.
 *
 * A base, o raio e as categorias não são enfeite de perfil: são a regra que decide
 * que pedidos lhe chegam. Estão aqui para que mudar de área não obrigue a
 * escrever-nos — e para que ninguém deixe de receber trabalho sem perceber
 * porquê.
 */

import CartaoDoPerfil from "./CartaoDoPerfil";
import { novoModeloEmVigor } from "@/lib/novo-modelo";
import { ajudaDoMbway, rotuloDoMbway } from "@/lib/rotulo-do-mbway";
import { FRASES_DA_FATURA, FRASE_DA_GUIA } from "@/lib/perfil-fiscal";
import { REGIME_DE_IVA_EXPLICACAO, REGIME_DE_IVA_SAIBA_MAIS_ROTULO } from "@/lib/textos-aos-parceiros";

export type SeccaoDoPerfil = "dados" | "servicos" | "faturacao" | "banco" | "seguranca";

const TITULOS: Record<SeccaoDoPerfil, string> = {
  dados: "Perfil",
  servicos: "Serviços e raio",
  faturacao: "Faturação e IVA",
  banco: "Conta bancária",
  seguranca: "Palavra-passe",
};

function Campo({
  etiqueta,
  children,
  ajuda,
  falta,
}: {
  etiqueta: string;
  children: React.ReactNode;
  ajuda?: string;
  /**
   * O que acontece por este campo estar vazio. Presente = põe o triângulo ao
   * lado do rótulo e escreve a razão por baixo, em âmbar.
   */
  falta?: string;
}) {
  return (
    <label className="block">
      <span className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
        {etiqueta}
        {falta && <PorPreencher dica={falta} />}
      </span>
      <div className="mt-1.5">{children}</div>
      {/* A razão fica POR BAIXO da caixa, e não num balão: num telemóvel não há
          rato para pousar em cima de um triângulo. */}
      {falta && <span className="mt-1 block text-xs leading-relaxed text-amber-700">{falta}</span>}
      {ajuda && <span className="mt-1 block text-xs text-slate-500">{ajuda}</span>}
    </label>
  );
}

/** O rótulo pequeno dos campos dos custos, com o triângulo quando está vazio. */
function EtiquetaDoCusto({ texto, falta }: { texto: string; falta?: Falta }) {
  return (
    <span className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-600">
      {texto}
      {falta && <PorPreencher dica={falta.porque} />}
    </span>
  );
}

/**
 * OS DADOS DE PAGAMENTO MUDARAM — d1, 12-11-2026.
 *
 * O mesmo que os Levantamentos do backoffice mostram antes de transferir:
 * «IBAN mudado há X dias» (forte nos primeiros 7) e o titular que não bate com
 * o nome. Se não foi ele, é aqui que dá por isso.
 */
function AvisoDosDadosDePagamento({ em, titularBate }: { em: string | null; titularBate: boolean | null }) {
  const mudanca = mudancaDosDadosDePagamento(instanteDaBase(em));
  if (!mudanca && titularBate !== false) return null;
  return (
    <div className="space-y-2">
      {mudanca && (
        <p
          className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${
            mudanca.recente ? "border-amber-300 bg-amber-50 text-amber-900" : "border-slate-200 bg-slate-50 text-slate-700"
          }`}
        >
          {mudanca.recente && <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />}
          <span>
            <strong className="font-semibold">IBAN mudado {haQuantoTempo(mudanca.dias)}</strong> (IBAN, titular ou MB
            WAY). Se não reconhece esta mudança, fale connosco já.
          </span>
        </p>
      )}
      {titularBate === false && (
        <p className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            <strong className="font-semibold">O titular não bate com o nome da conta.</strong> Confirme o nome tal como
            está no banco: uma transferência para um nome que não confere pode ser devolvida.
          </span>
        </p>
      )}
    </div>
  );
}

/**
 * O QUE FALTA NESTA SECÇÃO, À CABEÇA DELA.
 *
 * O cartão do menu diz que falta; aqui diz-se o quê, ao lado do sítio onde se
 * resolve. Sem isto, quem carrega no aviso chega a um ecrã com quinze campos e
 * fica à procura de qual deles era.
 */
function AvisoDaSeccao({
  faltas,
  onComoFunciona,
}: {
  faltas: Falta[];
  onComoFunciona?: () => void;
}) {
  if (faltas.length === 0) return null;
  const travoes = faltas.filter((f) => f.peso === "essencial");
  return (
    <div
      className={`mb-4 rounded-xl border p-3 ${
        travoes.length > 0 ? "border-amber-300 bg-amber-50" : "border-slate-200 bg-slate-50"
      }`}
    >
      <p className="flex items-center gap-2 text-sm font-semibold text-[#0B1929]">
        <AlertTriangle
          className={`h-4 w-4 shrink-0 ${
            travoes.length > 0 ? "text-amber-600" : "text-slate-400"
          }`}
          aria-hidden="true"
        />
        {faltas.length === 1 ? "Falta um campo aqui" : `Faltam ${faltas.length} campos aqui`}
      </p>
      <ul className="mt-1.5 space-y-1">
        {faltas.map((f) => (
          <li key={f.chave} className="text-xs leading-relaxed text-slate-600">
            <strong className="font-semibold text-slate-800">{f.rotulo}</strong> — {f.porque}
          </li>
        ))}
      </ul>
      {onComoFunciona && (
        <button
          type="button"
          onClick={onComoFunciona}
          className="mt-2 flex items-center gap-1 text-xs font-semibold text-cyan-700 underline-offset-2 hover:underline"
        >
          O que é que isto muda
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

const CAIXA =
  "w-full rounded-xl border-2 border-gray-300 bg-white px-4 py-3 text-base text-slate-900 outline-none transition focus:border-cyan-600";

function Interruptor({
  ligado,
  onMudar,
  etiqueta,
  descricao,
}: {
  ligado: boolean;
  onMudar: (v: boolean) => void;
  etiqueta: string;
  descricao?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      onClick={() => onMudar(!ligado)}
      className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-3 text-left transition active:bg-slate-50"
    >
      <span className="flex-1">
        <span className="block text-sm font-medium text-slate-800">{etiqueta}</span>
        {descricao && <span className="block text-xs text-slate-500">{descricao}</span>}
      </span>
      <span
        className={`relative h-7 w-12 shrink-0 rounded-full transition ${
          ligado ? "bg-acao" : "bg-slate-300"
        }`}
      >
        <span
          className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${
            ligado ? "left-6" : "left-1"
          }`}
        />
      </span>
    </button>
  );
}

export default function Perfil({
  seccao,
  perfil,
  onVoltar,
  onGravado,
  onComoFunciona,
}: {
  seccao: SeccaoDoPerfil;
  perfil: PerfilTipo;
  onVoltar: () => void;
  onGravado: () => void;
  onComoFunciona?: () => void;
}) {
  const [dados, setDados] = useState<PerfilTipo>(perfil);
  const [mexeuNasViaturas, setMexeuNasViaturas] = useState(false);
  // A margem que vale sem a dele: a de referência da CLYON, que a rota do
  // perfil manda (a das Configs, d11, 28-10-2026). Era «40» escrito aqui.
  const margemDeReferencia =
    typeof perfil.margemDeReferenciaPercent === "number" ? perfil.margemDeReferenciaPercent : null;
  const [aGravar, setAGravar] = useState(false);
  const [erro, setErro] = useState("");
  /*
   * A hora a que gravou, não um "já gravei".
   *
   * Era um booleano, e uma vez verdadeiro o botão dizia "Guardado" até alguém
   * mexer num campo. Quem voltasse a este ecrã encontrava-o a dizer que estava
   * guardado sem ter carregado em nada — e quem carregasse duas vezes seguidas
   * não via diferença entre a primeira e a segunda. Com a hora, a confirmação
   * é sempre de uma gravação concreta.
   */
  const [gravadoAs, setGravadoAs] = useState<Date | null>(null);
  /*
   * ELE ESCOLHEU O REGIME NESTE ECRÃ? — d19, 13-11-2026. Só então a gravação
   * leva `confirmarRegime` e o regime fica confirmado; gravar o NIF ou a morada
   * não responde por ele à pergunta «com IVA ou isento?».
   */
  const [regimeEscolhido, setRegimeEscolhido] = useState(false);
  // d56: o «Saiba mais» do regime — fechado por omissão.
  const [regimeSaibaMais, setRegimeSaibaMais] = useState(false);

  // Palavra-passe — não vive no perfil, tem rota própria.
  const [actual, setActual] = useState("");
  const [nova, setNova] = useState("");
  const [aVer, setAVer] = useState(false);
  const [aApagarConta, setAApagarConta] = useState(false);
  // A palavra-passe que confirma uma mudança do IBAN, do titular ou do MB WAY (d1, 12-11-2026).
  const [palavraPasseDoBanco, setPalavraPasseDoBanco] = useState("");

  /*
   * Cada secção responde por si.
   *
   * O estado era partilhado pelas cinco: gravar os dados e passar a "Serviços
   * e zonas" mostrava lá o botão já a dizer "Guardado", sobre alterações que
   * ninguém tinha enviado.
   */
  useEffect(() => {
    setGravadoAs(null);
    setErro("");
  }, [seccao]);

  function mudar<K extends keyof PerfilTipo>(campo: K, valor: PerfilTipo[K]) {
    setDados((d) => ({ ...d, [campo]: valor }));
    // Mexer num campo apaga a confirmação: o que está no ecrã deixou de ser o
    // que está gravado, e continuar a dizer "guardado" seria mentira.
    setGravadoAs(null);
    setErro("");
  }

  async function gravar(corpo: Record<string, unknown>) {
    setAGravar(true);
    setErro("");
    try {
      const res = await fetch("/api/profissionais/perfil", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corpo),
      });
      const r = await res.json();
      if (!res.ok) {
        // Uma sessão que expirou não é um erro do formulário. Dizer-lhe
        // "Não autenticado" ao lado dos campos deixava-a a procurar o que
        // tinha escrito de errado — quando o que precisa é de voltar a entrar.
        /*
         * O 401 da palavra-passe dos dados de pagamento (d1, 12-11-2026) traz
         * um `codigo` e diz o que falta; o 401 sem ele é a sessão que expirou.
         */
        setErro(
          res.status === 401 && !r.codigo
            ? "A sua sessão expirou. Volte a entrar e grave outra vez."
            : (r.error ?? "Não foi possível guardar."),
        );
        return;
      }
      setGravadoAs(new Date());
      setPalavraPasseDoBanco("");
      onGravado();
    } catch {
      setErro("Sem ligação. O que escreveu não se perdeu — tente outra vez.");
    } finally {
      setAGravar(false);
    }
  }

  async function mudarPalavraPasse() {
    setAGravar(true);
    setErro("");
    try {
      const res = await fetch("/api/profissionais/palavra-passe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actual, nova }),
      });
      const r = await res.json();
      if (!res.ok) {
        setErro(
          res.status === 401
            ? "A sua sessão expirou. Volte a entrar e tente outra vez."
            : (r.error ?? "Não foi possível mudar."),
        );
        return;
      }
      setActual("");
      setNova("");
      setGravadoAs(new Date());
    } catch {
      setErro("Sem ligação. O que escreveu não se perdeu — tente outra vez.");
    } finally {
      setAGravar(false);
    }
  }

  /*
   * A resposta fica colada ao botão.
   *
   * O erro era desenhado no topo do ecrã e o botão está no fundo. Num
   * telemóvel, carregar em "Guardar" e falhar não mostrava nada: a mensagem
   * vermelha nascia acima do que se estava a ver. Ficava a ideia de que o
   * botão não fazia nada — que é pior do que um erro, porque leva a pessoa a
   * carregar outra vez.
   */
  const Guardar = ({ onClick, rotulo = "Guardar" }: { onClick: () => void; rotulo?: string }) => (
    <div className="mt-5">
      <button
        onClick={onClick}
        disabled={aGravar}
        className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-acao text-base font-bold text-white transition active:bg-acao-hover disabled:opacity-40"
      >
        {aGravar && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
        {aGravar ? "A guardar…" : rotulo}
      </button>

      {/* Uma região viva: quem ouve o ecrã em vez de o ver recebe o mesmo. */}
      <div aria-live="polite" className="min-h-[1.5rem]">
        {erro ? (
          <p className="mt-2 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            <X className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong className="font-semibold">Não foi guardado.</strong> {erro}
            </span>
          </p>
        ) : gravadoAs ? (
          <p className="mt-2 flex items-center justify-center gap-1.5 text-sm font-semibold text-emerald-700">
            <Check className="h-4 w-4" aria-hidden="true" />
            Guardado às{" "}
            {gravadoAs.toLocaleTimeString("pt-PT", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit" })}
            {/* Os custos mudam a sugestão de cada pedido; o painel já os foi
                buscar — a pessoa não tem de recarregar nada. */}
            {seccao === "servicos" && " · os seus trabalhos já estão recalculados"}
          </p>
        ) : null}
      </div>
    </div>
  );

  /*
   * O QUE FALTA, CONTADO SOBRE O QUE ELE ESTÁ A ESCREVER — e não sobre o que
   * está gravado.
   *
   * A conta corre sobre `dados`, o estado local, e por isso o triângulo apaga-
   * -se no instante em que ele preenche o campo, sem esperar por gravar. O
   * painel lá fora conta sobre o perfil gravado, e é ele que manda no menu: os
   * dois só discordam enquanto houver alterações por guardar, que é
   * exactamente o que se quer dizer.
   */
  const faltas = oQueFaltaNoPerfil(dados);
  const faltasAqui = seccao === "seguranca" ? [] : faltasDaSeccao(faltas, seccao);
  const falta = (chave: string) => faltaPelaChave(faltas, chave);
  const porque = (chave: string) => falta(chave)?.porque;

  return (
    <>
      <CabecalhoDeEcra titulo={TITULOS[seccao]} onVoltar={onVoltar} />

      <AvisoDaSeccao faltas={faltasAqui} onComoFunciona={onComoFunciona} />

      {/*
        O CARTAO DELE, no topo e so nos dados.

        "Quero que deixe esse perfil mais pro, com coisas legais para eles."
        O perfil era um formulario; isto e a outra metade — o que ele
        construiu, dito por numeros que ja existiam.
      */}
      {seccao === "dados" && (
        <CartaoDoPerfil
          nome={dados.nome}
          conta={{
            media: dados.avaliacao ?? null,
            quantasAvaliacoes: dados.quantasAvaliacoes ?? 0,
            trabalhosConcluidos: dados.trabalhosConcluidos ?? 0,
          }}
          fotoViaturaUrl={dados.fotoViaturaUrl}
          tipoVeiculo={dados.tipoVeiculo}
        />
      )}

      <section className="rounded-2xl border border-[#E2EEF3] bg-white p-5 shadow-sm">
        {/* ── Dados ────────────────────────────────────────────────────────── */}
        {seccao === "dados" && (
          <div className="space-y-4">
            <Campo etiqueta="Nome ou empresa">
              <input
                className={CAIXA}
                value={dados.nome}
                onChange={(e) => mudar("nome", e.target.value)}
              />
            </Campo>

            <Campo etiqueta="Telefone" falta={porque("telefone")}>
              <div className="flex">
                {/* O prefixo fixo evita a dúvida de escrever +351 ou não — e é
                    o que faz o número ficar sempre no mesmo formato na base. */}
                <span className="flex items-center rounded-l-xl border-2 border-r-0 border-gray-300 bg-slate-50 px-3 text-base font-medium text-slate-500">
                  +351
                </span>
                <input
                  className={`${CAIXA} rounded-l-none`}
                  inputMode="tel"
                  value={dados.telefone}
                  onChange={(e) => mudar("telefone", e.target.value)}
                />
              </div>
            </Campo>

            {/*
              A MORADA DA BASE, ESCOLHIDA DE UMA LISTA.

              Chamava-se «Cidade de base» e era uma caixa vazia. Aceitou «Rua
              dos Jasmins Amora», o servidor tentou localizar aquela frase como
              se fosse o nome de uma terra, e a base foi parar a Palmela. A
              partir daí todas as distâncias saíram erradas — sem nada no ecrã
              a dizê-lo. Aparecia a 5,6 km de um trabalho que fica a 33.
            */}
            <Campo
              etiqueta="Morada da base"
              falta={porque("base-no-mapa")}
              ajuda="É daqui que contamos a distância a cada trabalho, e o seu raio de ação."
            >
              <MoradaDaBase
                className={CAIXA}
                valor={dados.cidade}
                lat={dados.baseLat}
                lng={dados.baseLng}
                onMudar={(b) =>
                  setDados((d) => ({ ...d, cidade: b.morada, baseLat: b.lat, baseLng: b.lng }))
                }
              />
            </Campo>

            <Campo etiqueta="Email" ajuda="É com este email que entra. Para o mudar, fale connosco.">
              {/*
                TEXTO, E NAO UM CAMPO DESACTIVADO.

                Um `<input disabled>` nao recebe foco, nao rola e nao se
                selecciona: num telemovel, um email mais comprido do que a
                caixa fica com o fim inalcancavel — e a ajuda ao lado diz
                que e com ele que ele entra. Era o unico dado que ele foi ali
                confirmar e o unico que nao conseguia ler inteiro.
              */}
              <p className={`${CAIXA} break-all bg-slate-50 text-slate-500`}>{dados.email}</p>
            </Campo>

            {/*
              A VIATURA.

              "Vamos adicionar a opção de colocar a foto do camião no perfil,
              para nós sabermos qual é o camião/carrinha." O `tipoVeiculo` ja
              existia e diz «carrinha» — uma palavra que nao distingue uma
              carrinha de caixa aberta de uma fechada, e e essa diferenca que
              decide se um sofa apanha chuva.

              Sobe e grava de uma vez, na propria rota: uma fotografia que
              sobe e fica a espera do Guardar e uma fotografia que se perde.
            */}
            {/*
              AS AVALIACOES, DENTRO DO PERFIL — 14-09-2026.

              "Vamos levar as avaliações para dentro do perfil." Eram uma
              linha de menu a parte, e o perfil era um formulario sem nada
              dele la dentro.
            */}
            <Avaliacoes
              avaliacoes={dados.ultimasAvaliacoes ?? []}
              media={dados.avaliacao ?? null}
              quantas={dados.quantasAvaliacoes ?? 0}
              dentroDoPerfil
            />

            {/*
              A MEDIDA DA CARRINHA — 29-09-2026.

              "Os profissionais devem responder se a carrinha deles é pequena,
              média ou grande, e vamos usar essa informação para dizer o valor
              por carga exclusivo para a conta dele."

              O campo já existia na base e vinha da candidatura; o que não
              havia era forma de ele o corrigir. E passou a valer dinheiro: é
              ele que decide o valor por carga que este profissional vê num
              pedido pago à viagem. Quem comprou uma carrinha maior tem de
              poder dizê-lo sem telefonar para cá.

              A explicação fica ao lado do campo, e não numa nota escondida:
              um campo que muda preços e não diz que os muda é um campo que
              ninguém preenche com atenção.
            */}
            {/*
              AS VIATURAS DA LISTA ÚNICA — d36 (02-12-2026). As mesmas três que o
              cliente lê na proposta (`viaturas.ts`), uma ou mais, ou «Não
              tenho viatura própria». Quem só tinha o tipo antigo sem
              equivalente (carrinha pequena, vários) vê-o por baixo, até
              escolher.
            */}
            <div>
              <EscolhaDasViaturas
                valor={dados.viaturas ?? []}
                aoMudar={(v) => {
                  setMexeuNasViaturas(true);
                  mudar("viaturas", v);
                }}
              />
              {(dados.viaturas ?? []).length === 0 && dados.tipoVeiculo && (
                <p className="mt-1 text-xs text-slate-500">
                  Antes tinha indicado: {etiquetaDoVeiculo(dados.tipoVeiculo)}. Diga-nos com que viaturas trabalha.
                </p>
              )}
              <p className="mt-1 text-xs text-slate-500">
                A maior decide o valor por carga que vê nos pedidos pagos à viagem.
              </p>
            </div>

            <FotoDaViatura
              falta={porque("fotografias-da-carrinha")}
              fotos={dados.fotosViatura ?? (dados.fotoViaturaUrl ? [dados.fotoViaturaUrl] : [])}
              onMudou={(urls) =>
                setDados((d) => ({ ...d, fotosViatura: urls, fotoViaturaUrl: urls[0] ?? null }))
              }
            />

            <Guardar
              onClick={() =>
                gravar({
                  nome: dados.nome,
                  telefone: dados.telefone,
                  cidade: dados.cidade,
                  baseLat: dados.baseLat,
                  baseLng: dados.baseLng,
                  // As viaturas só vão quando há alguma, ou quando ele mexeu nelas (d36).
                  ...((dados.viaturas ?? []).length > 0 || mexeuNasViaturas ? { viaturas: dados.viaturas ?? [] } : {}),
                })
              }
            />
          </div>
        )}

        {/* ── Serviços e raio ─────────────────────────────────────────────── */}
        {seccao === "servicos" && (
          <div className="space-y-5">
            <div>
              <span className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
                O que faz
                {porque("categorias") && <PorPreencher dica={porque("categorias") as string} />}
              </span>
              {porque("categorias") && (
                <span className="mt-1 block text-xs leading-relaxed text-amber-700">
                  {porque("categorias")}
                </span>
              )}
              <div className="mt-2 grid grid-cols-1 gap-2">
                {/*
                  SÓ OS SERVIÇOS DO PLANO — 27-10-2026 (d12); UMA SÓ LISTA
                  desde 29-10-2026 (`CATEGORIAS_DOS_PROFISSIONAIS`), a mesma do
                  backoffice, da inscrição e da app Pro. Uma categoria antiga
                  (montagem, jardinagem) fica gravada como estava.
                */}
                {CATEGORIAS_DOS_PROFISSIONAIS.map((c) => {
                  const activo = dados.categorias.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        mudar(
                          "categorias",
                          activo
                            ? dados.categorias.filter((x) => x !== c.id)
                            : [...dados.categorias, c.id],
                        )
                      }
                      aria-pressed={activo}
                      className={`flex min-h-[48px] items-center gap-3 rounded-xl border-2 px-4 text-left transition ${
                        activo ? "border-cyan-600 bg-cyan-50" : "border-slate-200 bg-white"
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 ${
                          activo ? "border-acao bg-acao" : "border-slate-300"
                        }`}
                      >
                        {activo && <Check className="h-3.5 w-3.5 text-white" aria-hidden="true" />}
                      </span>
                      <span className="text-sm font-medium text-slate-800">
                        {c.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/*
              AS ZONAS SAÍRAM DAQUI.

              Eram uma lista de nomes escrita à mão — "palmela, montijo,
              seixal" — que tentava dizer o mesmo que o raio já diz, e pior:
              um acento trocado ou um concelho a fingir de freguesia bastava
              para um trabalho ao lado não chegar. Aconteceu a sério com uma
              recolha em Lisboa que ninguém recebeu, tendo um profissional a
              35 km com raio de 125.

              Hoje o raio chega: as coordenadas do pedido são procuradas e
              guardadas no momento do envio. Ficam duas perguntas em vez de
              três, e as duas são objectivas — o que faz, e até onde vai.
            */}
            <div>
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-medium text-slate-700">Raio de ação</span>
                <span className="text-lg font-bold text-cyan-700">{dados.raioKm} km</span>
              </div>
              <input
                type="range"
                min={RAIO_MINIMO_KM}
                max={RAIO_MAXIMO_KM}
                value={raioDentroDosLimites(dados.raioKm) ?? RAIO_MINIMO_KM}
                onChange={(e) => mudar("raioKm", raioDentroDosLimites(e.target.value) ?? RAIO_MINIMO_KM)}
                /* `h-11`: a calha nativa tem 16 px, e e ela que decide que trabalhos lhe chegam. */
                className="mt-2 h-11 w-full cursor-pointer accent-cyan-600"
                aria-label="Raio de ação em quilómetros"
              />
              <div className="flex justify-between text-xs text-slate-400">
                <span>{RAIO_MINIMO_KM} km</span>
                <span>{RAIO_MAXIMO_KM} km</span>
              </div>
              <p className="mt-1 text-xs text-slate-500">{AJUDA_DO_RAIO}</p>
            </div>

            {/*
              OS CUSTOS DELE.

              A sugestão de valor que ele vê em cada pedido é a conta da CLYON
              feita para ele: os quilómetros são os dele, sempre; o custo por
              km, o custo por hora e o tamanho da equipa são os de referência
              da CLYON — a não ser que os ponha aqui. Todos opcionais: vazio
              é «usar a referência».
            */}
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="text-sm font-medium text-slate-800">Os meus custos</p>
              {/* O triângulo e esta frase têm de dizer o mesmo. Dizia só «deixe
                  vazio para usar a referência», e um campo assinalado ao lado de
                  uma frase que diz que pode ficar vazio é uma contradição. */}
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                Entram na sugestão de valor de cada pedido. Pode deixar vazio: aí entra a
                referência da CLYON — que é o custo de um profissional médio, e não o seu.
              </p>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="block">
                  <EtiquetaDoCusto texto="Custo por km (€)" falta={falta("custo-km")} />
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.05"
                    min={0.05}
                    max={5}
                    placeholder="0,50"
                    value={dados.custoKm ?? ""}
                    onChange={(e) => mudar("custoKm", e.target.value === "" ? null : Number(e.target.value))}
                    className={CAIXA}
                  />
                </label>
                <label className="block">
                  <EtiquetaDoCusto
                    texto="Custo por hora e pessoa (€)"
                    falta={falta("custo-hora")}
                  />
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.5"
                    min={3}
                    max={60}
                    placeholder="9"
                    value={dados.custoHoraPessoa ?? ""}
                    onChange={(e) =>
                      mudar("custoHoraPessoa", e.target.value === "" ? null : Number(e.target.value))
                    }
                    className={CAIXA}
                  />
                </label>
                <label className="block">
                  <EtiquetaDoCusto texto="Pessoas na equipa" falta={falta("pessoas")} />
                  <input
                    type="number"
                    inputMode="numeric"
                    step="1"
                    min={1}
                    max={10}
                    placeholder="3"
                    value={dados.pessoasNaEquipa ?? ""}
                    onChange={(e) =>
                      mudar("pessoasNaEquipa", e.target.value === "" ? null : Number(e.target.value))
                    }
                    className={CAIXA}
                  />
                </label>
              </div>

              {/*
                O TEMPO DE UM TRABALHO, DITO POR ELE.

                "Vamos adicionar também o tempo médio para a realização de um
                trabalho, entre deslocação e coleta — assim não usaremos esse
                dado pela IA e sim o estipulado pelo pro." Vazio, a conta usa
                a estimativa do simulador (itens, andares, elevador).
              */}
              <div className="mt-4">
                <label className="block sm:w-1/2">
                  <EtiquetaDoCusto
                    texto="Tempo médio por trabalho (horas)"
                    falta={falta("horas")}
                  />
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.25"
                    min={0.25}
                    max={24}
                    placeholder="ex.: 2,5"
                    value={dados.horasPorTrabalho ?? ""}
                    onChange={(e) =>
                      mudar("horasPorTrabalho", e.target.value === "" ? null : Number(e.target.value))
                    }
                    className={CAIXA}
                  />
                </label>
                <p className="mt-1 text-xs text-slate-500">
                  Deslocação e recolha incluídas. Com isto preenchido, a conta usa o seu tempo
                  em vez de o estimar a partir do pedido.
                </p>
              </div>

              {/*
                OS CUSTOS FIXOS, EM EUROS POR ANO.

                "Via Verde, manutenção, IUC, inspecção e seguro — ele pode
                responder com os valores anuais e o site calcula o valor por
                trabalho." Pede-se o que ele sabe de cor, o que paga por ano,
                e o divisor — quantos trabalhos faz por mês. A conta por
                trabalho aparece logo por baixo, para ele ver o que os
                números dele dão antes de gravar.
              */}
              <p className="mt-5 flex items-center gap-1.5 text-sm font-medium text-slate-800">
                Custos fixos, por ano
                {porque("custos-fixos") && (
                  <PorPreencher dica={porque("custos-fixos") as string} />
                )}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                O que paga tenha ou não trabalho. O site divide pelos trabalhos que faz
                num ano e põe a parte de cada trabalho na conta.
              </p>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {RUBRICAS_DOS_CUSTOS_FIXOS.map(({ chave, rotulo }) => (
                  <label key={chave} className="block">
                    <span className="mb-1 block text-xs font-medium text-slate-600">{rotulo} (€/ano)</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="10"
                      min={0}
                      max={50000}
                      placeholder="0"
                      value={dados.custosFixosAnuais?.[chave] ?? ""}
                      onChange={(e) => {
                        const v = e.target.value === "" ? null : Number(e.target.value);
                        setDados((d) => ({
                          ...d,
                          custosFixosAnuais: { ...(d.custosFixosAnuais ?? {}), [chave]: v },
                        }));
                        setGravadoAs(null);
                        setErro("");
                      }}
                      className={CAIXA}
                    />
                  </label>
                ))}
                <label className="block">
                  <EtiquetaDoCusto
                    texto="Trabalhos por mês"
                    falta={falta("trabalhos-por-mes")}
                  />
                  <input
                    type="number"
                    inputMode="numeric"
                    step="1"
                    min={1}
                    max={300}
                    placeholder="20"
                    value={dados.trabalhosPorMes ?? ""}
                    onChange={(e) =>
                      mudar("trabalhosPorMes", e.target.value === "" ? null : Number(e.target.value))
                    }
                    className={CAIXA}
                  />
                </label>
              </div>
              {(() => {
                // A mesma conta que o servidor faz, para ele ver antes de gravar.
                const anual = totalDosCustosFixosAnuais(dados.custosFixosAnuais);
                if (anual == null || anual <= 0) return null;
                const porMes = dados.trabalhosPorMes ?? null;
                const porTrabalho = custosFixosPorTrabalhoDe(anual, porMes);
                return (
                  <p className="mt-2 text-xs text-slate-600">
                    {anual.toFixed(2).replace(".", ",")} € por ano
                    {porTrabalho != null && porMes
                      ? ` ÷ ${porMes * 12} trabalhos = ${porTrabalho.toFixed(2).replace(".", ",")} € por trabalho`
                      : " — indique os trabalhos por mês para o site dividir"}
                  </p>
                );
              })()}

              {/*
                A MARGEM, NUMA BARRA COMO A DO RAIO.

                "Taxa de lucro desejada, colocada pelo pro através de linha
                como no raio de distância." Sem valor gravado a barra começa
                na margem de referência da CLYON, a que a rota do perfil manda.
              */}
              <div className="mt-5">
                <div className="flex items-baseline justify-between">
                  <span className="flex items-center gap-1.5 text-sm font-medium text-slate-800">
                    Margem de lucro desejada
                    {porque("margem") && <PorPreencher dica={porque("margem") as string} />}
                  </span>
                  <span className="text-lg font-bold text-cyan-700">
                    {(dados.margemPercent ?? margemDeReferencia) != null ? `${dados.margemPercent ?? margemDeReferencia} %` : "—"}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={dados.margemPercent ?? margemDeReferencia ?? 0}
                  onChange={(e) => mudar("margemPercent", Number(e.target.value))}
                  className="mt-2 h-11 w-full cursor-pointer accent-cyan-600"
                  aria-label="Margem de lucro desejada em percentagem"
                />
                <div className="flex justify-between text-xs text-slate-400">
                  <span>0 %</span>
                  <span>100 %</span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Sobre o custo mínimo de cada trabalho. A sugestão de valor propõe custo mais
                  esta margem.
                  {margemDeReferencia != null &&
                    ` Sem a sua, entra a de referência da CLYON: ${margemDeReferencia} %.`}
                </p>
              </div>

              {/*
                O SEGURO DE RISCO.

                "Vamos acrescentar uma taxa de seguro de risco — não sei como
                funciona, deixo-te planear." Um transportador parte um móvel,
                um cliente cancela à porta, uma viagem sai em vão: são perdas
                que não têm linha nos custos e que, ao fim do ano, saem da
                margem. A forma honesta de as contar é uma percentagem dos
                custos directos de cada trabalho (combustível e pessoal), que
                entra no custo mínimo ANTES da margem — a margem é lucro, isto
                é reserva. Cinco por cento é um ponto de partida razoável para
                recolhas; mudanças com peças frágeis pedem mais.
              */}
              <div className="mt-5">
                <div className="flex items-baseline justify-between">
                  <span className="flex items-center gap-1.5 text-sm font-medium text-slate-800">
                    Seguro de risco
                    {porque("risco") && <PorPreencher dica={porque("risco") as string} />}
                  </span>
                  <span className="text-lg font-bold text-cyan-700">{dados.riscoPercent ?? 0} %</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={25}
                  step={1}
                  value={dados.riscoPercent ?? 0}
                  onChange={(e) => mudar("riscoPercent", Number(e.target.value))}
                  className="mt-2 h-11 w-full cursor-pointer accent-cyan-600"
                  aria-label="Seguro de risco em percentagem dos custos directos"
                />
                <div className="flex justify-between text-xs text-slate-400">
                  <span>0 %</span>
                  <span>25 %</span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Uma reserva para partidos, cancelamentos e viagens em vão: esta percentagem
                  do combustível e do pessoal de cada trabalho entra no custo mínimo, antes da
                  margem. Cinco por cento é um ponto de partida razoável.
                </p>
              </div>
            </div>

            <Guardar
              onClick={() =>
                gravar({
                  categorias: dados.categorias,
                  cidade: dados.cidade,
                  baseLat: dados.baseLat,
                  baseLng: dados.baseLng,
                  raioKm: dados.raioKm,
                  custoKm: dados.custoKm ?? null,
                  custoHoraPessoa: dados.custoHoraPessoa ?? null,
                  pessoasNaEquipa: dados.pessoasNaEquipa ?? null,
                  custosFixosAnuais: dados.custosFixosAnuais ?? null,
                  trabalhosPorMes: dados.trabalhosPorMes ?? null,
                  margemPercent: dados.margemPercent ?? null,
                  horasPorTrabalho: dados.horasPorTrabalho ?? null,
                  riscoPercent: dados.riscoPercent ?? null,
                })
              }
            />

            <Nota titulo="É isto que decide o que lhe chega" comecaAberta>
              Um pedido só lhe aparece se for de um serviço que faz e se a morada ficar
              até {dados.raioKm} km da sua base. Apertar demasiado o raio ou tirar uma
              categoria faz o trabalho deixar de aparecer sem nada avisar.
            </Nota>
          </div>
        )}

        {/* ── Faturação ────────────────────────────────────────────────────── */}
        {seccao === "faturacao" && (
          <div className="space-y-4">
            {/*
              O PERFIL FISCAL COMO O CLIENTE O VÊ — d10, desde 15-11-2026 (paridade
              com a app Pro): o tipo de fatura e a guia, nas propostas dele.
            */}
            {novoModeloEmVigor() && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
                <p className="font-semibold text-slate-900">Como o cliente o vê ao escolher</p>
                <p className="mt-1 text-slate-700">
                  {dados.regimeIva === "normal"
                    ? FRASES_DA_FATURA.com_iva
                    : dados.regimeIva === "isento"
                      ? FRASES_DA_FATURA.isento
                      : FRASES_DA_FATURA.a_confirmar}
                  {dados.emiteGuiaTransporte && dados.guiaVerificada ? ` · ${FRASE_DA_GUIA}` : ""}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Cada parceiro emite ao cliente a fatura do seu trabalho. Guarde o regime de IVA para ficar confirmado.
                </p>
              </div>
            )}
            {/*
              «HÁ CLIENTES QUE SÓ CONTRATAM QUEM PASSA FATURA» SAIU — 29-09-2026.
              Desde 22-09-2026 a factura ao cliente é emitida pela parceira da
              CLYON, seja quem for o profissional: marcar ou não esta caixa já
              não muda os pedidos que lhe chegam nem os avisos que vê.
            */}
            <Interruptor
              ligado={dados.emiteFatura}
              onMudar={(v) => mudar("emiteFatura", v)}
              etiqueta="Emito fatura"
              descricao="Não muda os pedidos que lhe chegam."
            />

            {/*
              O NIF E A MORADA FISCAL SAEM DE TRÁS DO INTERRUPTOR.
              
              "Falta a opção de colocar a morada fiscal, que é muitas vezes
              diferente da actual."
              
              Estavam aqui — mas só apareciam a quem ligasse «Emito fatura».
              Fazia sentido enquanto isto era só sobre facturas; deixou de
              fazer no dia em que passámos a pagar a estas pessoas.
              
              Quem recebe dinheiro tem de ser identificável, passe factura ou
              não: é o NIF e a morada que respondem por quem recebeu, se
              alguém um dia perguntar. O TRSul tem 57 € a receber e a ficha
              dele diz «sem NIF · morada fiscal por indicar», porque não liga
              um interruptor que não lhe diz respeito.
              
              O regime de IVA ficava atrás dele; desde 13-11-2026 (d19) também
              sai, porque no modelo de 15-11 todos o confirmam.
            */}
            <Campo etiqueta="NIF" falta={porque("nif")}>
              <input
                className={CAIXA}
                inputMode="numeric"
                value={dados.nif}
                onChange={(e) => mudar("nif", e.target.value)}
              />
            </Campo>

            {/* A morada da declaração de actividade. Pode não ser a cidade
                onde trabalha — essa serve para calcular distâncias, esta vai
                na fatura e é a que responde por quem recebeu o dinheiro. */}
            <Campo
              etiqueta="Morada fiscal"
              falta={porque("morada-fiscal")}
              ajuda="A da declaração de atividade. Muitas vezes não é onde trabalha."
            >
              <input
                className={CAIXA}
                value={dados.moradaFiscal}
                onChange={(e) => mudar("moradaFiscal", e.target.value)}
                placeholder="Rua e número, andar"
                autoComplete="street-address"
              />
            </Campo>

            <div className="grid grid-cols-[minmax(0,7.5rem)_1fr] gap-3">
              <Campo etiqueta="Código postal">
                <input
                  className={CAIXA}
                  inputMode="numeric"
                  value={dados.codigoPostalFiscal}
                  onChange={(e) => mudar("codigoPostalFiscal", e.target.value)}
                  placeholder="2700-123"
                  autoComplete="postal-code"
                />
              </Campo>
              <Campo etiqueta="Localidade">
                <input
                  className={CAIXA}
                  value={dados.localidadeFiscal}
                  onChange={(e) => mudar("localidadeFiscal", e.target.value)}
                  placeholder="Amadora"
                />
              </Campo>
            </div>

            {/*
              O REGIME DE IVA A TODA A GENTE — d19, 13-11-2026. Desde 15-11 cada
              parceiro fatura o seu trabalho e o regime confirmado é um dos dados
              para receber (`dados-para-receber.ts`), passe ou não a caixa de cima.
              Começa sem nenhum marcado enquanto não estiver confirmado.
            */}
            <div>
              <span className="text-sm font-medium text-slate-700">Regime de IVA</span>
              {!dados.regimeIva && (
                <p className="mt-1 text-xs text-amber-700">Por confirmar: escolha um dos dois e guarde.</p>
              )}
              <div className="mt-2 space-y-2">
                {[
                  {
                    id: "isento",
                    titulo: "Isento (art. 53.º)",
                    texto: "Não cobra IVA. O cliente não vê linha de imposto.",
                  },
                  {
                    id: "normal",
                    titulo: "Regime normal — 23 %",
                    texto: "O IVA vem incluído no valor acordado e aparece na confirmação.",
                  },
                ].map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      mudar("regimeIva", r.id);
                      setRegimeEscolhido(true);
                    }}
                    aria-pressed={dados.regimeIva === r.id}
                    className={`block w-full rounded-xl border-2 p-3 text-left transition ${
                      dados.regimeIva === r.id
                        ? "border-cyan-600 bg-cyan-50"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <span className="block text-sm font-semibold text-slate-800">
                      {r.titulo}
                    </span>
                    <span className="block text-xs text-slate-500">{r.texto}</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setRegimeSaibaMais((v) => !v)}
                aria-expanded={regimeSaibaMais}
                aria-controls="regime-de-iva-saiba-mais"
                className="mt-2 text-xs font-medium text-cyan-700 underline underline-offset-2"
              >
                {REGIME_DE_IVA_SAIBA_MAIS_ROTULO}
              </button>
              {regimeSaibaMais && (
                <p id="regime-de-iva-saiba-mais" className="mt-1 text-xs leading-relaxed text-slate-600">
                  {REGIME_DE_IVA_EXPLICACAO}
                </p>
              )}
            </div>

            <Interruptor
              ligado={dados.emiteGuiaTransporte}
              onMudar={(v) => mudar("emiteGuiaTransporte", v)}
              etiqueta="Emito guia de transporte de resíduos"
              descricao="Obrigatória para entulho e monos. Verificamos o número."
            />

            {dados.emiteGuiaTransporte && (
              <>
                <Campo
                  etiqueta={ROTULO_DO_CODIGO_APA}
                  falta={porque("numero-transportador")}
                  ajuda={
                    dados.guiaVerificada
                      ? "Verificado. Mudar o código volta a pô-lo por verificar."
                      : "Ainda por verificar do nosso lado."
                  }
                >
                  <input
                    className={CAIXA}
                    value={dados.numeroTransportador}
                    onChange={(e) => mudar("numeroTransportador", e.target.value)}
                    placeholder={EXEMPLO_DO_CODIGO_APA}
                    autoComplete="off"
                    spellCheck={false}
                  />
                </Campo>
                {/* O formato avisa e não bloqueia (d5, 12-11-2026). */}
                {avisoDoCodigoApa(dados.numeroTransportador) && (
                  <p className="-mt-2 text-xs leading-relaxed text-amber-700">
                    {avisoDoCodigoApa(dados.numeroTransportador)}
                  </p>
                )}
                <ProvaDaGuia
                  prova={dados.provaDaGuia ?? null}
                  onMudou={(p) => setDados((d) => ({ ...d, provaDaGuia: p }))}
                />
                <Campo etiqueta={ROTULO_DO_DESTINO_DOS_RESIDUOS}>
                  <input
                    className={CAIXA}
                    value={dados.destinoDosResiduos ?? ""}
                    onChange={(e) => mudar("destinoDosResiduos", e.target.value)}
                    placeholder={EXEMPLO_DO_DESTINO_DOS_RESIDUOS}
                    maxLength={MAXIMO_DO_DESTINO_DOS_RESIDUOS}
                  />
                </Campo>
                <AjudaDaGuia />
              </>
            )}

            <Guardar
              onClick={() =>
                gravar({
                  emiteFatura: dados.emiteFatura,
                  nif: dados.nif,
                  moradaFiscal: dados.moradaFiscal,
                  codigoPostalFiscal: dados.codigoPostalFiscal,
                  localidadeFiscal: dados.localidadeFiscal,
                  // Só o regime escolhido aqui se confirma (d19); vazio não segue.
                  ...(dados.regimeIva === "normal" || dados.regimeIva === "isento"
                    ? { regimeIva: dados.regimeIva, ...(regimeEscolhido ? { confirmarRegime: true } : {}) }
                    : {}),
                  emiteGuiaTransporte: dados.emiteGuiaTransporte,
                  numeroTransportador: dados.numeroTransportador,
                  ...(dados.emiteGuiaTransporte ? { destinoDosResiduos: dados.destinoDosResiduos ?? "" } : {}),
                })
              }
            />

            <Nota titulo="Porque é que o IVA é o seu regime" icone="aviso" comecaAberta>
              O imposto é liquidado por si, não por nós. Um isento pelo artigo 53.º não
              cobra IVA nenhum — mostrar 23 % ao cliente seria mostrar-lhe um imposto que
              não é devido e que ninguém pode entregar ao Estado.
            </Nota>
          </div>
        )}

        {/* ── Banco ────────────────────────────────────────────────────────── */}
        {seccao === "banco" && (
          <div className="space-y-4">
            {dados.temIban && (
              <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                A receber em <strong>{dados.iban}</strong>
                {dados.ibanTitular ? ` · ${dados.ibanTitular}` : ""}
              </p>
            )}

            {/*
              O MESMO AVISO DOS LEVANTAMENTOS DO BACKOFFICE — d1, 12-11-2026.
              Quando mudaram os dados de pagamento (forte nos primeiros 7 dias),
              e se o titular não bate com o nome da conta.
            */}
            <AvisoDosDadosDePagamento
              em={perfil.ibanMudadoEm ?? null}
              titularBate={perfil.titularBateComONome ?? null}
            />

            <Campo
              etiqueta={dados.temIban ? "Novo IBAN" : "IBAN"}
              /* O triângulo só aqui, e não também no MB WAY: são dois caminhos
                 para a mesma coisa, e marcar os dois dizia que faltam dois. */
              falta={porque("onde-receber")}
              ajuda="Verificamos os dígitos de controlo antes de guardar."
            >
              <input
                className={CAIXA}
                value={dados.iban.includes("·") ? "" : dados.iban}
                onChange={(e) => mudar("iban", e.target.value)}
                placeholder="PT50 0002 0123 1234 5678 9015 4"
                autoComplete="off"
                spellCheck={false}
              />
            </Campo>

            <Campo
              etiqueta="Titular da conta"
              falta={porque("titular")}
              ajuda="O nome tal como está no banco."
            >
              <input
                className={CAIXA}
                value={dados.ibanTitular}
                onChange={(e) => mudar("ibanTitular", e.target.value)}
              />
            </Campo>

            {/*
              O MB WAY, ao lado do IBAN e não em vez dele.
              
              Nem toda a gente tem o IBAN à mão; toda a gente sabe o número de
              telemóvel de cor. Enquanto o pagamento for feito por uma pessoa no
              homebanking, ter dois caminhos é a diferença entre receber esta
              semana e esperar pela próxima.

              Campo PRÓPRIO, e não o telefone de contacto: os dois números podem
              não ser o mesmo, e assumir que são é mandar dinheiro para o sítio
              errado.
            */}
            <Campo
              etiqueta={rotuloDoMbway(novoModeloEmVigor())}
              ajuda={ajudaDoMbway(novoModeloEmVigor())}
            >
              <input
                className={CAIXA}
                inputMode="tel"
                placeholder="9xx xxx xxx"
                value={dados.mbway ?? ""}
                onChange={(e) => mudar("mbway", e.target.value)}
              />
            </Campo>

            {/*
              A PALAVRA-PASSE CONFIRMA A MUDANÇA — d1, 12-11-2026. Quem apanhasse
              a sessão aberta trocava o IBAN e o levantamento seguinte ia para
              outra pessoa. Gravar o mesmo valor não a pede.
            */}
            <Campo
              etiqueta="A sua palavra-passe"
              ajuda="Só é pedida quando muda o IBAN, o titular ou o MB WAY. Enviamos-lhe um email a confirmar a mudança."
            >
              <input
                className={CAIXA}
                type="password"
                value={palavraPasseDoBanco}
                onChange={(e) => {
                  setPalavraPasseDoBanco(e.target.value);
                  setErro("");
                }}
                autoComplete="current-password"
              />
            </Campo>

            <Guardar
              onClick={() => {
                /*
                  O IBAN QUE NÃO FOI TOCADO NÃO VIAJA.

                  "Já tenho o IBAN salvo, só quero colocar o MB WAY."

                  O ecrã só devolve os últimos quatro dígitos — «LT72 ···· 0473»
                  — e a caixa mostrava-se vazia por causa disso. Mas o ESTADO
                  continuava a ter a máscara lá dentro, e era a máscara que
                  seguia para o servidor: chegava um IBAN cheio de pontos
                  medianos, falhava a validação, e a resposta era «IBAN
                  inválido. Confirme os dígitos» a alguém que não tinha escrito
                  dígito nenhum.

                  Uma máscara nunca pode ser um IBAN novo. Quando o campo está
                  como veio, a chave nem se envia — e o servidor guarda o que já
                  tem. Para trocar de conta, escreve-se por cima; para a apagar,
                  apaga-se o texto, e aí segue vazio.
                */
                const porTocar = dados.iban.includes("·");
                gravar({
                  ...(porTocar ? {} : { iban: dados.iban }),
                  ibanTitular: dados.ibanTitular,
                  mbway: dados.mbway,
                  // Só conta quando o IBAN, o titular ou o MB WAY mudam (d1, 12-11-2026).
                  ...(palavraPasseDoBanco ? { palavraPasse: palavraPasseDoBanco } : {}),
                });
              }}
              rotulo="Guardar conta"
            />

            {/*
              Ele foi procurar a morada fiscal AQUI, e não em «Faturação e
              IVA» — o que faz sentido: quem pensa em receber dinheiro pensa
              nesta secção. Uma linha a dizer onde está poupa a procura.
            */}
            <p className="text-xs leading-relaxed text-slate-500">
              O NIF e a morada fiscal ficam em{" "}
              <strong className="font-semibold text-slate-600">Faturação e IVA</strong>, no
              menu. São eles que respondem por quem recebeu — e a morada fiscal muitas
              vezes não é a de trabalho.
            </p>

            <Nota titulo="Quem vê o seu IBAN" comecaAberta>
              Fica guardado connosco e só é usado para lhe transferir o saldo. Não é
              mostrado a clientes nem a outros profissionais, e neste ecrã só voltam a
              aparecer os últimos quatro dígitos.
            </Nota>
          </div>
        )}

        {/* ── Palavra-passe ────────────────────────────────────────────────── */}
        {seccao === "seguranca" && (
          <div className="space-y-4">
            <Campo etiqueta="Palavra-passe atual">
              <div className="relative">
                <input
                  className={`${CAIXA} pr-12`}
                  type={aVer ? "text" : "password"}
                  value={actual}
                  onChange={(e) => setActual(e.target.value)}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setAVer((v) => !v)}
                  aria-label={aVer ? "Esconder" : "Mostrar"}
                  className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-slate-400"
                >
                  {aVer ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </Campo>

            <Campo
              etiqueta="Nova palavra-passe"
              ajuda={`Pelo menos ${MINIMO_DA_PALAVRA_PASSE} caracteres.`}
            >
              <input
                className={CAIXA}
                type={aVer ? "text" : "password"}
                value={nova}
                onChange={(e) => setNova(e.target.value)}
                autoComplete="new-password"
              />
            </Campo>

            <Guardar onClick={mudarPalavraPasse} rotulo="Mudar palavra-passe" />

            {/*
              Apagar a conta — uma linha, no fim, em cinzento.

              O direito a sair é dele e não tinha porta nenhuma: até aqui só o
              backoffice podia apagar uma conta de profissional. Mas uma acção
              sem volta que quase ninguém usa não merece caixa nem cor — a
              explicação está atrás do toque.

              O que o trava é o mesmo que trava o backoffice: dinheiro por
              levantar e trabalhos por confirmar. Não há versão mais branda por
              ser ele próprio a pedir.
            */}
            <div className="mt-8 border-t border-slate-100 pt-5">
              <LinhaApagarConta onClick={() => setAApagarConta(true)} />
            </div>

            {aApagarConta && (
              <ApagarContaModal
                endereco="/api/profissionais/conta"
                aviso={
                  <>
                    Deixa de receber pedidos e os seus dados são apagados: nome, email,
                    telefone, NIF, IBAN e morada fiscal. Os trabalhos que já fez ficam sem
                    o seu nome, porque os clientes que o contrataram continuam a ter
                    direito ao histórico deles. Se tivermos dinheiro seu por pagar ou
                    houver um trabalho por confirmar, isto pára e diz o que falta.
                  </>
                }
                aoTerminar={() => {
                  window.location.href = "/";
                }}
                onClose={() => setAApagarConta(false)}
              />
            )}
          </div>
        )}
      </section>
    </>
  );
}

/**
 * A FOTOGRAFIA DA VIATURA — sobe e grava de uma vez.
 *
 * Nao espera pelo Guardar da seccao: uma fotografia que fica pendurada a
 * espera de um botao e uma fotografia que se perde quando ele fecha o ecra.
 * A rota grava o endereco no perfil dele assim que o ficheiro chega.
 */
/**
 * Quantas cabem: quatro desde 04-11-2026 (d17), as mesmas da candidatura. É o
 * número que a rota impõe (`MAX_FOTOS_DA_VIATURA` lê o mesmo ficheiro).
 */
const MAXIMO_DE_VIATURAS = MAXIMO_DE_FOTOGRAFIAS_DA_CARRINHA;

/**
 * A PROVA DO REGISTO NO SILiAmb — 12-11-2026 (d5). Envia-se à parte (rota
 * própria, imagem ou PDF até 4 MB). O painel só sabe se há prova e de quando:
 * o ficheiro só o abre a administração da CLYON.
 */
function ProvaDaGuia({
  prova,
  onMudou,
}: {
  prova: { nome: string | null; em: string } | null;
  onMudou: (p: { nome: string | null; em: string } | null) => void;
}) {
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState("");
  const [feito, setFeito] = useState("");

  async function enviar(f: File) {
    setAEnviar(true);
    setErro("");
    setFeito("");
    try {
      const fd = new FormData();
      fd.append("file", f);
      const res = await fetch("/api/profissionais/prova-da-guia", { method: "POST", body: fd });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.provaDaGuia) {
        setErro(d.error ?? MENSAGENS_DA_PROVA.falhou);
        return;
      }
      onMudou(d.provaDaGuia);
      setFeito(MENSAGENS_DA_PROVA.enviada);
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAEnviar(false);
    }
  }

  async function apagar() {
    setAEnviar(true);
    setErro("");
    setFeito("");
    try {
      const res = await fetch("/api/profissionais/prova-da-guia", { method: "DELETE" });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErro(d.error ?? "Não foi possível apagar.");
        return;
      }
      onMudou(null);
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAEnviar(false);
    }
  }

  return (
    // Um <div> e não o <Campo>: o <Campo> é um <label>, e um botão «Apagar» lá dentro
    // seria accionado por um toque no rótulo.
    <div>
      <span className="block text-sm font-medium text-slate-700">{ROTULO_DA_PROVA_DA_GUIA}</span>
      <div className="mt-1.5">
      {prova && (
        <span className="mb-2 flex flex-wrap items-center gap-2 text-sm text-slate-700">
          <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          <span>
            Enviada{prova.nome ? ` (${prova.nome})` : ""} a{" "}
            {new Date(prova.em).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon" })}
          </span>
          <button
            type="button"
            onClick={() => void apagar()}
            disabled={aEnviar}
            className="text-xs font-semibold text-red-700 underline underline-offset-2 disabled:opacity-50"
          >
            Apagar
          </button>
        </span>
      )}
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        disabled={aEnviar}
        aria-label={ROTULO_DA_PROVA_DA_GUIA}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void enviar(f);
        }}
        className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-slate-800"
      />
      {aEnviar && <span className="mt-1 block text-xs text-slate-500">A enviar…</span>}
      {feito && <span className="mt-1 block text-xs text-emerald-700">{feito}</span>}
      {erro && <span role="alert" className="mt-1 block text-xs text-red-700">{erro}</span>}
      </div>
      <span className="mt-1 block text-xs text-slate-500">{AJUDA_DA_PROVA_DA_GUIA}</span>
    </div>
  );
}

function FotoDaViatura({
  fotos,
  onMudou,
  falta,
}: {
  fotos: string[];
  onMudou: (urls: string[]) => void;
  /** Sem nenhuma, o triângulo do «passo por fazer» (não trava nada). */
  falta?: string;
}) {
  const [aEnviar, setAEnviar] = useState(false);
  const [aApagar, setAApagar] = useState<string | null>(null);
  const [erro, setErro] = useState("");
  const cheio = fotos.length >= MAXIMO_DE_VIATURAS;

  async function enviar(f: File) {
    setAEnviar(true);
    setErro("");
    try {
      const fd = new FormData();
      fd.append("file", f);
      const res = await fetch("/api/profissionais/foto-viatura", { method: "POST", body: fd });
      const d = await res.json();
      if (!res.ok || !Array.isArray(d.fotos)) {
        setErro(d.error ?? "Não foi possível guardar a fotografia.");
        return;
      }
      onMudou(d.fotos as string[]);
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAEnviar(false);
    }
  }

  async function apagar(url: string) {
    setAApagar(url);
    setErro("");
    try {
      const res = await fetch("/api/profissionais/foto-viatura", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const d = await res.json();
      if (!res.ok || !Array.isArray(d.fotos)) {
        setErro(d.error ?? "Não foi possível apagar.");
        return;
      }
      onMudou(d.fotos as string[]);
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAApagar(null);
    }
  }

  return (
    <Campo
      etiqueta="A minha carrinha"
      ajuda={AJUDA_DAS_FOTOGRAFIAS_DA_CARRINHA}
      falta={falta}
    >
      {/*
        «A MINHA CARRINHA» — 04-11-2026 (decisão d17).

        As candidaturas passaram a trazer as fotografias da carrinha. Quem já
        era parceiro, ou se candidatou antes, junta-as aqui: de 1 a 4. Não é
        obrigatório, mas sem nenhuma aparece como passo por fazer no cartão do
        perfil por completar (`perfil-por-completar.ts`).

        A AJUDA É A DA CANDIDATURA, à letra (d17 v2): a mesma constante nos
        dois sítios. A app ainda diz a frase antiga, que também promete «O
        cliente não as vê.»; passa à nova, com o título «A minha carrinha»,
        quando a Engenharia — Apps lhe mexer (`app-pro-para-a-loja` vigia a
        promessa nos dois).
      */}
      {/*
        VARIAS, E NAO UMA — 19-09-2026.

        "Vamos colocar a opcao deles colocarem fotos dos veiculos."

        Era uma so. Quem tem uma carrinha de caixa aberta e um camiao tinha de
        escolher qual mostrava, e quem tem uma so nao conseguia mostrar o
        interior — que e o que decide se um sofa cabe e se apanha chuva a
        caminho.

        A PRIMEIRA vai para o cartao do perfil, aqui em cima.
      */}
      {/*
        O CLIENTE NÃO AS VÊ — 19-10-2026.

        A ajuda prometia que o cliente via quem lhe chegava à porta, e que a
        primeira o representava; a app copiava a promessa. Nenhum ecrã do
        cliente as mostra — nem o pedido, nem as propostas, nem o perfil
        público, que não lê a coluna. Quem as vê é a CLYON, na ficha do
        profissional no backoffice (desde 19-10-2026; até aí, nem lá).
        A ajuda diz agora o que é verdade, com as mesmas palavras da app
        (`app-pro/src/app/conta/perfil.tsx`). `app-pro-para-a-loja.test.ts`
        compara as duas.
      */}
      <div className="flex flex-wrap items-center gap-2">
        {fotos.map((u) => (
          <div key={u} className="relative">
            <img
              src={u}
              alt="A sua viatura"
              className="h-20 w-28 rounded-xl border border-slate-200 object-cover"
            />
            <button
              type="button"
              onClick={() => void apagar(u)}
              disabled={aApagar === u}
              aria-label="Apagar esta fotografia"
              className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:border-red-200 hover:text-red-600 disabled:opacity-50"
            >
              {aApagar === u ? "…" : "×"}
            </button>
          </div>
        ))}

        {!cheio && (
          <label className="flex h-20 w-28 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#0A6E8A]/50 bg-[#0A6E8A]/5 text-xs font-medium text-[#0A6E8A] hover:bg-[#0A6E8A]/10">
            {aEnviar ? "A enviar…" : fotos.length === 0 ? "Escolher foto" : "Acrescentar"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={aEnviar}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void enviar(f);
                e.target.value = "";
              }}
            />
          </label>
        )}
      </div>

      {cheio ? (
        <p className="mt-1.5 text-xs text-slate-500">
          Já tem {fotos.length} fotografias. Apague uma para acrescentar outra.
        </p>
      ) : (
        <p className="mt-1.5 text-xs text-slate-500">
          {fotos.length} de {MAXIMO_DE_VIATURAS} fotografias · cada uma grava-se logo, sem carregar em «Guardar».
        </p>
      )}
      {erro && <p className="mt-1.5 text-xs text-red-600">{erro}</p>}
    </Campo>
  );
}
