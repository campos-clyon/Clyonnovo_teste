import { Pressable, StyleSheet, View } from "react-native";
import { Text, TextInput } from "./Texto";
import { ESPACO, LETRA, RAIO, useCores } from "../tema";
import {
  AJUDA_DOS_DIAS,
  DESTAQUE_DOS_DIAS,
  MAXIMO_DE_DIAS,
  ROTULO_HORA,
  ROTULO_MANHA,
  ROTULO_TARDE,
  TITULO_DOS_DIAS,
  alternarODia,
  diasParaEscolher,
  mudarODia,
  oQueOClienteLe,
  type EscolhaDosDias,
  type QuandoNoDia,
} from "../../../src/lib/dias-da-proposta";

/**
 * A PROPOSTA TRAZ O DIA — d241 (06-12-2026). «Dias em que pode ir
 * (opcional)»: até 2 dias, cada um de manhã, à tarde ou a uma hora. Os
 * textos, a escolha e o que vai no POST são os do site (`dias-da-proposta.ts`),
 * os mesmos do painel. Sem mexer, nada vai no POST — e o site aceita a
 * proposta sem dias, como a app antiga a manda.
 */
const QUANDOS: Array<[QuandoNoDia, string]> = [
  ["manha", ROTULO_MANHA],
  ["tarde", ROTULO_TARDE],
  ["hora", ROTULO_HORA],
];

export function DiasDaProposta({ escolha, aoMudar }: { escolha: EscolhaDosDias; aoMudar: (e: EscolhaDosDias) => void }) {
  const c = useCores();
  const opcoes = diasParaEscolher(new Date());
  const resumo = oQueOClienteLe(escolha);
  return (
    <View style={[estilos.caixa, { borderColor: c.bom, backgroundColor: c.bomSuave }]}>
      <Text style={{ color: c.tinta, fontWeight: "700" }}>{TITULO_DOS_DIAS}</Text>
      <Text style={{ color: c.bom, fontWeight: "700", fontSize: LETRA.pequena + 1 }}>{DESTAQUE_DOS_DIAS}</Text>
      <Text style={{ color: c.suave, fontSize: LETRA.pequena }}>{AJUDA_DOS_DIAS}</Text>
      <View style={estilos.grelha}>
        {opcoes.map((o) => {
          const sim = escolha.dias.some((d) => d.dia === o.dia);
          const cheio = !sim && escolha.dias.length >= MAXIMO_DE_DIAS;
          return (
            <Pressable
              key={o.dia}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: sim, disabled: cheio }}
              accessibilityLabel={o.rotulo}
              disabled={cheio}
              onPress={() => aoMudar(alternarODia(escolha, o.dia))}
              style={({ pressed }) => [
                estilos.dia,
                {
                  borderColor: sim ? c.bom : c.linha,
                  backgroundColor: sim ? c.bom : c.superficie,
                  opacity: cheio ? 0.4 : pressed ? 0.7 : 1,
                },
              ]}
            >
              <Text style={{ color: sim ? c.sobreMarca : c.tinta, fontWeight: "600", fontSize: LETRA.pequena + 1 }} numberOfLines={1}>
                {o.rotulo}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {escolha.dias.map((d) => (
        <View key={d.dia} style={{ gap: ESPACO.xs }}>
          <Text style={{ color: c.tinta, fontWeight: "600" }}>{opcoes.find((o) => o.dia === d.dia)?.rotulo ?? d.dia}</Text>
          <View style={{ flexDirection: "row", gap: ESPACO.s }}>
            {QUANDOS.map(([q, rotulo]) => {
              const escolhido = d.quando === q;
              return (
                <Pressable
                  key={q}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: escolhido }}
                  onPress={() => aoMudar(mudarODia(escolha, d.dia, { quando: q }))}
                  style={({ pressed }) => [
                    estilos.opcao,
                    { borderColor: escolhido ? c.marca : c.linha, backgroundColor: escolhido ? c.marcaSuave : "transparent", opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <Text style={{ color: escolhido ? c.marca : c.tinta, fontWeight: "700" }}>{rotulo}</Text>
                </Pressable>
              );
            })}
          </View>
          {d.quando === "hora" ? (
            <TextInput
              value={d.hora}
              onChangeText={(v) => aoMudar(mudarODia(escolha, d.dia, { hora: v }))}
              keyboardType="numbers-and-punctuation"
              placeholder="15:00"
              placeholderTextColor={c.suave}
              accessibilityLabel={`Hora em ${d.dia}`}
              style={[estilos.campo, { borderColor: c.linha, color: c.tinta, backgroundColor: c.fundo }]}
            />
          ) : null}
        </View>
      ))}
      {resumo ? <Text style={{ color: c.tinta, fontSize: LETRA.pequena + 1 }}>{resumo}</Text> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  caixa: { borderWidth: 1, borderRadius: RAIO.m, padding: ESPACO.m, gap: ESPACO.s },
  grelha: { flexDirection: "row", flexWrap: "wrap", gap: ESPACO.xs },
  dia: { width: "23%", borderWidth: 1, borderRadius: RAIO.s, paddingVertical: 8, alignItems: "center" },
  opcao: { flex: 1, borderWidth: 1, borderRadius: RAIO.m, paddingVertical: 10, alignItems: "center" },
  campo: { borderWidth: 1, borderRadius: RAIO.m, paddingHorizontal: ESPACO.s, minHeight: 44, fontSize: LETRA.normal, width: 110 },
});
