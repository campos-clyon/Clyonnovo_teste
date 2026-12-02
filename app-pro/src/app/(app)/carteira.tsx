import { router, useFocusEffect } from "expo-router";
import { useCallback, useState, type ReactNode } from "react";
import { Pressable, RefreshControl, StyleSheet, View } from "react-native";
import { RolagemComTeclado } from "../../componentes/Teclado";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text, TextInput } from "../../componentes/Texto";
import { Botao, Caixa, ContornosDoFormulario, Mensagem, TituloDaCaixa } from "../../componentes/ui";
import { useConta } from "../../estado/Conta";
import { ErroDaApi, pedir } from "../../lib/api";
import {
  diaCurto,
  FASE_DO_MOVIMENTO,
  lerValorDaTransferencia,
  MINIMO_PARA_LEVANTAR,
  podeTransferir,
  type DividaDaCarteira,
  type LinhaDaCarteira,
  type Movimento,
  type RespostaDaCarteira,
} from "../../lib/conta";
import { euros } from "../../lib/trabalhos";
import { FICA_PARA_SI, linhaQueFechaAConta, O_CLIENTE_PAGA_LHE, textosDoValorFinal } from "../../../../src/lib/valor-final-para-o-parceiro";
import { LinhaDoMovimento } from "../../componentes/LinhaDoMovimento";
import { CopiarReferencia } from "../../componentes/CopiarReferencia";
import { mbwayPendente } from "../../lib/mbway-pendente";
import { promessaDaCarteira } from "../../lib/novo-modelo";
import { ROTULOS_DA_CARTEIRA as R } from "../../../../src/lib/rotulos-da-carteira";
import { rotulosDaCarteira } from "../../../../src/lib/rotulos-da-carteira";
import {
  faltaDaDivida,
  fraseDaDividaEmMao,
  fraseDaDividaNoSaldo,
  linhasDasPartesDaDivida,
} from "../../../../src/lib/frases-da-divida";
import {
  negociacoesDoValorEmAtraso,
  partesDoValorEmAtraso,
  valorEmAtraso,
  explicacaoDoValorEmAtraso,
  PAGAR_A_CLYON,
  PAGAR_O_VALOR_EM_ATRASO,
  type NovoModeloDaCarteira,
} from "../../lib/novo-modelo";
import { ESPACO, LETRA, RAIO, useCores } from "../../tema";
import {
  COMO_PAGAR_A_REFERENCIA,
  MARQUE_OS_TRABALHOS,
  PAGAR,
  PAGAR_SO_ALGUNS,
  PAGAR_TODOS,
  avisoDoMbwayEnviado,
  totalDasMarcadas,
  type PagarDaCarteira,
  type RespostaDoPagar,
} from "../../../../src/lib/pagar-na-carteira-no-ecra";

/**
 * A MINHA CARTEIRA — fase 4, 18-10-2026. A mesma do painel (`Carteira.tsx`):
 * os mesmos cestos, as mesmas frases e a mesma regra para transferir. Os
 * números vêm todos do site (`GET /api/profissionais/carteira`); aqui só se
 * mostram.
 *
 * OS NOMES VÊM DE UM MAPA SÓ — 28-10-2026 (d4). O mesmo dinheiro chamava-se
 * «Cativo» aqui e «Por receber» no painel, e o número de cima («Para
 * receber») confundia-se com ele. Agora os rótulos e as notas vêm de
 * `rotulos-da-carteira.ts`, o mesmo mapa do painel e da ajuda.
 */

/** A nota que fica sozinha numa linha, como frase: maiúscula e ponto final. */
const comoFrase = (nota: string) => `${nota.charAt(0).toUpperCase()}${nota.slice(1)}.`;
export default function Carteira() {
  const c = useCores();
  const margens = useSafeAreaInsets();
  const { carteira, erroDaCarteira, recarregarCarteira } = useConta();
  const [aLer, setALer] = useState(false);
  const [aTransferir, setATransferir] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void recarregarCarteira();
    }, [recarregarCarteira]),
  );

  async function puxar() {
    setALer(true);
    await recarregarCarteira();
    setALer(false);
  }

  return (
    <RolagemComTeclado keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: c.fundo }}
      contentContainerStyle={[estilos.pagina, { paddingTop: margens.top + ESPACO.l, paddingBottom: margens.bottom + ESPACO.xxl }]}
      refreshControl={<RefreshControl refreshing={aLer} onRefresh={() => void puxar()} tintColor={c.marca} colors={[c.marca]} />}
    >
      <Text style={[estilos.titulo, { color: c.tinta }]}>A minha carteira</Text>
      {!carteira ? (
        erroDaCarteira ? (
          <Mensagem texto={erroDaCarteira} />
        ) : (
          // A primeira vez, sem nada guardado: os contornos, para o ecrã não saltar (d153).
          <ContornosDoFormulario campos={3} caixas={2} />
        )
      ) : (
        <Conteudo c={carteira} aTransferir={aTransferir} setATransferir={setATransferir} aoMudar={recarregarCarteira} />
      )}
    </RolagemComTeclado>
  );
}

function Conteudo({
  c: dados,
  aTransferir,
  setATransferir,
  aoMudar,
}: {
  c: RespostaDaCarteira;
  aTransferir: boolean;
  setATransferir: (v: boolean) => void;
  aoMudar: () => Promise<void>;
}) {
  const c = useCores();
  const k = dados.carteira;
  const reservado = Math.max(0, Math.round((k.disponivel - dados.levantavel) * 100) / 100);
  // O modelo de 15-11 (d10): o valor em atraso tem a sua caixa; sai da lista antiga das dívidas.
  const doValorEmAtraso = negociacoesDoValorEmAtraso(dados.novoModelo);
  const dividasAbertas = dados.dividas.filter((d) => !d.paga && !d.abatida && !doValorEmAtraso.has(d.negociacaoId));
  /*
   * O MODELO DE 15-11 PELO SERVIDOR — d16 (13-11-2026): com o `novoModelo` da
   * carteira, as notas que falavam do dinheiro na CLYON dizem que são dos
   * trabalhos de antes da data, e a promessa de «como recebe» é a nova. Nunca
   * pelo relógio do telemóvel.
   *
   * A FATURA ÚNICA TAMBÉM PELO SERVIDOR — d185 (01-12-2026). Desde a data da
   * fatura única (src/lib/taxas-plataforma.ts) o painel diz «só a taxa, sem
   * IVA» (`promessaGeral()`); a app diz o mesmo quando o perfil traz
   * `novoModelo.faturaUnica`, que o site calcula com a mesma data.
   */
  const { perfil } = useConta();
  const noNovoModelo = dados.novoModelo != null;
  const R = rotulosDaCarteira(noNovoModelo);
  const promessa = promessaDaCarteira(noNovoModelo, perfil?.novoModelo?.faturaUnica === true);
  const porReceber = dados.resumo?.porReceber ?? Math.round((k.disponivel + k.aCaminho) * 100) / 100;
  const porConfirmar = dados.resumo?.porConfirmarOPagamento ?? 0;
  const porCobrar = dados.resumo ? dados.resumo.clienteAindaNaoPagou : k.porCobrar;

  return (
    <>
      {dados.bloqueioEmDinheiro ? <Mensagem texto={dados.bloqueioEmDinheiro.explicacao} /> : null}
      {/* d167 (30-11-2026): «Pagar» — o total do que deve à CLYON, numa só referência (ou MB WAY), gerada na hora. */}
      {dados.pagar ? <PagarNaCarteira pagar={dados.pagar} aoMudar={aoMudar} /> : null}
      {/* O modelo de 15-11 (d10): o valor em atraso, logo em cima — o stand-by diz-se aqui. Nada antes da data. */}
      {dados.novoModelo && dados.novoModelo.valores.length > 0 ? <ValorEmAtraso nm={dados.novoModelo} aoMudar={aoMudar} /> : null}

      {/* O mais importante em cima (pedido do dono, 18-10-2026): o que tem a receber, sem o futuro. */}
      <Caixa>
        <Text style={{ color: c.suave, fontSize: LETRA.normal, fontWeight: "700" }}>{R.porReceber.rotulo}</Text>
        <Text style={[estilos.grande, { color: c.bom }]}>{euros(porReceber)}</Text>
        <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1, lineHeight: 19 }}>
          {comoFrase(R.porReceber.nota)}
        </Text>
        {reservado > 0 ? (
          <Text style={{ color: c.tinta, fontSize: LETRA.pequena + 1, lineHeight: 20 }}>
            Pode pedir {euros(dados.levantavel)}. Os outros {euros(reservado)} ficam para o que deve à CLYON — abatem-se quando a
            transferência for feita, ou ficam livres se pagar a dívida pela referência.
          </Text>
        ) : null}
        {k.aCaminho > 0 ? (
          <Text style={{ color: c.marca, fontSize: LETRA.pequena + 1, fontWeight: "700" }}>
            {euros(k.aCaminho)} {R.aCaminho.rotulo.toLowerCase()}
          </Text>
        ) : null}
        <View style={estilos.lado}>
          <View style={{ flex: 1 }}>
            <Botao titulo="Transferir" desactivado={!podeTransferir(dados)} aoCarregar={() => setATransferir(!aTransferir)} />
          </View>
          <View style={{ flex: 1 }}>
            <Botao titulo="Histórico" tipo="secundario" aoCarregar={() => router.push("/carteira/historico" as never)} />
          </View>
        </View>
        {aTransferir && podeTransferir(dados) ? (
          <Transferir dados={dados} aoFechar={() => setATransferir(false)} aoMudar={aoMudar} />
        ) : null}
      </Caixa>

      {/* Por baixo, bem separados: o que já recebeu, o que está retido e o que pode pedir. */}
      {/* 30-10-2026 (dono): o que já recebeu, o que está retido e o que pode pedir — os números de `contaDaCarteira`. */}
      <View style={estilos.caixas}>
        <Caixinha
          rotulo={R.pago.rotulo}
          valor={dados.resumo?.recebidoEsteMes ?? k.levantado}
          nota={dados.resumo ? `este mês · ${euros(dados.resumo.recebidoUltimos12Meses)} em 12 meses` : R.pago.nota}
        />
        <Caixinha rotulo={R.aEsperaDaConfirmacao.rotulo} valor={k.cativo} nota={R.aEsperaDaConfirmacao.nota} />
        <Caixinha rotulo={R.disponivel.rotulo} valor={dados.levantavel} nota={R.disponivel.nota} destaque />
      </View>

      {dados.trabalhos ? <ListaDeTrabalhos linhas={dados.trabalhos} /> : null}

      {!dados.temIban ? (
        <Caixa estilo={{ borderColor: c.aviso }}>
          <Text style={{ color: c.tinta, fontSize: LETRA.normal, lineHeight: 22 }}>
            <Text style={{ fontWeight: "800" }}>Falta o IBAN.</Text>{" "}
            {noNovoModelo ? "É para ele que o cliente lhe paga por transferência." : "Sem ele não há para onde transferir o seu saldo."}
          </Text>
          <Botao titulo="Indicar o IBAN" tipo="secundario" aoCarregar={() => router.push("/conta/banco" as never)} />
        </Caixa>
      ) : null}
      {dados.temPedidoPendente ? (
        <Mensagem tom="bom" texto="Tem uma transferência a ser processada. Assim que sair, pode pedir outra." />
      ) : null}

      <Caixa>
        {/* 27-11-2026 (o #558): «o cliente ainda não pagou» sem os confirmados por confirmar o pagamento — como o painel. */}
        {porCobrar > 0 ? <Linha rotulo={R.porCobrar.rotulo} nota={R.porCobrar.nota} valor={porCobrar} tom="aviso" /> : null}
        {porConfirmar > 0 ? (
          <Linha rotulo={R.porConfirmarOPagamento.rotulo} nota={R.porConfirmarOPagamento.nota} valor={porConfirmar} tom="aviso" />
        ) : null}
        <Linha rotulo={R.totalGanho.rotulo} nota={R.totalGanho.nota} valor={k.totalGanho} forte ultima />
      </Caixa>

      <UltimosMovimentos movimentos={dados.movimentos} />

      {/*
        PAGAMENTOS EM DINHEIRO — 01-11-2026 (dono): o recebido em mão, o que
        deve à CLYON e as dívidas trabalho a trabalho ficam numa opção fechada
        por omissão, no fim. No topo só o que tem a receber, o recebido, o que
        espera a confirmação e o que pode pedir.
      */}
      {k.recebidoEmMao > 0 || dados.aPagarAClyon > 0 || k.abatidoEmDividas > 0 || dividasAbertas.length > 0 ? (
        <PagamentosEmDinheiro>
          <Caixa>
            {k.recebidoEmMao > 0 ? <Linha rotulo={R.recebidoEmMao.rotulo} nota={R.recebidoEmMao.nota} valor={k.recebidoEmMao} /> : null}
            {dados.aPagarAClyon > 0 ? (
              <Linha rotulo={R.aPagarAClyon.rotulo} nota={R.aPagarAClyon.nota} valor={dados.aPagarAClyon} tom="aviso" />
            ) : null}
            {k.abatidoEmDividas > 0 ? (
              <Linha rotulo={R.pagoAClyonComOSaldo.rotulo} nota={R.pagoAClyonComOSaldo.nota} valor={k.abatidoEmDividas} />
            ) : null}
          </Caixa>
          {dividasAbertas.map((d) =>
            d.descontaNoSaldo ? (
              <DividaNoSaldo key={d.negociacaoId} d={d} />
            ) : (
              <Divida key={d.negociacaoId} d={d} aoMudar={aoMudar} />
            ),
          )}
        </PagamentosEmDinheiro>
      ) : null}

      <Caixa>
        <TituloDaCaixa>{promessa.proTitulo}</TituloDaCaixa>
        <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1, lineHeight: 20 }}>{promessa.proCorpo}</Text>
      </Caixa>
    </>
  );
}

/**
 * O VALOR EM ATRASO — d10, o modelo de 15-11-2026. Depois de receber do cliente o
 * trabalho, o profissional passa à CLYON a taxa da plataforma e o IVA dela, um trabalho de
 * cada vez, por referência Multibanco ou MB WAY (a mesma rota da carteira do
 * painel, `/api/profissionais/divida`, que no modelo novo pede só a taxa e o
 * IVA dela). Tem 4 dias; depois, a conta fica em stand-by até o pagamento ser
 * confirmado. Os números e os prazos vêm todos do site.
 */
function ValorEmAtraso({ nm, aoMudar }: { nm: NovoModeloDaCarteira; aoMudar: () => Promise<void> }) {
  const c = useCores();
  const agora = Date.now();
  // d4: «Pagar o valor em atraso» só com um valor que já passou do prazo (ou em stand-by); antes, «Pagar a parte da CLYON».
  const atraso = !!nm.standBy || nm.valores.some((v) => valorEmAtraso(v, agora));
  return (
    <Caixa estilo={{ borderColor: nm.standBy ? c.mau : c.aviso }}>
      <TituloDaCaixa>{atraso ? PAGAR_O_VALOR_EM_ATRASO : PAGAR_A_CLYON}</TituloDaCaixa>
      {nm.standBy ? (
        <Text style={{ color: c.mau, fontSize: LETRA.pequena + 1, lineHeight: 20, fontWeight: "600" }}>{nm.standBy.explicacao}</Text>
      ) : (
        <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1, lineHeight: 20 }}>{explicacaoDoValorEmAtraso(nm)}</Text>
      )}
      {nm.valores.map((v) => (
        <UmValorEmAtraso key={v.negociacaoId} v={v} passou={valorEmAtraso(v, agora)} aoMudar={aoMudar} />
      ))}
    </Caixa>
  );
}

function UmValorEmAtraso({
  v,
  passou,
  aoMudar,
}: {
  v: NovoModeloDaCarteira["valores"][number];
  passou: boolean;
  aoMudar: () => Promise<void>;
}) {
  const c = useCores();
  void aoMudar;
  const ref = v.multibanco?.referencia ? v.multibanco : null;
  const prazo = diaCurto(v.prazoAte);

  return (
    <View style={[estilos.transferir, { borderTopColor: c.linha }]}>
      <View style={estilos.lado}>
        <Text style={{ flex: 1, color: c.tinta, fontWeight: "700" }}>{v.pedidoId != null ? `Pedido #${v.pedidoId}` : "Trabalho"}</Text>
        <Text style={{ color: passou ? c.mau : c.aviso, fontWeight: "800", fontSize: LETRA.media }}>{euros(v.total)}</Text>
      </View>
      <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1 }}>{partesDoValorEmAtraso(v, euros)}</Text>
      {/* d4: a linha do site — «A passar à CLYON · X € até dd/mm» no prazo, «Em atraso · …» só depois. Sem ela, a de antes. */}
      {v.linha ? (
        <Text style={{ color: passou ? c.mau : c.aviso, fontSize: LETRA.pequena + 1, fontWeight: "600", lineHeight: 20 }}>{v.linha}</Text>
      ) : prazo ? (
        <Text style={{ color: passou ? c.mau : c.aviso, fontSize: LETRA.pequena + 1, fontWeight: "600", lineHeight: 20 }}>
          {passou ? `Passou o prazo (${prazo}).` : `Pague até ${prazo}.`}
        </Text>
      ) : null}
      {ref ? (
        <View style={[estilos.referencia, { backgroundColor: c.fundo }]}>
          <Campo rotulo="Entidade" valor={ref.entidade ?? "—"} />
          <Campo rotulo="Referência" valor={ref.referencia ?? "—"} />
          <Campo rotulo="Valor" valor={euros(v.total)} />
        </View>
      ) : null}
      {ref ? <CopiarReferencia referencia={ref.referencia} /> : null}
      {ref ? (
        <Text style={{ color: c.suave, fontSize: LETRA.pequena }}>Pague no homebanking ou numa caixa Multibanco, pelo valor exato.</Text>
      ) : null}
      {!ref ? <Text style={{ color: c.suave, fontSize: LETRA.pequena }}>Pague em «Pagar», no topo da carteira.</Text> : null}
    </View>
  );
}

/** «Pagamentos em dinheiro», fechado por omissão — abre-se com um toque (01-11-2026). */
function PagamentosEmDinheiro({ children }: { children: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <Botao
        titulo={aberto ? "Pagamentos em dinheiro ▲" : "Pagamentos em dinheiro ▼"}
        tipo="secundario"
        aoCarregar={() => setAberto(!aberto)}
      />
      {aberto ? children : null}
    </>
  );
}

/**
 * Os trabalhos um a um, com os separadores do painel (30-10-2026). Do n.º maior para o menor.
 * «Por confirmar» tem o seu separador — 27-11-2026 (o #558): um trabalho confirmado sem registo
 * de a quem o cliente pagou nunca aparece em «Por receber». Só aparece quando há algum.
 */
type SeparadorDaCarteira = "por_receber" | "por_confirmar" | "recebido";
function ListaDeTrabalhos({ linhas }: { linhas: LinhaDaCarteira[] }) {
  const c = useCores();
  const [separador, setSeparador] = useState<SeparadorDaCarteira>("por_receber");
  const doGrupo = (g: SeparadorDaCarteira) =>
    linhas.filter((l) =>
      g === "recebido" ? l.grupo === "recebido" : g === "por_confirmar" ? l.grupo === "por_confirmar" : l.grupo === "por_receber" || l.grupo === "retido",
    );
  const separadores: SeparadorDaCarteira[] =
    doGrupo("por_confirmar").length > 0 ? ["por_receber", "por_confirmar", "recebido"] : ["por_receber", "recebido"];
  const mostradas = doGrupo(separador);
  return (
    <Caixa>
      <View style={estilos.lado}>
        {separadores.map((g) => (
          <View key={g} style={{ flex: 1 }}>
            <Botao
              titulo={`${g === "recebido" ? `${R.pago.rotulo}s` : g === "por_confirmar" ? "Por confirmar" : R.porReceber.rotulo} (${doGrupo(g).length})`}
              tipo={separador === g ? undefined : "secundario"}
              aoCarregar={() => setSeparador(g)}
            />
          </View>
        ))}
      </View>
      {mostradas.length === 0 ? <Text style={{ color: c.suave }}>Sem trabalhos aqui.</Text> : null}
      {mostradas.map((l, i) => (
        <View
          key={l.negociacaoId}
          style={{ paddingVertical: ESPACO.s, gap: 2, borderBottomColor: c.linha, borderBottomWidth: i === mostradas.length - 1 ? 0 : StyleSheet.hairlineWidth }}
        >
          <View style={{ flexDirection: "row", gap: ESPACO.s }}>
            <Text style={{ flex: 1, color: c.tinta, fontSize: LETRA.normal, fontWeight: "700" }}>
              #{l.pedidoId ?? l.negociacaoId} · {l.servico ?? "Trabalho"}
            </Text>
            <Text style={{ color: c.tinta, fontSize: LETRA.normal, fontWeight: "800", fontVariant: ["tabular-nums"] }}>
              {euros(l.grupo === "recebido" || l.grupo === "por_confirmar" ? l.recebe : l.falta)}
            </Text>
          </View>
          <Text style={{ color: c.suave, fontSize: LETRA.pequena }}>
            {[l.diaDoTrabalhoTexto, l.cliente].filter(Boolean).join(" · ")}
          </Text>
          {/*
            d182 (CEO e dono, 01-12-2026): no modelo de 15-11 o cliente paga-lhe a ele —
            o valor final, o que fica para si (a verde) e o que passa à CLYON, para conferir.
          */}
          {l.valorFinal ? (
            <>
              <Text style={{ color: c.tinta, fontSize: LETRA.pequena + 1, fontWeight: "700" }}>
                {O_CLIENTE_PAGA_LHE} {euros(l.valorFinal.clientePaga)} {textosDoValorFinal(l.valorFinal).semIvaAoLado}
              </Text>
              <Text style={{ color: c.bom, fontSize: LETRA.pequena + 1, fontWeight: "800" }}>
                {FICA_PARA_SI} {euros(l.valorFinal.ficaParaSi)}
              </Text>
              <Text style={{ color: c.suave, fontSize: LETRA.pequena }}>{linhaQueFechaAConta(l.valorFinal)}</Text>
            </>
          ) : (
            <Text style={{ color: c.suave, fontSize: LETRA.pequena }}>
              Trabalho {euros(l.valor)} sem IVA · taxa da plataforma {euros(l.taxa)} · recebe {euros(l.recebe)}
            </Text>
          )}
          <Text style={{ color: l.grupo === "retido" || l.grupo === "por_confirmar" ? c.aviso : c.tinta, fontSize: LETRA.pequena }}>
            {l.grupo === "recebido" ? `Pago a ${l.recebidoEmTexto ?? "—"} · ${l.como ?? ""}` : l.razao}
          </Text>
        </View>
      ))}
    </Caixa>
  );
}

/** Uma das três caixas (Recebido · À espera da confirmação · Pode pedir já): o nome, o valor e uma linha do que é. */
function Caixinha({ rotulo, valor, nota, destaque = false }: { rotulo: string; valor: number; nota: string; destaque?: boolean }) {
  const c = useCores();
  return (
    <View
      accessibilityLabel={`${rotulo}: ${euros(valor)}, ${nota}`}
      style={[estilos.caixinha, { backgroundColor: c.superficie, borderColor: destaque ? c.bom : c.linha }]}
    >
      <Text style={{ color: c.suave, fontSize: LETRA.pequena, fontWeight: "800", letterSpacing: 0.3 }}>{rotulo.toUpperCase()}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: destaque ? c.bom : c.tinta, fontSize: LETRA.media, fontWeight: "800", fontVariant: ["tabular-nums"] }}>
        {euros(valor)}
      </Text>
      <Text numberOfLines={2} style={{ color: c.suave, fontSize: 11, lineHeight: 14 }}>
        {nota}
      </Text>
    </View>
  );
}

function Linha({
  rotulo,
  nota,
  valor,
  tom,
  forte = false,
  ultima = false,
}: {
  rotulo: string;
  nota?: string;
  valor: number;
  tom?: "aviso";
  forte?: boolean;
  ultima?: boolean;
}) {
  const c = useCores();
  const cor = tom === "aviso" ? c.aviso : c.tinta;
  return (
    <View style={[estilos.linha, { borderBottomColor: c.linha, borderBottomWidth: ultima ? 0 : StyleSheet.hairlineWidth }]}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: cor, fontSize: LETRA.normal, fontWeight: forte ? "700" : "500" }}>{rotulo}</Text>
        {nota ? <Text style={{ color: c.suave, fontSize: LETRA.pequena }}>{nota}</Text> : null}
      </View>
      <Text style={{ color: cor, fontSize: LETRA.media, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{euros(valor)}</Text>
    </View>
  );
}

function Transferir({ dados, aoFechar, aoMudar }: { dados: RespostaDaCarteira; aoFechar: () => void; aoMudar: () => Promise<void> }) {
  const c = useCores();
  const [texto, setTexto] = useState(dados.levantavel.toFixed(2).replace(".", ","));
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState(false);
  const valor = lerValorDaTransferencia(texto, dados.levantavel);
  const reservado = dados.carteira.disponivel > dados.levantavel;

  async function pedirTransferencia() {
    if (valor == null) return;
    setAEnviar(true);
    setErro(null);
    try {
      await pedir("/api/profissionais/levantamento", { metodo: "POST", corpo: { valor } });
      setFeito(true);
      await aoMudar();
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : "Não foi possível pedir a transferência.");
    } finally {
      setAEnviar(false);
    }
  }

  if (feito) {
    return (
      <View style={{ gap: ESPACO.s }}>
        <Mensagem tom="bom" texto="Pedido feito. Tratamos dele em menos de 24 horas; depois o banco costuma demorar mais um dia útil." />
        <Botao titulo="Fechar" tipo="secundario" aoCarregar={aoFechar} />
      </View>
    );
  }
  return (
    <View style={[estilos.transferir, { borderTopColor: c.linha }]}>
      <Text style={{ color: c.tinta, fontWeight: "700", fontSize: LETRA.normal }}>Quanto quer transferir</Text>
      <TextInput
        value={texto}
        onChangeText={setTexto}
        keyboardType="decimal-pad"
        accessibilityLabel="Quanto quer transferir"
        style={[estilos.campo, { borderColor: c.linha, color: c.tinta, backgroundColor: c.fundo }]}
      />
      <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1 }}>
        {reservado
          ? `Pode pedir: ${euros(dados.levantavel)} (o resto fica para o que deve à CLYON)`
          : `${R.disponivel.rotulo}: ${euros(dados.levantavel)}`}
        {"  ·  "}
        <Text
          onPress={() => setTexto(dados.levantavel.toFixed(2).replace(".", ","))}
          style={{ color: c.marca, fontWeight: "700" }}
          accessibilityRole="button"
        >
          Transferir tudo
        </Text>
      </Text>
      <View style={[estilos.conta, { backgroundColor: c.fundo }]}>
        <Text style={{ color: c.suave, fontSize: LETRA.pequena }}>Para a conta</Text>
        <Text style={{ color: c.tinta, fontWeight: "700" }}>
          {dados.iban}
          {dados.titular ? ` · ${dados.titular}` : ""}
        </Text>
      </View>
      {erro ? <Mensagem texto={erro} /> : null}
      <Botao
        titulo={valor != null ? `Pedir ${euros(valor)}` : "Pedir"}
        ocupado={aEnviar}
        desactivado={valor == null}
        aoCarregar={() => void pedirTransferencia()}
      />
      <Text style={{ color: c.suave, fontSize: LETRA.pequena, lineHeight: 18 }}>
        O mínimo por transferência é de {MINIMO_PARA_LEVANTAR} €. Tratamos do pedido em menos de 24 horas e transferimos para o IBAN
        indicado; depois disso, o banco costuma demorar mais um dia útil.
      </Text>
    </View>
  );
}

/**
 * PAGO EM MÃO NUM TRABALHO DA PLATAFORMA — 01-11-2026. Não há referência: a
 * taxa desconta-se do próximo valor que a CLYON lhe transferir. Sem botões.
 */
function DividaNoSaldo({ d }: { d: DividaDaCarteira }) {
  const c = useCores();
  return (
    <Caixa estilo={{ borderColor: c.aviso }}>
      <View style={estilos.lado}>
        <Text style={{ flex: 1, color: c.tinta, fontWeight: "700" }}>
          {d.pedidoId != null ? `#${d.pedidoId} · ` : ""}
          {d.titulo}
        </Text>
        <Text style={{ color: c.aviso, fontWeight: "800", fontSize: LETRA.media }}>{euros(d.total)}</Text>
      </View>
      <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1, lineHeight: 20 }}>{fraseDaDividaNoSaldo(d)}</Text>
      <PartesDaDivida d={d} />
    </Caixa>
  );
}

/**
 * AS DUAS PARTES, CADA UMA COM O SEU ESTADO — 11-11-2026. «IVA: … — pago a
 * 05/11» e «Taxa da plataforma: … — por pagar», e o que falta quando uma já
 * está paga. Os textos são de `frases-da-divida.ts`, os mesmos do painel
 * (`PartesDaDivida` em `Carteira.tsx`). Sem `partes` (site antigo) não mostra nada.
 */
function PartesDaDivida({ d }: { d: DividaDaCarteira }) {
  const c = useCores();
  const linhas = linhasDasPartesDaDivida(d);
  const falta = faltaDaDivida(d);
  if (linhas.length === 0) return null;
  return (
    <View style={{ gap: 2 }}>
      {linhas.map((l) => (
        <Text
          key={l.parte}
          style={{ color: l.paga ? c.suave : c.aviso, fontWeight: l.paga ? "400" : "600", fontSize: LETRA.pequena + 1, lineHeight: 20 }}
        >
          {l.texto}
        </Text>
      ))}
      {falta ? (
        <Text style={{ color: c.aviso, fontWeight: "700", fontSize: LETRA.pequena + 1, lineHeight: 20 }}>{falta}</Text>
      ) : null}
    </View>
  );
}

function Divida({ d, aoMudar }: { d: DividaDaCarteira; aoMudar: () => Promise<void> }) {
  const c = useCores();
  void aoMudar;
  const ref = d.referencia?.metodo === "multibanco" ? d.referencia : null;
  const prazo = diaCurto(d.venceEm);
  const passou = d.venceEm ? new Date(d.venceEm).getTime() < Date.now() : false;

  return (
    <Caixa estilo={{ borderColor: c.aviso }}>
      <View style={estilos.lado}>
        <Text style={{ flex: 1, color: c.tinta, fontWeight: "700" }}>
          {d.pedidoId != null ? `#${d.pedidoId} · ` : ""}
          {d.titulo}
        </Text>
        <Text style={{ color: c.aviso, fontWeight: "800", fontSize: LETRA.media }}>{euros(d.total)}</Text>
      </View>
      {/*
        Sem fatura não há IVA (um pago em mão, 04-11-2026, d9): só a taxa é da
        CLYON. Desde 11-11-2026 (d3) a frase lê a dívida INTEIRA, de
        `frases-da-divida.ts` — a mesma do painel: com o IVA já pago, o que
        falta do IVA é zero e a frase de antes enganava-se no IVA.
      */}
      <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1, lineHeight: 20 }}>{fraseDaDividaEmMao(d)}</Text>
      <PartesDaDivida d={d} />
      {prazo ? (
        <Text style={{ color: c.aviso, fontSize: LETRA.pequena + 1, fontWeight: "600", lineHeight: 20 }}>
          {passou
            ? `Passou o prazo (${prazo}): enquanto não pagar, não pode propor nem aceitar trabalhos em dinheiro.`
            : `Pague até ${prazo}. Depois disso deixa de poder propor e aceitar trabalhos em dinheiro até estar paga.`}
        </Text>
      ) : null}
      {ref ? (
        <View style={[estilos.referencia, { backgroundColor: c.fundo }]}>
          <Campo rotulo="Entidade" valor={ref.entidade ?? "—"} />
          <Campo rotulo="Referência" valor={ref.referencia ?? "—"} />
          <Campo rotulo="Valor" valor={euros(d.total)} />
        </View>
      ) : (
        <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1 }}>Pague em «Pagar», no topo da carteira.</Text>
      )}
      {ref ? <CopiarReferencia referencia={ref.referencia} /> : null}
      {ref && diaCurto(ref.expiraEm) ? (
        <Text style={{ color: c.suave, fontSize: LETRA.pequena }}>
          Válida até {diaCurto(ref.expiraEm)}. Pague no homebanking ou numa caixa Multibanco, pelo valor exato.
        </Text>
      ) : null}
    </Caixa>
  );
}

/**
 * «PAGAR» NA CARTEIRA — d167 (CEO e dono, 30-11-2026). O mesmo do painel
 * (`PagarNaCarteira.tsx`): um botão com o total do que deve; Multibanco (a
 * referência gera-se na hora e aparece logo) ou MB WAY (o telemóvel do perfil
 * já escrito); por baixo, pequeno, «Pagar só alguns trabalhos», todos
 * marcados. Os números e a referência vêm do site; as frases de
 * `pagar-na-carteira-no-ecra.ts`. d43 (02-12-2026): «Copiar a referência» (expo-clipboard,
 * na build nativa) e o MB WAY pedido que ainda vale (`pagar.vivo`).
 */
function PagarNaCarteira({ pagar, aoMudar }: { pagar: PagarDaCarteira; aoMudar: () => Promise<void> }) {
  const c = useCores();
  const [passo, setPasso] = useState<"inicio" | "meio" | "mbway">("inicio");
  const [alguns, setAlguns] = useState(false);
  const [marcadas, setMarcadas] = useState<Set<number>>(() => new Set(pagar.dividas.map((d) => d.negociacaoId)));
  const [telemovel, setTelemovel] = useState(pagar.telemovel ?? "");
  const [aEnviar, setAEnviar] = useState<"multibanco" | "mbway" | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [gerada, setGerada] = useState<RespostaDoPagar["referencia"] | null>(null);

  const total = alguns ? totalDasMarcadas(pagar.dividas, marcadas) : pagar.total;
  const nada = alguns && marcadas.size === 0;
  const ref =
    gerada?.metodo === "multibanco"
      ? gerada
      : !gerada && pagar.vivo?.metodo === "multibanco"
        ? { entidade: pagar.vivo.entidade, referencia: pagar.vivo.referencia, valor: pagar.vivo.valor, expiraEm: pagar.vivo.expiraEm }
        : null;

  async function gerar(metodo: "multibanco" | "mbway") {
    setAEnviar(metodo);
    setErro(null);
    setAviso(null);
    try {
      const r = await pedir<RespostaDoPagar>("/api/profissionais/divida", {
        metodo: "POST",
        corpo: {
          metodo,
          ...(metodo === "mbway" ? { telemovel } : {}),
          ...(alguns ? { negociacoes: [...marcadas] } : {}),
        },
      });
      setGerada(r.referencia);
      setPasso("inicio");
      setAlguns(false);
      if (metodo === "mbway") setAviso(avisoDoMbwayEnviado(r.referencia.valor));
      await aoMudar();
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : "Não foi possível.");
    } finally {
      setAEnviar(null);
    }
  }

  function alternar(id: number) {
    const n = new Set(marcadas);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    setMarcadas(n);
  }

  if (pagar.total <= 0 && !ref) return null;
  return (
    <Caixa estilo={{ borderColor: c.aviso }}>
      <View style={estilos.lado}>
        <Text style={{ flex: 1, color: c.tinta, fontWeight: "800", fontSize: LETRA.normal }}>{R.aPagarAClyon.rotulo}</Text>
        <Text style={{ color: c.aviso, fontWeight: "800", fontSize: LETRA.media }}>{euros(pagar.total)}</Text>
      </View>
      {pagar.dividas.length > 1 ? (
        <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1, lineHeight: 19 }}>
          {pagar.dividas.length} trabalhos. Paga tudo de uma vez: cada um fica pago em separado.
        </Text>
      ) : null}
      {ref ? (
        <>
          <View style={[estilos.referencia, { backgroundColor: c.fundo }]}>
            <Campo rotulo="Entidade" valor={ref.entidade ?? "—"} />
            <Campo rotulo="Referência" valor={ref.referencia ?? "—"} />
            <Campo rotulo="Valor" valor={euros(ref.valor)} />
          </View>
          <CopiarReferencia referencia={ref.referencia} />
          <Text style={{ color: c.suave, fontSize: LETRA.pequena, lineHeight: 18 }}>
            {diaCurto(ref.expiraEm) ? `Válida até ${diaCurto(ref.expiraEm)}. ` : ""}
            {COMO_PAGAR_A_REFERENCIA}
          </Text>
        </>
      ) : null}
      {erro ? <Mensagem texto={erro} /> : null}
      {aviso ? <Mensagem tom="bom" texto={aviso} /> : null}
      {/* d43: o MB WAY pedido que ainda vale — visível mesmo depois de sair do ecrã e voltar. */}
      {!aviso && !ref && mbwayPendente(pagar, euros) ? <Mensagem tom="aviso" texto={mbwayPendente(pagar, euros)!} /> : null}
      {alguns ? (
        <View style={{ gap: ESPACO.xs }}>
          <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1, lineHeight: 19 }}>{MARQUE_OS_TRABALHOS}</Text>
          {pagar.dividas.map((d) => {
            const marcada = marcadas.has(d.negociacaoId);
            return (
              <Pressable
                key={d.negociacaoId}
                onPress={() => alternar(d.negociacaoId)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: marcada }}
                style={[estilos.marcar, { borderColor: c.linha }]}
              >
                <View style={[estilos.caixaDeMarcar, { borderColor: marcada ? c.marca : c.linha, backgroundColor: marcada ? c.marca : "transparent" }]}>
                  {marcada ? <Text style={{ color: c.superficie, fontWeight: "800", fontSize: 13 }}>✓</Text> : null}
                </View>
                <Text style={{ flex: 1, color: c.tinta }}>
                  {d.pedidoId != null ? `#${d.pedidoId} · ` : ""}
                  {d.titulo}
                </Text>
                <Text style={{ color: c.tinta, fontWeight: "700" }}>{euros(d.total)}</Text>
              </Pressable>
            );
          })}
          <View style={estilos.lado}>
            <Text style={{ flex: 1, color: c.suave }}>A pagar agora</Text>
            <Text style={{ color: c.aviso, fontWeight: "800" }}>{euros(total)}</Text>
          </View>
          {nada ? <Text style={{ color: c.mau, fontSize: LETRA.pequena + 1 }}>Marque pelo menos um trabalho.</Text> : null}
        </View>
      ) : null}
      {pagar.total > 0 && passo === "inicio" ? (
        <Botao titulo={`${PAGAR} ${euros(total)}`} desactivado={nada} aoCarregar={() => setPasso("meio")} />
      ) : null}
      {passo === "meio" ? (
        <View style={estilos.lado}>
          <View style={{ flex: 1 }}>
            <Botao titulo="Multibanco" ocupado={aEnviar === "multibanco"} desactivado={nada || aEnviar != null} aoCarregar={() => void gerar("multibanco")} />
          </View>
          <View style={{ flex: 1 }}>
            <Botao titulo="MB WAY" tipo="secundario" desactivado={nada || aEnviar != null} aoCarregar={() => setPasso("mbway")} />
          </View>
        </View>
      ) : null}
      {passo === "mbway" ? (
        <View style={{ gap: ESPACO.s }}>
          <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1 }}>Telemóvel com MB WAY</Text>
          <TextInput
            value={telemovel}
            onChangeText={setTelemovel}
            keyboardType="phone-pad"
            autoComplete="tel"
            style={[estilos.campo, { borderColor: c.linha, color: c.tinta, fontSize: LETRA.normal }]}
          />
          <View style={estilos.lado}>
            <View style={{ flex: 1 }}>
              <Botao titulo="Voltar" tipo="secundario" desactivado={aEnviar != null} aoCarregar={() => setPasso("meio")} />
            </View>
            <View style={{ flex: 1 }}>
              <Botao
                titulo={`Enviar ${euros(total)}`}
                ocupado={aEnviar === "mbway"}
                desactivado={nada || aEnviar != null || telemovel.trim().length < 9}
                aoCarregar={() => void gerar("mbway")}
              />
            </View>
          </View>
        </View>
      ) : null}
      {pagar.dividas.length > 1 ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setAlguns(!alguns);
            setMarcadas(new Set(pagar.dividas.map((d) => d.negociacaoId)));
            setPasso("inicio");
          }}
          style={{ paddingVertical: ESPACO.xs }}
        >
          <Text style={{ color: c.suave, fontSize: LETRA.pequena, textDecorationLine: "underline" }}>
            {alguns ? PAGAR_TODOS : PAGAR_SO_ALGUNS}
          </Text>
        </Pressable>
      ) : null}
    </Caixa>
  );
}

function Campo({ rotulo, valor }: { rotulo: string; valor: string }) {
  const c = useCores();
  return (
    <View style={{ flex: 1, alignItems: "center", gap: 2 }}>
      <Text style={{ color: c.suave, fontSize: 11 }}>{rotulo}</Text>
      {/* d167: selecionável — um toque longo copia (sem build nova). */}
      <Text selectable style={{ color: c.tinta, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{valor}</Text>
    </View>
  );
}

function UltimosMovimentos({ movimentos }: { movimentos: Movimento[] }) {
  const c = useCores();
  if (movimentos.length === 0) return null;
  return (
    <Caixa>
      <TituloDaCaixa>Últimos movimentos</TituloDaCaixa>
      {movimentos.slice(0, 5).map((m, i) => (
        <LinhaDoMovimento key={`${m.tipo}-${m.id}`} m={m} ultima={i === Math.min(4, movimentos.length - 1)} />
      ))}
      <Botao titulo="Ver o histórico todo" tipo="secundario" aoCarregar={() => router.push("/carteira/historico" as never)} />
      <Text style={{ color: c.suave, fontSize: LETRA.pequena }}>O que sai da carteira aparece a menos.</Text>
    </Caixa>
  );
}

const estilos = StyleSheet.create({
  pagina: { paddingHorizontal: ESPACO.l, gap: ESPACO.l },
  titulo: { fontSize: LETRA.grande, fontWeight: "800" },
  grande: { fontSize: 34, fontWeight: "800", fontVariant: ["tabular-nums"] },
  lado: { flexDirection: "row", gap: ESPACO.s, alignItems: "center" },
  caixas: { flexDirection: "row", gap: ESPACO.s },
  caixinha: { flex: 1, borderWidth: 1, borderRadius: RAIO.l, padding: ESPACO.s + 2, gap: 2, minHeight: 84 },
  linha: { flexDirection: "row", alignItems: "center", gap: ESPACO.m, paddingVertical: ESPACO.s },
  transferir: { gap: ESPACO.s, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: ESPACO.m, marginTop: ESPACO.xs },
  campo: { borderWidth: 1, borderRadius: RAIO.m, paddingHorizontal: ESPACO.m, minHeight: 52, fontSize: LETRA.titulo, fontWeight: "700" },
  conta: { borderRadius: RAIO.m, padding: ESPACO.m, gap: 2 },
  referencia: { flexDirection: "row", borderRadius: RAIO.m, padding: ESPACO.m },
  marcar: { flexDirection: "row", alignItems: "center", gap: ESPACO.s, minHeight: 44, borderBottomWidth: StyleSheet.hairlineWidth },
  caixaDeMarcar: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, alignItems: "center", justifyContent: "center" },
});
