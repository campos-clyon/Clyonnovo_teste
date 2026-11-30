import * as Clipboard from "expo-clipboard";
import { useCallback, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "./Texto";
import { Aviso, Cartao, Ligacao, Subtitulo } from "./ui";
import { abrirNoNavegador } from "../lib/abrir";
import { mensagemDe, pedir } from "../lib/api";
import type { Pedir } from "../lib/erros";
import {
  avisoDosDadosMudados,
  dadosParaPagar,
  rotaDePagarAoParceiro,
  ROTA_DE_PAGAR_AO_PARCEIRO,
  SO_PARA_ESTES_DADOS,
  vistoDaR5,
  type VistoDoPagarAoParceiro,
} from "../lib/pagar-ao-parceiro";
import { CORES } from "../tema";

/**
 * PAGAR AO PARCEIRO — d10, o modelo de 15-11-2026. O mesmo bloco do pedido no
 * site (`src/components/PagarAoParceiro.tsx`): o total (as duas faturas, ou a única — d163), o tipo
 * de fatura do parceiro, o IBAN e o MB WAY dele, a escolha de como paga e as
 * faturas já juntas.
 *
 * D18 (13-11-2026): a R5 já traz o bloco (`pagamento.aoParceiro`, o mesmo da
 * rota): desenha-se logo com ele, sem segundo pedido. Sem ele (um site antigo),
 * pergunta-se a `/api/pagamentos/ao-parceiro`, que decide. Fora do modelo novo
 * (antes de 15-11, um trabalho já pago à CLYON, um Trabalho CLYON) a resposta é
 * `pagaAoParceiro: false` e este bloco não desenha nada. O IBAN e o MB WAY só
 * vêm ao cliente que contratou, depois de contratar.
 *
 * D28 (15-11-2026): se os dados de pagamento do parceiro mudaram depois de
 * contratar, o servidor manda a frase (`dadosMudaram`) e ela aparece antes do
 * IBAN e do MB WAY. A app não tem lógica própria: sem o campo, nada.
 */
export function PagarAoParceiro({
  pedidoId,
  negociacaoId,
  pedirComo = pedir,
  daR5,
}: {
  pedidoId: number;
  negociacaoId: number;
  pedirComo?: Pedir;
  /** O `pagamento.aoParceiro` da R5; `undefined` = o site não o mandou (pergunta-se à rota). */
  daR5?: VistoDoPagarAoParceiro | null;
}) {
  const [visto, setVisto] = useState<VistoDoPagarAoParceiro | null>(() => vistoDaR5(daR5));
  // A R5 relê-se de 15 em 15 s: o bloco segue-a (o IBAN, a fatura junta…).
  useEffect(() => {
    if (daR5 !== undefined) setVisto(vistoDaR5(daR5));
  }, [daR5]);
  const [erro, setErro] = useState<string | null>(null);
  const [aGravar, setAGravar] = useState(false);
  const [copiado, setCopiado] = useState<string | null>(null);

  const ler = useCallback(async () => {
    try {
      setVisto(await pedirComo<VistoDoPagarAoParceiro>(rotaDePagarAoParceiro(pedidoId, negociacaoId)));
    } catch {
      // Sem resposta, não se mostra nada: o resto do pedido continua.
    }
  }, [pedidoId, negociacaoId, pedirComo]);

  useEffect(() => {
    if (daR5 === undefined) void ler();
  }, [ler, daR5]);

  async function escolher(id: string) {
    setAGravar(true);
    setErro(null);
    try {
      setVisto(
        await pedirComo<VistoDoPagarAoParceiro>(ROTA_DE_PAGAR_AO_PARCEIRO, {
          metodo: "POST",
          corpo: { pedidoId, negociacaoId, comoPagar: id },
        }),
      );
    } catch (e) {
      setErro(mensagemDe(e, "Não foi possível guardar. Tente novamente."));
    } finally {
      setAGravar(false);
    }
  }

  const [aConfirmar, setAConfirmar] = useState(false);

  /** «Já paguei a {parceiro}» (d3): o cliente confirma o total e a forma; fica registado e o parceiro é avisado. */
  async function jaPaguei() {
    if (!visto?.comoPagar) return;
    setAGravar(true);
    setErro(null);
    try {
      const novo = await pedirComo<VistoDoPagarAoParceiro>(ROTA_DE_PAGAR_AO_PARCEIRO, {
        metodo: "POST",
        corpo: { pedidoId, negociacaoId, jaPaguei: true, forma: visto.comoPagar },
      });
      setAConfirmar(false);
      if (novo?.pagaAoParceiro) setVisto(novo);
      else await ler();
    } catch (e) {
      setErro(mensagemDe(e, "Não foi possível registar. Tente novamente."));
    } finally {
      setAGravar(false);
    }
  }

  async function copiar(rotulo: string, valor: string) {
    try {
      await Clipboard.setStringAsync(valor.replace(/\s/g, ""));
      setCopiado(rotulo);
    } catch {
      /* sem área de transferência: o valor está à vista */
    }
  }

  if (!visto?.pagaAoParceiro) return null;
  // d5: com os dados por confirmar não há IBAN nem MB WAY à vista — fica a frase do servidor (`semDados`).
  const p = dadosParaPagar(visto);
  const mudaram = avisoDosDadosMudados(visto);
  return (
    <Cartao>
      <Subtitulo>{visto.parceiro ? `Pagar a ${visto.parceiro}` : "Pagar ao parceiro"}</Subtitulo>
      {visto.frase ? <Text style={{ color: CORES.tinta, fontSize: 14.5, lineHeight: 21 }}>{visto.frase}</Text> : null}
      {visto.totalEmTexto ? <Text style={{ color: CORES.tinta, fontSize: 14.5, lineHeight: 21, fontWeight: "600" }}>{visto.totalEmTexto}</Text> : null}
      {visto.perfilFiscal ? (
        <Text style={{ color: CORES.suave, fontSize: 13.5 }}>
          {visto.perfilFiscal.guia ? `${visto.perfilFiscal.fatura} · ${visto.perfilFiscal.guia}` : visto.perfilFiscal.fatura}
        </Text>
      ) : null}
      {mudaram ? <Aviso tom="aviso" texto={mudaram} /> : null}
      {p ? (
        <View style={{ gap: 8 }}>
          {p.iban ? <Dado rotulo="IBAN" valor={p.iban} nota={p.titular} aoCopiar={() => void copiar("IBAN", p.iban ?? "")} copiado={copiado === "IBAN"} /> : null}
          {p.mbway ? <Dado rotulo="MB WAY" valor={p.mbway} aoCopiar={() => void copiar("MB WAY", p.mbway ?? "")} copiado={copiado === "MB WAY"} /> : null}
        </View>
      ) : null}
      {visto.semDados ? <Text style={{ color: CORES.tinta, fontSize: 14, lineHeight: 20 }}>{visto.semDados}</Text> : null}
      {visto.registo?.texto && !visto.semDados ? (
        <Aviso tom={visto.registo.estado === "em_duvida" ? "aviso" : visto.registo.pago ? "bom" : "neutro"} texto={visto.registo.texto} />
      ) : null}
      <Text style={{ color: CORES.suave, fontSize: 12.5, lineHeight: 18 }}>{SO_PARA_ESTES_DADOS}</Text>
      {visto.opcoes && visto.opcoes.length > 0 ? (
        <View style={{ gap: 6 }}>
          <Text style={{ color: CORES.tinta, fontSize: 14.5, fontWeight: "700" }}>Como vai pagar</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {visto.opcoes.map((o) => {
              const escolhida = visto.comoPagar === o.id;
              return (
                <Pressable
                  key={o.id}
                  disabled={aGravar}
                  onPress={() => void escolher(o.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: escolhida, disabled: aGravar }}
                  style={{
                    borderWidth: 1,
                    borderRadius: 12,
                    paddingHorizontal: 12,
                    paddingVertical: 9,
                    borderColor: escolhida ? CORES.tinta : CORES.linhaForte,
                    backgroundColor: escolhida ? CORES.tinta : CORES.fundo,
                    opacity: aGravar ? 0.6 : 1,
                  }}
                >
                  <Text style={{ color: escolhida ? CORES.fundo : CORES.tinta, fontSize: 14, fontWeight: "600" }}>{o.curta}</Text>
                </Pressable>
              );
            })}
          </View>
          {visto.opcoes.find((o) => o.id === visto.comoPagar)?.cliente ? (
            <Text style={{ color: CORES.suave, fontSize: 13, lineHeight: 19 }}>{visto.opcoes.find((o) => o.id === visto.comoPagar)?.cliente}</Text>
          ) : null}
        </View>
      ) : null}
      {visto.registo?.podeDizerQuePagou && visto.registo.estado !== "cliente_disse" ? (
        <View style={{ gap: 8 }}>
          {!aConfirmar ? (
            <Pressable
              disabled={aGravar || !visto.comoPagar}
              onPress={() => setAConfirmar(true)}
              accessibilityRole="button"
              accessibilityState={{ disabled: aGravar || !visto.comoPagar }}
              style={{ backgroundColor: CORES.tinta, borderRadius: 12, paddingVertical: 12, alignItems: "center", opacity: aGravar || !visto.comoPagar ? 0.5 : 1 }}
            >
              <Text style={{ color: CORES.fundo, fontSize: 15, fontWeight: "700" }}>{visto.registo.botao}</Text>
            </Pressable>
          ) : (
            <View style={{ gap: 8, borderWidth: 1, borderColor: CORES.linhaForte, borderRadius: 12, padding: 12 }}>
              <Text style={{ color: CORES.tinta, fontSize: 14.5, lineHeight: 21, fontWeight: "600" }}>
                {visto.registo.confirmacoes?.[visto.comoPagar ?? ""] ?? "Confirma que já pagou?"}
              </Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Pressable
                  disabled={aGravar}
                  onPress={() => void jaPaguei()}
                  accessibilityRole="button"
                  style={{ backgroundColor: CORES.tinta, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10, opacity: aGravar ? 0.6 : 1 }}
                >
                  <Text style={{ color: CORES.fundo, fontSize: 14, fontWeight: "700" }}>Sim, paguei</Text>
                </Pressable>
                <Pressable
                  disabled={aGravar}
                  onPress={() => setAConfirmar(false)}
                  accessibilityRole="button"
                  style={{ borderWidth: 1, borderColor: CORES.linhaForte, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10 }}
                >
                  <Text style={{ color: CORES.tinta, fontSize: 14, fontWeight: "600" }}>Ainda não</Text>
                </Pressable>
              </View>
            </View>
          )}
          {!visto.comoPagar ? <Text style={{ color: CORES.suave, fontSize: 12.5 }}>Escolha acima como vai pagar para poder registar o pagamento.</Text> : null}
        </View>
      ) : null}
      {erro ? <Aviso tom="mau" texto={erro} /> : null}
      {visto.faturas ? (
        <View style={{ gap: 6, borderTopWidth: 1, borderTopColor: CORES.linha, paddingTop: 10 }}>
          <Text style={{ color: CORES.suave, fontSize: 13.5, lineHeight: 19 }}>{visto.faturas.frase}</Text>
          {visto.faturas.doTrabalho ? (
            <Ligacao
              titulo={visto.faturaUnica ? "Fatura do parceiro" : "Fatura do trabalho"}
              aoCarregar={() => abrirNoNavegador(visto.faturas?.doTrabalho?.url ?? "")}
            />
          ) : (
            <Text style={{ color: CORES.suave, fontSize: 13.5 }}>
              {visto.faturaUnica ? "Fatura do parceiro: ainda não foi junta" : "Fatura do trabalho: ainda não foi junta"}
            </Text>
          )}
          {/* d163: na fatura única o cliente recebe só a do parceiro, pelo total. */}
          {visto.faturaUnica ? null : visto.faturas.daTaxa ? (
            <Ligacao titulo="Fatura da taxa da plataforma" aoCarregar={() => abrirNoNavegador(visto.faturas?.daTaxa?.url ?? "")} />
          ) : (
            <Text style={{ color: CORES.suave, fontSize: 13.5 }}>Fatura da taxa da plataforma: ainda não foi junta</Text>
          )}
        </View>
      ) : null}
    </Cartao>
  );
}

function Dado({
  rotulo,
  valor,
  nota,
  aoCopiar,
  copiado,
}: {
  rotulo: string;
  valor: string;
  nota?: string | null;
  aoCopiar: () => void;
  copiado: boolean;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: CORES.superficie, borderRadius: 12, padding: 12 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: CORES.suave, fontSize: 12.5 }}>{rotulo}</Text>
        <Text selectable style={{ color: CORES.tinta, fontSize: 15, fontWeight: "700", fontVariant: ["tabular-nums"] }}>
          {valor}
        </Text>
        {nota ? <Text style={{ color: CORES.suave, fontSize: 12.5 }}>{nota}</Text> : null}
      </View>
      <Pressable onPress={aoCopiar} accessibilityRole="button" accessibilityLabel={`Copiar o ${rotulo}`} hitSlop={8}>
        <Text style={{ color: CORES.marca, fontWeight: "700", fontSize: 13.5 }}>{copiado ? "Copiado" : "Copiar"}</Text>
      </Pressable>
    </View>
  );
}
