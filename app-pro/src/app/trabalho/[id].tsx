import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Image, Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { RolagemComTeclado } from "../../componentes/Teclado";
import { Text, TextInput } from "../../componentes/Texto";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FICHA_DO_AVISO } from "../../../../src/lib/avisos-antes-de-cotar";
import { Botao, Caixa, Etiqueta, Linha, Mensagem, TituloDaCaixa } from "../../componentes/ui";
import { MapaDoPercurso } from "../../componentes/MapaDoPercurso";
import { AjusteNoLocal, TrabalhoContratado } from "../../componentes/TrabalhoContratado";
import { Arrumar } from "../../componentes/Arrumar";
import { AvisosDoValor } from "../../componentes/AvisosDoValor";
import { ViaturaDaCarga } from "../../componentes/ViaturaDaCarga";
import { Historico } from "../../componentes/Historico";
import { VerFotografias } from "../../componentes/VerFotografias";
import { useTrabalhos } from "../../estado/Trabalhos";
import { ErroDaApi, pedir } from "../../lib/api";
import {
  andarPorExtenso,
  distanciaDe,
  ELEVADOR,
  emPortugues,
  escolhasDe,
  ESTACIONAMENTO,
  ESTADO_DO_ENTULHO,
  estadoCurto,
  euros,
  imagensDe,
  outrosAnexosDe,
  lerValor,
  MAX_PROPOSTAS_POR_LADO,
  paraOsSinaisDe,
  propostaPendente,
  quandoParaOParceiro,
  quantoOProfissionalRecebe,
  SEM_DESCRICAO,
  separadorDe,
  servicoDe,
  sugestaoComOutraEquipa,
  fraseDoTrabalhoClyon,
  type Trabalho,
} from "../../lib/trabalhos";
import { porKmPorExtenso, sinaisDoTrabalho } from "../../../../src/lib/sinais-do-trabalho";
import { etiquetaDaBase, lerBase } from "../../../../src/lib/base-do-preco";
import { concorrenciaDoPedido } from "../../../../src/lib/concorrencia";
import { MAX_PROPOSTAS_POR_EXTENSO } from "../../../../src/lib/negociacao";
import { horasPorExtenso, horasValidas, pessoasValidas } from "../../../../src/lib/sugestao-ajustada";
import {
  BOTAO_ENVIAR_NA_MESMA,
  BOTAO_REVER_O_VALOR,
  COMO_PREENCHER_O_CHAO,
  VER_O_SEU_CUSTO,
  atalhosDoValor,
  avisoDoValor,
  baseDaProposta,
  coloqueOSeuValor,
  exemploDoValor,
  fraseDoChao,
} from "../../../../src/lib/o-chao-nao-e-o-valor";
import { Recolhido } from "../../componentes/Recolhido";
import {
  NEGOCIACAO_TERMINADA,
  PORQUE_A_NEGOCIACAO_TERMINOU,
  porqueTerminou,
} from "../../../../src/lib/textos-dos-avisos-ao-profissional";
import { SE_O_CLIENTE_NAO_RESPONDER } from "../../../../src/lib/prazo-do-cliente-clyon";
import { estimativaAoLado, estimativaDoValorFinal, propostasDe, sufixoDoValor, valorFinalDe } from "../../lib/trabalhos";
import { ValorFinal } from "../../componentes/ValorFinal";
import { textosDoValorFinal } from "../../../../src/lib/valor-final-para-o-parceiro";
import { escolhaInicial, faltaResponderAosMateriais, materiaisParaEnviar } from "../../lib/materiais";
import { MateriaisDaProposta } from "../../componentes/MateriaisDaProposta";
import { DiasDaProposta } from "../../componentes/DiasDaProposta";
import { ESCOLHA_VAZIA, diasDoParceiro, diasParaEnviar, podeIrPorExtenso, type EscolhaDosDias } from "../../../../src/lib/dias-da-proposta";
import { ConfirmarAHora } from "../../componentes/ConfirmarAHora";
import { primeiraRespostaDe } from "../../lib/confirmar-a-hora";
import { AvisosDoNovoModelo } from "../../componentes/AvisosDoNovoModelo";
import { impedimentoDoErro } from "../../lib/novo-modelo";
import { bloqueioDoPedido, type BloqueioDoPedido } from "../../lib/pode-propor";
import { FICA_CONSIGO_E_PASSA_A_CLYON } from "../../../../src/lib/como-recebe-no-novo-modelo";
import { ESPACO, LETRA, RAIO, useCores } from "../../tema";
import { A_SUA_PROPOSTA_VALE } from "../../../../src/lib/validade-da-proposta";

export default function DetalheDoTrabalho() {
  const c = useCores();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { porId, porPedidoId, carregando, recarregar, marcarAberto } = useTrabalhos();

  // `/trabalho/123` é a negociação; `/trabalho/pedido-45` vem do aviso «o trabalho é seu».
  const pedido = /^pedido-(\d+)$/.exec(id ?? "");
  const t = pedido ? porPedidoId(Number(pedido[1])) : porId(Number(id));

  // Abrir conta como «visto» no painel e no backoffice — só a primeira vez.
  const marcou = useRef(false);
  useEffect(() => {
    if (!t || t.abertoEm || marcou.current) return;
    marcou.current = true;
    marcarAberto(t.negociacaoId);
    void pedir("/api/profissionais/abrir", { metodo: "POST", corpo: { negociacaoId: t.negociacaoId } }).catch(() => {});
  }, [t, marcarAberto]);

  if (!t) {
    return (
      <View style={[estilos.vazio, { backgroundColor: c.fundo }]}>
        <Text style={{ color: c.suave, fontSize: LETRA.normal, textAlign: "center" }}>
          {carregando ? "A carregar…" : "Este trabalho já não está na sua lista."}
        </Text>
        {!carregando ? <Botao titulo="Voltar a ler" tipo="secundario" aoCarregar={() => void recarregar()} /> : null}
      </View>
    );
  }
  // Um pedido por ecrã: outro id é outro ecrã, sem nada do anterior (o dia escolhido, um «Desfazer» a contar…) — 02-11-2026.
  return <Detalhe key={t.negociacaoId} t={t} />;
}

function Detalhe({ t }: { t: Trabalho }) {
  const c = useCores();
  const margens = useSafeAreaInsets();
  const [falharam, setFalharam] = useState<string[]>([]);
  const [aberta, setAberta] = useState<number | null>(null);
  const fotos = imagensDe(t.filesJson).filter((u) => !falharam.includes(u));
  const estado = estadoCurto(t);
  const eDele = t.estado === "acordada";

  return (
    <>
      <Stack.Screen options={{ title: `Pedido #${t.pedidoId}` }} />
      <RolagemComTeclado keyboardShouldPersistTaps="handled" style={{ backgroundColor: c.fundo }} contentContainerStyle={[estilos.pagina, { paddingBottom: margens.bottom + ESPACO.xxl }]}>
        {fotos.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: ESPACO.s }}>
            {fotos.map((u, i) => (
              <Pressable key={u} onPress={() => setAberta(i)} accessibilityRole="imagebutton" accessibilityLabel={`Ver a fotografia ${i + 1} de ${fotos.length}`}>
                <Image
                  source={{ uri: u }}
                  onError={() => setFalharam((f) => [...f, u])}
                  style={[estilos.foto, { backgroundColor: c.superficie }]}
                />
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
        <VerFotografias key={aberta ?? -1} fotos={fotos} inicio={aberta} aoFechar={() => setAberta(null)} />
        <OutrosAnexos t={t} />

        <View style={{ gap: ESPACO.s }}>
          <View style={estilos.etiquetas}>
            {estado ? <Etiqueta texto={estado.texto} tom={estado.tom} /> : null}
            {t.ofertaClyon ? <Etiqueta texto="CLYON · valor fixo" tom="bom" /> : null}
            {t.formaDePagamento === "dinheiro" ? <Etiqueta texto="paga em dinheiro" tom="neutro" /> : null}
          </View>
          <Text style={[estilos.titulo, { color: c.tinta }]}>{servicoDe(t)}</Text>
          <Text style={{ color: c.suave, fontSize: LETRA.normal }}>
            {[t.city, distanciaDe(t)].filter(Boolean).join(" · ")}
          </Text>
          <SinaisDoTrabalho t={t} />
        </View>

        {/* A descrição em destaque, logo abaixo do valor — pedido do dono, 18-10-2026.
            Sem descrição, o aviso do painel (A13, 29-10-2026). */}
        {eDele ? (
          <>
            <TrabalhoContratado t={t} descricao={<DescricaoDoPedido texto={t.description} />} />
            {/* d36: contratado, a viatura que o cliente leu na proposta continua à vista. */}
            {t.viaturaDaCarga ? (
              <Caixa>
                <ViaturaDaCarga v={t.viaturaDaCarga} />
              </Caixa>
            ) : null}
          </>
        ) : (
          <>
            {/* O modelo de 15-11 (d10): em stand-by vê o pedido, e diz-se aqui porque não pode aceitar nem propor. */}
            <AvisosDoNovoModelo />
            <Accoes t={t} />
            <DescricaoDoPedido texto={t.description} />
          </>
        )}

        <Caixa>
          <TituloDaCaixa>O pedido #{t.pedidoId}</TituloDaCaixa>
          <Linha rotulo="Quando" valor={quandoParaOParceiro(t)} />
          {/* d35: o pedido cai em dias que marcou como indisponíveis (como no detalhe do painel). */}
          {t.indisponibilidadeNoPedido ? (
            <Text style={{ color: c.aviso, fontSize: LETRA.pequena + 1, fontWeight: "600", textAlign: "right" }}>{t.indisponibilidadeNoPedido}</Text>
          ) : null}
          <Linha rotulo="Onde" valor={t.city} />
          <Linha rotulo="Distância da sua base" valor={distanciaDe(t)} />
          <Linha rotulo="Andar" valor={andarPorExtenso(t.floor)} />
          <Linha rotulo="Elevador" valor={emPortugues(ELEVADOR, t.hasElevator)} />
          <Linha rotulo="Estacionar" valor={emPortugues(ESTACIONAMENTO, t.parkingDistance)} />
          <Linha rotulo="Para onde vai" valor={t.localidadeDestino} />
          <Linha rotulo="Andar no destino" valor={andarPorExtenso(t.andarDestino)} />
          {/* A segunda ponta da mudança: elevador e estacionamento no destino (A13). */}
          <Linha rotulo="Elevador no destino" valor={emPortugues(ELEVADOR, t.elevadorDestino)} />
          <Linha rotulo="Estacionar no destino" valor={emPortugues(ESTACIONAMENTO, t.estacionamentoDestino)} />
          <Linha rotulo="Percurso" valor={t.percursoKm != null ? `${Math.round(t.percursoKm)} km` : null} />
          <Linha rotulo="Entulho" valor={emPortugues(ESTADO_DO_ENTULHO, t.entulhoEstado)} />
          <Linha
            rotulo="Quantidade"
            valor={t.entulhoQuantidade ? `${t.entulhoQuantidadeDita ? "≈ " : ""}${t.entulhoQuantidade} sacos` : null}
          />
          {t.entulhoQuantidade && t.entulhoQuantidadeDita ? (
            <Text style={{ color: c.suave, fontSize: LETRA.pequena, textAlign: "right" }}>o cliente disse «{t.entulhoQuantidadeDita}»</Text>
          ) : null}
          {/* «O cliente pede fatura» saiu, como no painel (01-10-2026): há fatura
              em todas as vendas e é a parceira que a emite, não o profissional. */}
          <Linha rotulo="Guia de transporte" valor={t.precisaGuiaTransporte ? "Este trabalho exige guia" : null} />
          {!eDele ? (
            <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1, lineHeight: 20, marginTop: ESPACO.xs }}>
              O nome, o telefone e a morada do cliente aparecem aqui quando o trabalho for seu.
            </Text>
          ) : null}
        </Caixa>

        {/* O que não é para agora — 02-11-2026 (dono): pedir ajuste do valor (só depois de «Cheguei»),
            o histórico e arquivar, dentro de «Mais opções». */}
        <MaisOpcoes resumo={[eDele && t.fase === "a_executar" && t.chegouEm ? "Ajuste do valor" : null, "Histórico", "Arquivar"].filter(Boolean).join(" · ")}>
          {eDele ? <AjusteNoLocal t={t} modo="pedir" /> : null}
          <Historico t={t} />
          <Arrumar t={t} />
        </MaisOpcoes>
      </RolagemComTeclado>
    </>
  );
}

/** «Mais opções», fechado de início: o que o pedido tem mas não é o passo de agora. */
function MaisOpcoes({ children, resumo }: { children: ReactNode; resumo: string }) {
  const c = useCores();
  const [aberto, setAberto] = useState(false);
  return (
    <View style={{ gap: ESPACO.m }}>
      <Pressable
        onPress={() => setAberto(!aberto)}
        accessibilityRole="button"
        accessibilityLabel="Mais opções"
        accessibilityState={{ expanded: aberto }}
        style={({ pressed }) => [estilos.mais, { borderColor: c.linha, backgroundColor: c.superficie, opacity: pressed ? 0.7 : 1 }]}
      >
        <Text style={{ flex: 1, color: c.tinta, fontSize: LETRA.normal, fontWeight: "700" }}>Mais opções</Text>
        <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1 }}>{resumo}</Text>
        <Ionicons name={aberto ? "chevron-up" : "chevron-down"} size={18} color={c.suave} />
      </Pressable>
      {aberto ? children : null}
    </View>
  );
}

/** O que o cliente pede — em destaque: é o que diz o que há para fazer. Sem descrição, um aviso. */
function DescricaoDoPedido({ texto }: { texto: string | null }) {
  const c = useCores();
  if (!texto?.trim()) return <Mensagem tom="aviso" texto={SEM_DESCRICAO} />;
  return (
    <Caixa estilo={{ backgroundColor: c.marcaSuave, borderColor: c.marca, borderLeftWidth: 4 }}>
      <Text style={{ color: c.marca, fontSize: LETRA.media, fontWeight: "800" }}>O que o cliente pede</Text>
      <Text style={{ color: c.tinta, fontSize: LETRA.media, lineHeight: 24, fontWeight: "500" }}>{texto}</Text>
    </Caixa>
  );
}

// ── Os sinais do painel: perto, hoje, bem pago, o €/km ──────────────────────

function SinaisDoTrabalho({ t }: { t: Trabalho }) {
  const sep = separadorDe(t);
  if (sep !== "novos" && sep !== "negociacao") return null;
  const paraOsSinais = paraOsSinaisDe(t, sep);
  const sinais = sinaisDoTrabalho(paraOsSinais);
  const porKm = porKmPorExtenso(paraOsSinais);
  if (sinais.length === 0 && !porKm) return null;
  return (
    <View style={estilos.etiquetas}>
      {sinais.map((s) => (
        <Etiqueta key={s.chave} texto={`${s.emoji} ${s.texto}`} tom={s.chave === "bem_pago" ? "bom" : "aviso"} />
      ))}
      {porKm ? <Etiqueta texto={porKm} tom="neutro" /> : null}
    </View>
  );
}

/** «N de 7 propostas» — quantos outros profissionais já propuseram neste pedido. */
function Concorrencia({ t }: { t: Trabalho }) {
  const c = useCores();
  const k = concorrenciaDoPedido(t.concorrentes);
  const fatia = k.quantas / MAX_PROPOSTAS_POR_LADO;
  const cor = fatia <= 0.5 ? c.bom : fatia < 1 ? c.aviso : c.mau;
  return (
    <View style={{ gap: 4 }}>
      <View style={[estilos.barra, { backgroundColor: c.fundo }]}>
        <View style={{ width: `${Math.max(k.porCento, 2)}%`, height: "100%", backgroundColor: cor, borderRadius: 999 }} />
      </View>
      <Text style={{ color: c.suave, fontSize: LETRA.pequena }}>{k.texto}</Text>
    </View>
  );
}

/**
 * «Valor sugerido pela CLYON» — o número grande do painel antes de ele propor,
 * o mesmo do cartão da lista. Faltava: o #469 dizia 235 € na lista e, aberto,
 * só a conta dos custos dele (80 €), com o «sugeria» a falar de um número que
 * o ecrã não mostrava (20-10-2026).
 */
function ValorSugeridoPelaClyon({ t }: { t: Trabalho }) {
  const c = useCores();
  // Numa mudança em que o cliente o escolheu, o que manda é a hora dele (`MudancaEscolhidaPeloCliente`), 11-11-2026.
  if (t.valorDaClyon == null || t.mudancaEscolhida) return null;
  const base = lerBase(t.baseDoPreco);
  const estimativa = estimativaAoLado(t, t.valorDaClyon);
  // d182: no modelo de 15-11, o valor final — o que o cliente lhe paga e o que fica para si.
  const final = valorFinalDe(t, t.valorDoTrabalhoDaClyon);
  if (final) {
    return (
      <View style={{ gap: ESPACO.xs }}>
        <Text style={{ color: c.suave, fontWeight: "700" }}>Valor sugerido pela CLYON</Text>
        <ValorFinal v={final} unidade={sufixoDoValor(t)} estimativa={estimativaDoValorFinal(t, final)} />
        {base !== "total" ? <Text style={{ color: c.suave, fontSize: LETRA.pequena }}>{etiquetaDaBase(base)}</Text> : null}
      </View>
    );
  }
  return (
    <View style={{ gap: 2 }}>
      <Text style={{ color: c.suave }}>Valor sugerido pela CLYON</Text>
      <Text style={[estilos.numero, { color: c.bom }]}>
        {euros(t.valorDaClyon)}
        {sufixoDoValor(t)}
      </Text>
      {estimativa ? <Text style={{ color: c.tinta, fontWeight: "600" }}>Total estimado {estimativa}</Text> : null}
      <Text style={{ color: c.suave, fontSize: LETRA.pequena }}>
        {base !== "total" ? `${etiquetaDaBase(base)} · ` : ""}
        {/*
          No modelo de 15-11 (d65, pelo `noNovoModelo` do servidor) o cliente paga-lhe a ele: nada é «descontado».
          d4: a frase vem da rota (`fraseDoValorNoNovoModelo`); um site sem ela, a mesma frase única do site.
        */}
        {t.noNovoModelo === true
          ? (t.fraseDoValorNoNovoModelo ?? `${FICA_CONSIGO_E_PASSA_A_CLYON} · o valor é sem IVA`)
          : "já com a taxa da plataforma descontada · o valor é sem IVA"}
      </Text>
    </View>
  );
}

/** − valor + : meia hora ou uma pessoa de cada vez, o passo do painel. */
function Contador({ rotulo, valor, aoTirar, aoPor }: { rotulo: string; valor: string; aoTirar: () => void; aoPor: () => void }) {
  const c = useCores();
  const botao = (icone: "remove" | "add", acao: () => void, nome: string) => (
    <Pressable
      onPress={acao}
      accessibilityRole="button"
      accessibilityLabel={`${nome} — ${rotulo}`}
      hitSlop={6}
      style={({ pressed }) => [estilos.contador, { borderColor: c.linha, opacity: pressed ? 0.6 : 1 }]}
    >
      <Ionicons name={icone} size={18} color={c.marca} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: ESPACO.s }}>
      <Text style={{ flex: 1, color: c.tinta, fontSize: LETRA.pequena + 1 }}>{rotulo}</Text>
      {botao("remove", aoTirar, "Menos")}
      <Text style={{ minWidth: 86, textAlign: "center", color: c.tinta, fontWeight: "700" }}>{valor}</Text>
      {botao("add", aoPor, "Mais")}
    </View>
  );
}

/**
 * Os vídeos e os PDF do cliente — versão 12. As fotografias vêem-se em grande
 * lá em cima; isto abre-se no leitor do telemóvel.
 */
function OutrosAnexos({ t }: { t: Trabalho }) {
  const c = useCores();
  const anexos = outrosAnexosDe(t.filesJson);
  if (anexos.length === 0) return null;
  return (
    <View style={estilos.etiquetas}>
      {anexos.map((a) => (
        <Pressable
          key={a.url}
          onPress={() => void Linking.openURL(a.url)}
          accessibilityRole="link"
          accessibilityLabel={`Abrir ${a.nome} do cliente`}
          style={({ pressed }) => [estilos.anexo, { borderColor: c.linha, opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons name={a.especie === "video" ? "play-circle-outline" : "document-text-outline"} size={18} color={c.marca} />
          <Text style={{ color: c.tinta, fontWeight: "600" }}>{a.nome}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** «Para os seus custos, sugeria X» — quando o número grande é da CLYON e a conta dele dá outro. */
function SugeriaParaOsSeusCustos({ t }: { t: Trabalho }) {
  const c = useCores();
  const s = t.sugestao;
  if (t.valorDaClyon == null || t.mudancaEscolhida || !s || Math.abs(t.valorDaClyon - s.recebeSePropuser) < 1) return null;
  // d182: no modelo de 15-11, o que o cliente pagaria por essa conta e o que lhe fica.
  const final = valorFinalDe(t, s.precoSugerido);
  if (final) {
    const f = textosDoValorFinal(final, sufixoDoValor(t));
    return (
      <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1 }}>
        Para os seus custos, sugeria propor {euros(s.precoSugerido)}
        {sufixoDoValor(t)} sem IVA: o cliente paga-lhe {f.clientePaga} e fica para si {f.ficaParaSi}.
      </Text>
    );
  }
  return (
    <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1 }}>
      Para os seus custos, sugeria {euros(s.recebeSePropuser)}
      {sufixoDoValor(t)}
      {estimativaAoLado(t, s.recebeSePropuser) ? ` (${estimativaAoLado(t, s.recebeSePropuser)})` : ""}.
    </Text>
  );
}

/** «Pagar o valor em atraso» ou «Preencher no perfil», debaixo do erro do modelo de 15-11 (d10). */
function SaidaDoImpedimento({ impedimento }: { impedimento: ReturnType<typeof impedimentoDoErro> }) {
  if (!impedimento) return null;
  return <Botao titulo={impedimento.botao} aoCarregar={() => router.push(impedimento.destino as never)} />;
}

/**
 * d41 (02-12-2026): o motivo no topo e o botão-atalho («Dados de faturar» /
 * «Dados para receber»), antes de escrever o preço — quem não pode aceitar nem
 * propor sabe porquê, e vai direito ao sítio de o resolver.
 */
function ImpedimentoDoPedido({ b }: { b: BloqueioDoPedido | null }) {
  if (!b) return null;
  const destino = b.atalho?.destino;
  return (
    <View style={{ gap: ESPACO.s }}>
      <Mensagem tom="aviso" texto={b.motivo} />
      {b.atalho && destino ? <Botao titulo={b.atalho.rotulo} aoCarregar={() => router.push(destino as never)} /> : null}
    </View>
  );
}

// ── Aceitar, propor, recusar ────────────────────────────────────────────────

type Pendente = { accao: "aceitar" | "propor" | "desistir" | "recusar"; valor?: number };

function Accoes({ t }: { t: Trabalho }) {
  const c = useCores();
  const { recarregar } = useTrabalhos();
  const e = escolhasDe(t);
  // d41: o servidor diz se já pode aceitar e propor; sem os dados para receber, não (e o 403 também recusa).
  const bloqueio = bloqueioDoPedido(t);
  const impedido = bloqueio != null;
  // Numa mudança em que o cliente o escolheu, a proposta começa na hora dele (pode descer, nunca subir).
  const escolhida = t.mudancaEscolhida ?? null;
  const inicial = e.referenciaParaPropor ?? (escolhida && e.primeiraProposta ? escolhida.hora : null);
  const [texto, setTexto] = useState(inicial != null ? String(inicial).replace(".", ",") : "");
  const [aPropor, setAPropor] = useState(!e.podeAceitar && e.podePropor);
  const [confirmarSaida, setConfirmarSaida] = useState(false);
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [avisos, setAvisos] = useState<{ pendente: Pendente; lista: string[] } | null>(null);
  // O 403 do modelo de 15-11 (d10): stand-by ou dados em falta — com o botão para resolver.
  const [impedimento, setImpedimento] = useState<ReturnType<typeof impedimentoDoErro>>(null);
  // As horas e as pessoas que ele mudou na conta (null = as da CLYON).
  const [horasDitas, setHorasDitas] = useState<number | null>(null);
  const [pessoasDitas, setPessoasDitas] = useState<number | null>(null);
  // d217: o valor muito abaixo do sugerido (ou do chão) à espera de «Sim, enviar na mesma».
  const [baixoPorConfirmar, setBaixoPorConfirmar] = useState<{ valor: number; aviso: string } | null>(null);
  // Os materiais da proposta (31-10-2026): incluídos, ou à parte com o preço de cada um.
  const [materiais, setMateriais] = useState(() => escolhaInicial(t.materiais));
  // d241: os dias em que pode ir (facultativo). Sem mexer, nada vai no POST.
  const [dias, setDias] = useState<EscolhaDosDias>(ESCOLHA_VAZIA);
  // Os dias que ele já disse (a última proposta que os traz), para ver o que o cliente lê.
  const diasDitos = podeIrPorExtenso(diasDoParceiro(propostasDe(t.propostas), new Date()));
  const u = sufixoDoValor(t);
  const aoLado = (v: number | null | undefined) => estimativaAoLado(t, v);

  async function agir(p: Pendente, avisosAceites = false) {
    setAEnviar(true);
    setErro(null);
    setImpedimento(null);
    try {
      await pedir("/api/profissionais/negociacao", {
        metodo: "POST",
        corpo: {
          negociacaoId: t.negociacaoId,
          accao: p.accao,
          valor: p.valor,
          avisosAceites,
          // Os materiais só se dizem ao propor ou aceitar (31-10-2026).
          materiais: p.accao === "propor" || p.accao === "aceitar" ? materiaisParaEnviar(materiais) : undefined,
          // d241: os dias em que pode ir, só se ele mexeu no campo.
          dias: p.accao === "propor" || p.accao === "aceitar" ? diasParaEnviar(dias) : undefined,
          // Num Trabalho CLYON, o valor que este ecrã mostrou: se mudou, o site recusa.
          valorVisto: e.valorFixo ? e.valorParaAceitar : undefined,
        },
      });
      setAvisos(null);
      setConfirmarSaida(false);
      await recarregar();
    } catch (err) {
      if (err instanceof ErroDaApi) {
        const lista = err.corpo.avisos;
        if (err.estado === 409 && Array.isArray(lista) && lista.length > 0) {
          setAvisos({ pendente: p, lista: lista as string[] });
        } else {
          setErro(err.message);
          setImpedimento(impedimentoDoErro(err.corpo));
          if (err.corpo.valorMudou) await recarregar();
        }
      } else {
        setErro("Não foi possível responder. Tente outra vez.");
      }
    } finally {
      setAEnviar(false);
    }
  }

  // ── Estados em que já não há nada a decidir aqui ──
  // (O trabalho que já é dele — `acordada` — tem o seu ecrã: `TrabalhoContratado`.)
  if (t.estado === "desistida" || t.estado === "morta") {
    // Num trabalho CLYON, as frases do painel (`OfertaDaClyon`): quem ficou, ou que foi cancelado.
    // d2 (18-11-2026): o pedido fechou pela validade do orçamento — não é um cancelamento.
    const semResposta =
      porqueTerminou({ estado: t.estado, pedidoCancelado: t.pedidoCancelado, pedidoFechadoSemResposta: t.pedidoFechadoSemResposta }) ===
      "sem_resposta";
    if (t.ofertaClyon) {
      return (
        <Caixa>
          <TituloDaCaixa>
            {t.estado === "morta"
              ? semResposta
                ? PORQUE_A_NEGOCIACAO_TERMINOU.sem_resposta
                : t.pedidoCancelado
                  ? "Este trabalho foi cancelado pela CLYON"
                  : "A CLYON escolheu outro profissional"
              : "Recusou este trabalho"}
          </TituloDaCaixa>
        </Caixa>
      );
    }
    // A razão é a do painel e do aviso no telemóvel: ficou com outro, desistência, cancelado (d5, 28-10-2026),
    // e, desde a d2, fechado porque o cliente não respondeu ao orçamento.
    const porque = porqueTerminou({
      estado: t.estado,
      pedidoCancelado: t.pedidoCancelado,
      pedidoFechadoSemResposta: t.pedidoFechadoSemResposta,
    });
    return (
      <Caixa>
        <TituloDaCaixa>{NEGOCIACAO_TERMINADA}</TituloDaCaixa>
        {porque ? <Text style={{ color: c.suave }}>{PORQUE_A_NEGOCIACAO_TERMINOU[porque]}</Text> : null}
      </Caixa>
    );
  }

  const caixaDosAvisos = avisos ? (
    <View style={{ gap: ESPACO.s }}>
      {avisos.lista.map((a) => {
        const ficha = FICHA_DO_AVISO[a as keyof typeof FICHA_DO_AVISO];
        return (
          <Mensagem key={a} tom="aviso" texto={ficha ? `${ficha.titulo}. ${ficha.corpo}` : a} />
        );
      })}
      <Botao
        titulo={FICHA_DO_AVISO[avisos.lista[0] as keyof typeof FICHA_DO_AVISO]?.botao ?? "Percebi — continuar"}
        aoCarregar={() => void agir(avisos.pendente, true)}
        ocupado={aEnviar}
      />
      <Botao titulo="Cancelar" tipo="secundario" aoCarregar={() => setAvisos(null)} />
    </View>
  ) : null;

  if (t.estado === "aguarda_contratacao") {
    // d182: no modelo de 15-11, o valor final do que aceitou (o cliente paga-lhe a ele).
    const finalAceite = valorFinalDe(t, t.valorAcordado ?? (t.ofertaClyon ? t.valorFixo : null));
    return (
      <Caixa>
        <TituloDaCaixa>{t.ofertaClyon ? "Aceitou — a CLYON vai escolher" : "À espera do cliente"}</TituloDaCaixa>
        <Text style={{ color: c.tinta, fontSize: LETRA.normal, lineHeight: 23 }}>
          {finalAceite
            ? t.ofertaClyon
              ? `Aceitou o trabalho de ${euros(t.valorAcordado ?? t.valorFixo ?? 0)} sem IVA. A CLYON escolhe entre os profissionais que aceitaram, e avisa-o se for o escolhido.`
              : `Aceitou ${euros(t.valorAcordado ?? 0)}${u} sem IVA. Falta o cliente confirmar que o contrata — pode estar a falar com mais profissionais.`
            : t.ofertaClyon
              ? `Aceitou o trabalho de ${euros(t.valorAcordado ?? t.valorFixo ?? 0)} (ganhos estimados de ${euros(quantoOProfissionalRecebe(t.valorAcordado ?? t.valorFixo ?? 0, t.taxas))}). A CLYON escolhe entre os profissionais que aceitaram, e avisa-o se for o escolhido.`
              : `Aceitou ${euros(quantoOProfissionalRecebe(t.valorAcordado ?? 0, t.taxas))}${u}. Falta o cliente confirmar que o contrata — pode estar a falar com mais profissionais.`}
        </Text>
        {finalAceite ? <ValorFinal v={finalAceite} unidade={u} estimativa={estimativaDoValorFinal(t, finalAceite)} /> : null}
        {t.viaturaDaCarga ? <ViaturaDaCarga v={t.viaturaDaCarga} /> : null}
        {erro ? <Mensagem texto={erro} /> : null}
        <Sair confirmar={confirmarSaida} setConfirmar={setConfirmarSaida} titulo="Desistir" aEnviar={aEnviar} aoConfirmar={() => void agir({ accao: "desistir" })} />
      </Caixa>
    );
  }

  // ── Trabalho CLYON: valor fixo, aceitar ou recusar ──
  if (e.valorFixo) {
    const valor = e.valorParaAceitar;
    // d182: no modelo de 15-11, o valor final — o cliente paga-lhe a ele.
    const finalFixo = valorFinalDe(t, valor);
    return (
      <Caixa>
        <TituloDaCaixa>Valor fixo da CLYON</TituloDaCaixa>
        <ImpedimentoDoPedido b={bloqueio} />
        {finalFixo ? (
          <ValorFinal v={finalFixo} />
        ) : valor != null ? (
          <View style={{ gap: 2 }}>
            <Text style={[estilos.numero, { color: c.bom }]}>{euros(quantoOProfissionalRecebe(valor, t.taxas))}</Text>
            <Text style={{ color: c.suave }}>o que recebe · trabalho de {euros(valor)} sem IVA</Text>
          </View>
        ) : null}
        <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1 }}>
          Deseja aceitar este trabalho? Não há propostas: só aceitar ou recusar.
        </Text>
        {/* d54: no modelo de 15-11 (pelo `noNovoModelo` do servidor) o cliente paga-lhe a ele — nunca «a CLYON paga-lhe». */}
        <Text style={{ color: c.tinta, fontSize: LETRA.normal, lineHeight: 22 }}>{fraseDoTrabalhoClyon(t)}</Text>
        <Text style={{ color: c.tinta, fontSize: LETRA.normal, lineHeight: 22 }}>
          {t.ofertaClyon === "directa"
            ? "A CLYON escolheu-o para este trabalho. Se aceitar, é seu — a morada e o contacto do cliente aparecem logo."
            : `Foi oferecido a mais profissionais. Se aceitar, fica na lista de quem o quer; a CLYON escolhe e avisa-o. ${SE_O_CLIENTE_NAO_RESPONDER}`}
        </Text>
        <SugeriaParaOsSeusCustos t={t} />
        <AvisosDoValor t={t} />
        {erro ? <Mensagem texto={erro} /> : null}
        <SaidaDoImpedimento impedimento={impedimento} />
        {caixaDosAvisos ?? (
          <>
            {e.podeAceitar ? <Botao titulo="Aceitar o trabalho" ocupado={aEnviar} desactivado={impedido} aoCarregar={() => void agir({ accao: "aceitar" })} /> : null}
            <Sair confirmar={confirmarSaida} setConfirmar={setConfirmarSaida} titulo="Recusar" aEnviar={aEnviar} aoConfirmar={() => void agir({ accao: "recusar" })} />
          </>
        )}
      </Caixa>
    );
  }

  /*
   * A PRIMEIRA RESPOSTA DO ESCOLHIDO, NUM TOQUE — 11-11-2026 (d6): «Confirmo:
   * faço por X/h + IVA» ou «Propor um valor mais baixo», em vez do formulário,
   * como no painel. A partir da segunda proposta volta a negociação de sempre.
   */
  const primeira = primeiraRespostaDe(t);
  if (escolhida && primeira) {
    return (
      <Caixa>
        <ImpedimentoDoPedido b={bloqueio} />
        <MudancaEscolhidaPeloCliente m={escolhida} />
        {/* d182: a hora dele no valor final — o que o cliente lhe paga por hora e o que fica para si. */}
        {valorFinalDe(t, escolhida.hora) ? (
          <ValorFinal v={valorFinalDe(t, escolhida.hora)!} unidade="/hora" estimativa={estimativaDoValorFinal(t, valorFinalDe(t, escolhida.hora))} />
        ) : null}
        <MapaDoPercurso percurso={t.percurso} />
        <AvisosDoValor t={t} />
        {t.materiaisTexto ? <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1 }}>{t.materiaisTexto}</Text> : null}
        <ConfirmarAHora
          negociacaoId={t.negociacaoId}
          impedido={impedido}
          textos={primeira}
          hora={escolhida.hora}
          taxas={t.taxas}
          valorFinal={(v) => valorFinalDe(t, v)}
          aoMudar={recarregar}
          sair={(p) => <Sair confirmar={confirmarSaida} setConfirmar={setConfirmarSaida} titulo={p.titulo} aEnviar={p.aEnviar} aoConfirmar={p.aoConfirmar} />}
        />
        <NotaDaNegociacao />
      </Caixa>
    );
  }

  // ── Pedido normal: negociação com o cliente ──
  const valorProposto = lerValor(texto);
  const sugestao =
    t.sugestao && (horasDitas != null || pessoasDitas != null)
      ? (sugestaoComOutraEquipa(t.sugestao, horasDitas ?? t.sugestao.horas, pessoasDitas ?? t.sugestao.pessoas) ?? t.sugestao)
      : t.sugestao;
  // Só com as parcelas todas é que a conta se refaz; uma sugestão antiga não mostra os campos.
  const podeMudarAConta = t.sugestao != null && sugestaoComOutraEquipa(t.sugestao, t.sugestao.horas, t.sugestao.pessoas) != null;
  /*
   * d217: A BASE DOS ATALHOS E DO EXEMPLO é o «Valor sugerido pela CLYON» do
   * pedido, sem IVA e na unidade dele — não a conta do custo (havia quem a
   * propusesse). Sem ele, a conta. Numa mudança escolhida pelo cliente, a hora dele.
   */
  const baseProposta = escolhida
    ? null
    : baseDaProposta(t.valorDaClyon != null ? (t.valorDoTrabalhoDaClyon ?? null) : null, sugestao?.precoSugerido ?? null);
  const exemplo = exemploDoValor(baseProposta);
  return (
    <Caixa>
      <TituloDaCaixa>{e.podeAceitar ? "O cliente fez uma proposta" : "A sua proposta"}</TituloDaCaixa>
      <ImpedimentoDoPedido b={bloqueio} />
      {escolhida ? <MudancaEscolhidaPeloCliente m={escolhida} /> : null}
      {/* O percurso (11-11-2026): só as localidades até ser contratado. */}
      {escolhida ? <MapaDoPercurso percurso={t.percurso} /> : null}
      {t.estado === "aberta" && !escolhida ? <Concorrencia t={t} /> : null}
      {e.primeiraProposta ? <ValorSugeridoPelaClyon t={t} /> : null}
      <AvisosDoValor t={t} />
      {t.materiaisTexto ? <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1 }}>{t.materiaisTexto}</Text> : null}
      {t.serviceType === "mudanca" && (e.podeAceitar || e.podePropor) && !avisos ? (
        <MateriaisDaProposta escolha={materiais} aoMudar={setMateriais} />
      ) : null}
      {diasDitos && !dias.mexido ? (
        <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1 }}>O cliente lê: «Pode ir {diasDitos}.»</Text>
      ) : null}
      {!e.valorFixo && (e.podeAceitar || e.podePropor) && !avisos ? <DiasDaProposta escolha={dias} aoMudar={setDias} /> : null}

      {e.podeAceitar && e.valorParaAceitar != null ? (
        <View style={{ gap: ESPACO.s }}>
          {valorFinalDe(t, e.valorParaAceitar) ? (
            /* d182: no modelo de 15-11, o valor final do que o cliente propõe — o que lhe paga e o que fica para si. */
            <>
              <Text style={{ color: c.suave }}>
                Se aceitar · o cliente propõe {euros(e.valorParaAceitar)}
                {u} sem IVA
              </Text>
              <ValorFinal
                v={valorFinalDe(t, e.valorParaAceitar)!}
                unidade={u}
                estimativa={estimativaDoValorFinal(t, valorFinalDe(t, e.valorParaAceitar))}
              />
            </>
          ) : (
            <>
              <Text style={[estilos.numero, { color: c.bom }]}>
                {euros(quantoOProfissionalRecebe(e.valorParaAceitar, t.taxas))}
                {u}
              </Text>
              <Text style={{ color: c.suave }}>
                o que recebe{t.formaDePagamento === "dinheiro" ? " em mão" : ""} se aceitar · o cliente propõe {euros(e.valorParaAceitar)}
                {u} sem IVA
              </Text>
              {aoLado(quantoOProfissionalRecebe(e.valorParaAceitar, t.taxas)) ? (
                <Text style={{ color: c.tinta, fontWeight: "600" }}>Total estimado {aoLado(quantoOProfissionalRecebe(e.valorParaAceitar, t.taxas))}</Text>
              ) : null}
            </>
          )}
          {!avisos ? (
            <Botao
              titulo="Aceitar"
              ocupado={aEnviar}
              desactivado={impedido || faltaResponderAosMateriais(t.serviceType, materiais)}
              aoCarregar={() => void agir({ accao: "aceitar" })}
            />
          ) : null}
          {e.podePropor && !aPropor && !avisos ? (
            <Botao titulo="Propor outro valor" tipo="secundario" aoCarregar={() => setAPropor(true)} />
          ) : null}
        </View>
      ) : null}

      {e.podePropor && aPropor && !avisos ? (
        <View style={{ gap: ESPACO.s }}>
          <Text style={{ color: c.tinta, fontWeight: "600" }}>{coloqueOSeuValor(t.baseDoPreco)}</Text>
          <TextInput
            value={texto}
            onChangeText={setTexto}
            keyboardType="decimal-pad"
            placeholder={exemplo != null ? String(exemplo).replace(".", ",") : "0,00"}
            placeholderTextColor={c.suave}
            accessibilityLabel="Valor a propor, sem IVA"
            editable={!impedido}
            style={[estilos.campo, { borderColor: c.linha, color: c.tinta, backgroundColor: c.fundo }]}
          />
          {escolhida ? <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1, lineHeight: 20 }}>{escolhida.regraDaProposta}</Text> : null}
          {baseProposta != null ? (
            <View style={{ flexDirection: "row", gap: ESPACO.s, flexWrap: "wrap" }}>
              {atalhosDoValor(baseProposta).map((a) => (
                <Pressable key={a.rotulo} onPress={() => setTexto(String(a.valor).replace(".", ","))} style={[estilos.atalho, { borderColor: c.linha }]}>
                  <Text style={{ color: c.marca, fontWeight: "700" }}>
                    {a.rotulo} · {String(a.valor).replace(".", ",")} €{u}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          {/*
            d182: ANTES DE ENVIAR, quanto o cliente lhe vai pagar e quanto fica para si
            — a mesma conta do cartão e do backoffice. Fora do modelo de 15-11, a frase de sempre.
          */}
          {valorProposto != null && valorFinalDe(t, valorProposto) ? (
            <View style={[estilos.sugestao, { backgroundColor: c.fundo }]}>
              <ValorFinal
                v={valorFinalDe(t, valorProposto)!}
                unidade={u}
                estimativa={estimativaDoValorFinal(t, valorFinalDe(t, valorProposto))}
                compacto
              />
            </View>
          ) : (
            <Text style={{ color: c.suave }}>
              {valorProposto != null
                ? `Recebe ${euros(quantoOProfissionalRecebe(valorProposto, t.taxas))}${u}, já com a taxa.${
                    aoLado(quantoOProfissionalRecebe(valorProposto, t.taxas)) ? ` No total, ${aoLado(quantoOProfissionalRecebe(valorProposto, t.taxas))}.` : ""
                  }`
                : `Escreva o valor, por exemplo ${exemplo != null ? String(exemplo).replace(".", ",") : "120,50"}.`}
            </Text>
          )}
          {baixoPorConfirmar != null && baixoPorConfirmar.valor === valorProposto ? (
            /* d217: muito abaixo do valor sugerido (mais de 40 %) ou abaixo do chão — pergunta antes, sem bloquear. */
            <View style={{ gap: ESPACO.s }}>
              <Mensagem tom="aviso" texto={baixoPorConfirmar.aviso} />
              <Botao
                titulo={BOTAO_ENVIAR_NA_MESMA}
                ocupado={aEnviar}
                desactivado={impedido || faltaResponderAosMateriais(t.serviceType, materiais)}
                aoCarregar={() => {
                  setBaixoPorConfirmar(null);
                  void agir({ accao: "propor", valor: valorProposto });
                }}
              />
              <Botao titulo={BOTAO_REVER_O_VALOR} tipo="secundario" aoCarregar={() => setBaixoPorConfirmar(null)} />
            </View>
          ) : (
            <Botao
              titulo="Enviar proposta"
              ocupado={aEnviar}
              desactivado={impedido || valorProposto == null || faltaResponderAosMateriais(t.serviceType, materiais)}
              aoCarregar={() => {
                if (valorProposto == null) return;
                const aviso = escolhida ? null : avisoDoValor(valorProposto, baseProposta, sugestao?.custoMinimo ?? null);
                if (aviso) {
                  setBaixoPorConfirmar({ valor: valorProposto, aviso });
                  return;
                }
                void agir({ accao: "propor", valor: valorProposto });
              }}
            />
          )}
          <Text style={{ color: c.suave, fontSize: LETRA.pequena }}>
            {e.propostasPorUsar} de {MAX_PROPOSTAS_POR_LADO} propostas por usar.
          </Text>
        </View>
      ) : null}

      {/*
        d217: A CONTA DO CUSTO, RECOLHIDA E DEBAIXO DO CAMPO. À vista, só a
        frase do chão; a conta (tempo, pessoas, parcelas) abre-se em «Ver o seu custo».
      */}
      {sugestao && e.primeiraProposta && e.podePropor && !escolhida ? (
        <View style={[estilos.sugestao, { backgroundColor: c.marcaSuave }]}>
          <Text style={{ color: c.tinta, fontSize: LETRA.pequena + 1, lineHeight: 20 }}>
            {fraseDoChao(`${euros(sugestao.custoMinimo)}${u}`)}
          </Text>
          <Recolhido titulo={VER_O_SEU_CUSTO}>
            <Text style={{ color: c.marca, fontWeight: "700" }}>Sugestão CLYON, calculada para si</Text>
            {podeMudarAConta ? (
              <View style={{ gap: ESPACO.s, marginTop: ESPACO.xs }}>
                <Text style={{ color: c.suave, fontSize: LETRA.pequena, lineHeight: 18 }}>{COMO_PREENCHER_O_CHAO}</Text>
                <Contador
                  rotulo="Tempo estimado"
                  valor={horasPorExtenso(sugestao.horas)}
                  aoTirar={() => setHorasDitas(horasValidas(sugestao.horas - 0.5))}
                  aoPor={() => setHorasDitas(horasValidas(sugestao.horas + 0.5))}
                />
                <Contador
                  rotulo="Quantas pessoas"
                  valor={`${sugestao.pessoas} ${sugestao.pessoas === 1 ? "pessoa" : "pessoas"}`}
                  aoTirar={() => setPessoasDitas(pessoasValidas(sugestao.pessoas - 1))}
                  aoPor={() => setPessoasDitas(pessoasValidas(sugestao.pessoas + 1))}
                />
                {horasDitas != null || pessoasDitas != null ? (
                  <Text
                    onPress={() => {
                      setHorasDitas(null);
                      setPessoasDitas(null);
                    }}
                    accessibilityRole="button"
                    style={{ color: c.marca, fontWeight: "700", fontSize: LETRA.pequena + 1 }}
                  >
                    Repor a nossa conta
                  </Text>
                ) : null}
                {(sugestao.pressupostos ?? []).map((linha) => (
                  <Text key={linha} style={{ color: c.suave, fontSize: LETRA.pequena, lineHeight: 18 }}>
                    · {linha}
                  </Text>
                ))}
              </View>
            ) : null}
          </Recolhido>
        </View>
      ) : null}

      {/* A proposta dele à espera do cliente, com o valor e o que recebe — o painel (A16; B2, linha 65). */}
      <APropostaDele t={t} />
      {!e.podeAceitar && !e.podePropor && !escolhida?.respostaTexto ? (
        <Text style={{ color: c.tinta, fontSize: LETRA.normal }}>A sua proposta está com o cliente. Avisamos quando ele responder.</Text>
      ) : null}
      {!e.podePropor && e.propostasPorUsar === 0 ? (
        <Mensagem
          tom="aviso"
          texto={`Gastou as ${MAX_PROPOSTAS_POR_EXTENSO} propostas. Só pode aceitar o que está em cima da mesa ou desistir.`}
        />
      ) : null}

      {erro ? <Mensagem texto={erro} /> : null}
      <SaidaDoImpedimento impedimento={impedimento} />
      {caixaDosAvisos}
      {e.podeDesistir && !avisos ? (
        <Sair confirmar={confirmarSaida} setConfirmar={setConfirmarSaida} titulo="Não estou interessado" aEnviar={aEnviar} aoConfirmar={() => void agir({ accao: "desistir" })} />
      ) : null}
      <NotaDaNegociacao />
    </Caixa>
  );
}

/** A nota do painel: a negociação é só de valores. */
function NotaDaNegociacao() {
  const c = useCores();
  // d217: recolhida — uma linha por omissão.
  return (
    <View style={{ marginTop: ESPACO.xs }}>
      <Recolhido titulo="Porque é que não há mensagens">
        <Text style={{ color: c.suave, fontSize: LETRA.pequena, lineHeight: 18 }}>
          Porque é que não há mensagens: a negociação é só de valores. Sem conversa não há combinação por fora — e é isso
          que mantém o acordo por escrito, dos dois lados. Tem {MAX_PROPOSTAS_POR_EXTENSO} propostas.{" "}
          {A_SUA_PROPOSTA_VALE}
        </Text>
      </Recolhido>
    </View>
  );
}

/**
 * «O CLIENTE ESCOLHEU-O» — 11-11-2026. Numa mudança com a lista de parceiros,
 * em vez do valor de partida da plataforma: a equipa, a estimativa, a hora
 * dele congelada (e o que recebe à hora) e o prazo para responder. Os textos
 * vêm da API (mudanca-escolhida-pelo-cliente.ts), como no painel.
 */
function MudancaEscolhidaPeloCliente({ m }: { m: NonNullable<Trabalho["mudancaEscolhida"]> }) {
  const c = useCores();
  return (
    <View style={[estilos.sugestao, { backgroundColor: c.marcaSuave }]}>
      <Text style={{ color: c.marca, fontSize: LETRA.media, fontWeight: "800" }}>{m.titulo}</Text>
      <Text style={{ color: c.tinta, fontWeight: "600" }}>{m.equipaTexto}</Text>
      {m.estimativa ? <Text style={{ color: c.tinta, lineHeight: 21 }}>{m.estimativa.texto}</Text> : null}
      {m.estimativa ? <Text style={{ color: c.suave, lineHeight: 20 }}>{m.estimativa.recebeTexto}</Text> : null}
      <Text style={{ color: c.tinta, fontWeight: "600", marginTop: ESPACO.xs }}>{m.horaTexto}</Text>
      <Text style={{ color: c.bom, fontSize: LETRA.media, fontWeight: "800" }}>{m.recebeTexto}</Text>
      {/* Depois do prazo a frase é comprida («…ainda pode responder, mas o cliente já foi avisado»): em texto, não em etiqueta. */}
      {m.prazoTexto && m.prazoPassou ? <Text style={{ color: c.suave, lineHeight: 20 }}>{m.prazoTexto}</Text> : null}
      {m.prazoTexto && !m.prazoPassou ? <Etiqueta texto={m.prazoTexto} tom="aviso" /> : null}
      {/* Depois de confirmar ou de propor mais baixo (d6): a frase da rota, no lugar dos botões. */}
      {m.respostaTexto ? <Mensagem tom="bom" texto={m.respostaTexto} /> : null}
    </View>
  );
}

/** «A sua proposta X · Recebe Y» — enquanto a última proposta pendente é a dele. */
function APropostaDele({ t }: { t: Trabalho }) {
  const c = useCores();
  const p = propostaPendente(t);
  if (!p || p.por !== "profissional") return null;
  const u = sufixoDoValor(t);
  const total = estimativaAoLado(t, quantoOProfissionalRecebe(p.valor, t.taxas));
  // d182: no modelo de 15-11, a proposta dele com o valor final ao cliente e o que fica para si.
  const final = valorFinalDe(t, p.valor);
  if (final) {
    return (
      <View style={[estilos.sugestao, { backgroundColor: c.fundo }]}>
        <View style={estilos.lado}>
          <Text style={{ flex: 1, color: c.suave }}>A sua proposta</Text>
          <Text style={{ color: c.tinta, fontWeight: "700" }}>
            {euros(p.valor)}
            {u} sem IVA
          </Text>
        </View>
        <ValorFinal v={final} unidade={u} estimativa={estimativaDoValorFinal(t, final)} compacto />
      </View>
    );
  }
  return (
    <View style={[estilos.sugestao, { backgroundColor: c.fundo }]}>
      <View style={estilos.lado}>
        <Text style={{ flex: 1, color: c.suave }}>A sua proposta</Text>
        <Text style={{ color: c.tinta, fontSize: LETRA.titulo, fontWeight: "800" }}>
          {euros(p.valor)}
          {u}
        </Text>
      </View>
      <View style={estilos.lado}>
        <Text style={{ flex: 1, color: c.suave }}>Recebe</Text>
        <Text style={{ color: c.bom, fontSize: LETRA.media, fontWeight: "800" }}>
          {euros(quantoOProfissionalRecebe(p.valor, t.taxas))}
          {u}
        </Text>
      </View>
      {total ? <Text style={{ color: c.suave }}>Total estimado {total}</Text> : null}
    </View>
  );
}

/** Recusar pede uma segunda confirmação — não há volta atrás. */
function Sair(p: { confirmar: boolean; setConfirmar: (v: boolean) => void; titulo: string; aEnviar: boolean; aoConfirmar: () => void }) {
  const c = useCores();
  if (!p.confirmar) return <Botao titulo={p.titulo} tipo="perigo" aoCarregar={() => p.setConfirmar(true)} />;
  return (
    <View style={{ gap: ESPACO.s }}>
      <Text style={{ color: c.tinta }}>Tem a certeza? O trabalho sai da sua lista de pedidos em aberto.</Text>
      <Botao titulo={`Sim, ${p.titulo.toLowerCase()}`} tipo="perigo" ocupado={p.aEnviar} aoCarregar={p.aoConfirmar} />
      <Botao titulo="Cancelar" tipo="secundario" aoCarregar={() => p.setConfirmar(false)} />
    </View>
  );
}

const estilos = StyleSheet.create({
  vazio: { flex: 1, alignItems: "center", justifyContent: "center", gap: ESPACO.l, padding: ESPACO.xl },
  pagina: { padding: ESPACO.l, gap: ESPACO.m },
  foto: { width: 200, height: 140, borderRadius: RAIO.m },
  etiquetas: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  titulo: { fontSize: LETRA.titulo, fontWeight: "800" },
  numero: { fontSize: LETRA.grande, fontWeight: "800", fontVariant: ["tabular-nums"] },
  sugestao: { borderRadius: RAIO.m, padding: ESPACO.m, gap: 4 },
  campo: { borderWidth: 1, borderRadius: RAIO.m, paddingHorizontal: ESPACO.m, minHeight: 52, fontSize: LETRA.media, fontWeight: "700" },
  atalho: { borderWidth: 1, borderRadius: 999, paddingHorizontal: ESPACO.m, paddingVertical: 6 },
  barra: { height: 6, borderRadius: 999, overflow: "hidden" },
  contador: { width: 36, height: 36, borderRadius: 999, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  lado: { flexDirection: "row", alignItems: "baseline", gap: ESPACO.s },
  mais: { flexDirection: "row", alignItems: "center", gap: ESPACO.s, borderWidth: 1, borderRadius: 14, paddingHorizontal: ESPACO.m, minHeight: 50, flexWrap: "wrap" },
  anexo: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderRadius: 999, paddingHorizontal: ESPACO.m, paddingVertical: 8 },
});
