import { View } from "react-native";
import { Text } from "./Texto";
import {
  FICA_PARA_SI,
  linhaQueFechaAConta,
  O_CLIENTE_PAGA_LHE,
  textosDoValorFinal,
  type ValorFinalParaOParceiro,
} from "../../../src/lib/valor-final-para-o-parceiro";
import { ESPACO, LETRA, useCores } from "../tema";

/**
 * O VALOR FINAL DO TRABALHO — d182 (CEO e dono, 01-12-2026), o mesmo bloco do
 * painel (`ValorFinalDoTrabalho.tsx`). No modelo de 15-11 o cliente paga ao
 * parceiro, e o parceiro tem de conferir que recebeu o valor certo:
 *
 *   · «O cliente paga-lhe» — o número MAIOR, com «(Y € + IVA)» ao lado;
 *   · «Fica para si» — a verde, um pouco menor;
 *   · numa linha discreta, o que passa à CLYON (e o IVA da fatura dele), para
 *     a conta fechar.
 *
 * Os números vêm prontos (`valorFinalDe` em lib/trabalhos.ts → a conta do
 * site); aqui só se desenham. `unidade` = «/carga» ou «/hora» quando a há;
 * `estimativa`, num valor por hora, o total estimado das duas linhas.
 */
export function ValorFinal({
  v,
  unidade = "",
  estimativa = null,
  compacto = false,
}: {
  v: ValorFinalParaOParceiro;
  unidade?: string;
  estimativa?: { clientePaga: string | null; ficaParaSi: string | null } | null;
  /** Dentro de uma caixa de proposta: números um pouco mais pequenos. */
  compacto?: boolean;
}) {
  const c = useCores();
  const t = textosDoValorFinal(v, unidade);
  const grande = compacto ? LETRA.grande : LETRA.grande + 4;
  const medio = compacto ? LETRA.media + 2 : LETRA.titulo + 1;
  return (
    <View
      style={{ gap: ESPACO.xs }}
      accessible
      accessibilityLabel={`${O_CLIENTE_PAGA_LHE} ${t.clientePaga}. ${FICA_PARA_SI} ${t.ficaParaSi}. ${linhaQueFechaAConta(v, unidade)}.`}
    >
      <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1, fontWeight: "600" }}>{O_CLIENTE_PAGA_LHE}</Text>
      <View style={{ flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", columnGap: ESPACO.s }}>
        <Text style={{ color: c.tinta, fontSize: grande, fontWeight: "800", fontVariant: ["tabular-nums"] }}>{t.clientePaga}</Text>
        <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1 }}>{t.semIvaAoLado}</Text>
      </View>
      {estimativa?.clientePaga ? (
        <Text style={{ color: c.tinta, fontWeight: "600" }}>Total estimado {estimativa.clientePaga}</Text>
      ) : null}
      <View style={{ flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", columnGap: ESPACO.s, marginTop: 2 }}>
        <Text style={{ color: c.bom, fontSize: LETRA.normal, fontWeight: "700" }}>{FICA_PARA_SI}</Text>
        <Text style={{ color: c.bom, fontSize: medio, fontWeight: "800", fontVariant: ["tabular-nums"] }}>{t.ficaParaSi}</Text>
        {estimativa?.ficaParaSi ? <Text style={{ color: c.bom, fontWeight: "600" }}>{estimativa.ficaParaSi}</Text> : null}
      </View>
      <Text style={{ color: c.suave, fontSize: LETRA.pequena, lineHeight: 17 }}>{linhaQueFechaAConta(v, unidade)}.</Text>
    </View>
  );
}
