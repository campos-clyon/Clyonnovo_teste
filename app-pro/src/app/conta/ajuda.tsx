import Ionicons from "@expo/vector-icons/Ionicons";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import { RolagemComTeclado } from "../../componentes/Teclado";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "../../componentes/Texto";
import { Botao, Caixa, CampoDeTexto, Escolhas, Etiqueta, FormularioComErros, GrupoComErro, Mensagem, TituloDaCaixa, useFormulario } from "../../componentes/ui";
import { ErroDaApi, errosPorCampo, pedir } from "../../lib/api";
import { diaCurto } from "../../lib/conta";
import { perguntasDaAjuda } from "../../lib/novo-modelo";
import { useConta } from "../../estado/Conta";
import {
  ASSUNTOS_DE_AJUDA,
  MINIMO_DA_MENSAGEM,
  rotuloDoAssunto,
  taxasDaAjuda,
  type AssuntoDeAjuda,
} from "../../../../src/lib/ajuda-plataforma";
import { IDENTIFICACAO } from "../../../../src/lib/identificacao-legal";
import { PEDIDO_DE_AJUDA_ENVIADO } from "../../../../src/lib/textos-aos-parceiros";
import type { Taxas } from "../../../../src/lib/taxas-plataforma";
import { ESPACO, LETRA, RAIO, useCores } from "../../tema";

/**
 * AJUDA — o ecrã «Ajuda» do painel: as perguntas de sempre, o telefone da
 * CLYON, o que já perguntou e a resposta, e um pedido novo
 * (`/api/profissionais/ajuda`). As perguntas e os assuntos vêm do ficheiro do
 * site.
 *
 * A TAXA EM VIGOR — 28-10-2026 (d8). «Quanto é que a CLYON leva?» diz a taxa
 * que a rota manda com a lista (`taxas`), como o painel; até ela chegar (ou
 * sem ela), diz o nome da taxa sem número, e nunca um número escrito à mão.
 *
 * O MODELO PELO SERVIDOR — 15-11-2026 (d27, parte 3). As respostas do dinheiro
 * seguem o modelo que o servidor diz (`novoModelo` do perfil), como «Como
 * funciona» e a carteira — nunca o relógio do telemóvel.
 */

type PedidoDeAjuda = {
  id: number;
  assunto: string;
  mensagem: string;
  estado: string;
  respostas: Array<{ texto: string; em: string; por: string }>;
  createdAt: string;
};

const ESTADO: Record<string, { texto: string; tom: "aviso" | "marca" | "bom" | "neutro" }> = {
  open: { texto: "à espera de resposta", tom: "aviso" },
  in_progress: { texto: "a ser tratado", tom: "marca" },
  waiting_customer: { texto: "à espera de si", tom: "marca" },
  closed: { texto: "resolvido", tom: "bom" },
};

export default function Ajuda() {
  const c = useCores();
  const margens = useSafeAreaInsets();
  const [aberta, setAberta] = useState<number | null>(null);
  const [pedidos, setPedidos] = useState<PedidoDeAjuda[]>([]);
  const [taxas, setTaxas] = useState<Taxas | null>(null);
  const { perfil } = useConta();
  const noNovoModelo = perfil?.novoModelo != null;
  // d163: a fatura única também é o servidor que a diz (`faturaUnica` do perfil).
  const faturaUnica = perfil?.novoModelo?.faturaUnica === true;
  const perguntas = useMemo(() => perguntasDaAjuda(taxas, noNovoModelo, faturaUnica), [taxas, noNovoModelo, faturaUnica]);
  const telefone = IDENTIFICACAO.telefone;

  const ler = useCallback(() => {
    void pedir<{ pedidos: PedidoDeAjuda[]; taxas?: unknown }>("/api/profissionais/ajuda")
      .then((r) => {
        setPedidos(r.pedidos ?? []);
        setTaxas(taxasDaAjuda(r.taxas));
      })
      .catch(() => {});
  }, []);
  useEffect(() => ler(), [ler]);

  return (
    <RolagemComTeclado
      style={{ backgroundColor: c.fundo }}
      contentContainerStyle={[estilos.pagina, { paddingBottom: margens.bottom + ESPACO.xxl }]}
      keyboardShouldPersistTaps="handled"
    >
      <Caixa estilo={{ padding: 0, gap: 0, overflow: "hidden" }}>
        {perguntas.map((p, i) => {
          const aqui = aberta === i;
          return (
            <View key={p.pergunta} style={{ borderBottomWidth: i === perguntas.length - 1 ? 0 : StyleSheet.hairlineWidth, borderBottomColor: c.linha }}>
              <Pressable
                onPress={() => setAberta(aqui ? null : i)}
                accessibilityRole="button"
                accessibilityState={{ expanded: aqui }}
                style={({ pressed }) => [estilos.pergunta, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={{ flex: 1, color: c.tinta, fontWeight: "700", lineHeight: 21 }}>{p.pergunta}</Text>
                <Ionicons name={aqui ? "chevron-up" : "chevron-down"} size={18} color={c.suave} />
              </Pressable>
              {aqui ? <Text style={[estilos.resposta, { color: c.tinta }]}>{p.resposta}</Text> : null}
            </View>
          );
        })}
      </Caixa>

      <Botao titulo={`Ligar à CLYON — ${telefone}`} tipo="secundario" aoCarregar={() => void Linking.openURL(`tel:${telefone.replace(/\s/g, "")}`)} />

      {pedidos.length > 0 ? (
        <View style={{ gap: ESPACO.s }}>
          <Text style={{ color: c.suave, fontWeight: "800", fontSize: LETRA.pequena }}>O QUE JÁ PERGUNTOU</Text>
          {pedidos.map((p) => {
            const e = ESTADO[p.estado] ?? ESTADO.open;
            return (
              <Caixa key={p.id}>
                <View style={estilos.linha}>
                  <Text style={{ flex: 1, color: c.tinta, fontWeight: "700" }}>{rotuloDoAssunto(p.assunto)}</Text>
                  <Etiqueta texto={e.texto} tom={e.tom} />
                </View>
                <Text style={{ color: c.suave, fontSize: LETRA.pequena }}>{diaCurto(p.createdAt)}</Text>
                <Text style={{ color: c.tinta, lineHeight: 21 }} numberOfLines={4}>
                  {p.mensagem}
                </Text>
                {p.respostas.map((r, i) => (
                  <View key={i} style={[estilos.resposta2, { backgroundColor: c.marcaSuave }]}>
                    <Text style={{ color: c.marca, fontWeight: "700", fontSize: LETRA.pequena }}>
                      {r.por || "CLYON"} · {diaCurto(r.em)}
                    </Text>
                    <Text style={{ color: c.tinta, lineHeight: 21 }}>{r.texto}</Text>
                  </View>
                ))}
              </Caixa>
            );
          })}
        </View>
      ) : null}

      <NovoPedido aoEnviar={ler} />
    </RolagemComTeclado>
  );
}


/** Os nomes curtos do aviso «Falta: …», pela ordem do ecrã (d9). */
const ROTULOS_DA_AJUDA: Record<string, string> = {
  assunto: "assunto",
  mensagem: "o que se passa",
};

function NovoPedido({ aoEnviar }: { aoEnviar: () => void }) {
  const c = useCores();
  const [assunto, setAssunto] = useState<AssuntoDeAjuda>("pedidos");
  const [mensagem, setMensagem] = useState("");
  const [aEnviar, setAEnviar] = useState(false);
  // d9 (12-11-2026): o que falta fica a vermelho, o ecrã desce até ao primeiro e o aviso diz o quê.
  const formulario = useFormulario(ROTULOS_DA_AJUDA);
  const erros = formulario.erros;
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState(false);

  async function enviar() {
    setAEnviar(true);
    formulario.limparErros();
    setErro(null);
    setFeito(false);
    try {
      await pedir("/api/profissionais/ajuda", { metodo: "POST", corpo: { assunto, mensagem: mensagem.trim() } });
      setMensagem("");
      setFeito(true);
      aoEnviar();
    } catch (e) {
      const porCampo = errosPorCampo(e);
      formulario.mostrarErros(porCampo);
      if (Object.keys(porCampo).length === 0) setErro(e instanceof ErroDaApi ? e.message : "Não foi possível enviar");
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <FormularioComErros formulario={formulario}>
    <Caixa>
      <TituloDaCaixa>Escrever à CLYON</TituloDaCaixa>
      <Text style={{ color: c.tinta, fontWeight: "600" }}>Assunto</Text>
      <GrupoComErro campo="assunto">
        {ASSUNTOS_DE_AJUDA.map((a) => {
          const activo = a.id === assunto;
          return (
            <Pressable
              key={a.id}
              onPress={() => setAssunto(a.id)}
              accessibilityRole="radio"
              accessibilityState={{ checked: activo }}
              style={({ pressed }) => [estilos.opcao, { borderColor: activo ? c.marca : c.linha, opacity: pressed ? 0.7 : 1 }]}
            >
              <Ionicons name={activo ? "radio-button-on" : "radio-button-off"} size={18} color={activo ? c.marca : c.suave} />
              <Text style={{ color: c.tinta }}>{a.label}</Text>
            </Pressable>
          );
        })}
      </GrupoComErro>
      <CampoDeTexto
        rotulo="O que se passa"
        value={mensagem}
        onChangeText={setMensagem}
        multiline
        maxLength={4000}
        placeholder="Descreva com algum detalhe. Se for sobre um pedido, diga o número."
        dica={`Pelo menos ${MINIMO_DA_MENSAGEM} caracteres.`}
        campo="mensagem"
      />
      {erro ? <Mensagem texto={erro} /> : null}
      {formulario.aviso ? <Mensagem texto={formulario.aviso} /> : null}
      {feito ? <Mensagem tom="bom" texto={PEDIDO_DE_AJUDA_ENVIADO} /> : null}
      <Botao titulo="Enviar" ocupado={aEnviar} desactivado={mensagem.trim().length < MINIMO_DA_MENSAGEM} aoCarregar={() => void enviar()} />
    </Caixa>
    </FormularioComErros>
  );
}

const estilos = StyleSheet.create({
  pagina: { padding: ESPACO.l, gap: ESPACO.l },
  pergunta: { flexDirection: "row", alignItems: "center", gap: ESPACO.s, padding: ESPACO.m },
  resposta: { paddingHorizontal: ESPACO.m, paddingBottom: ESPACO.m, lineHeight: 22, fontSize: LETRA.normal },
  linha: { flexDirection: "row", alignItems: "center", gap: ESPACO.s },
  resposta2: { borderRadius: RAIO.m, padding: ESPACO.m, gap: 4 },
  opcao: { flexDirection: "row", alignItems: "center", gap: ESPACO.s, borderWidth: 1, borderRadius: RAIO.m, padding: ESPACO.m },
});
