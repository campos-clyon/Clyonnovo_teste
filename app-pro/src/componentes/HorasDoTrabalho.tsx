import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text, TextInput } from "./Texto";
import { Botao, Caixa, Mensagem, TituloDaCaixa } from "./ui";
import { useTrabalhos } from "../estado/Trabalhos";
import { ErroDaApi, pedir } from "../lib/api";
import {
  GRAVAR_AS_HORAS,
  HORA_DE_FIM,
  HORA_DE_INICIO,
  REGRA_DAS_HORAS,
  TITULO_DAS_HORAS,
  agoraNoCampo,
  lerHora,
  porHoraCurto,
  type ResumoDasHoras,
} from "../../../src/lib/horas-do-trabalho";
import type { Trabalho } from "../lib/trabalhos";
import { ESPACO, LETRA, RAIO, useCores } from "../tema";
import { FolhaDaMudanca } from "./FolhaDaMudanca";
import { CampoDeHora } from "./CampoDeHora";
import {
  ACRESCENTAR_DIA,
  REMOVER_DIA,
  corpoDosDias,
  diaAcrescentado,
  diaAnterior,
  diaCurto,
  diaSeguinte,
  diasIniciais,
  type DiaNoEcra,
} from "../../../src/lib/dias-das-horas";
import { diaEmLisboa } from "../../../src/lib/hora-de-lisboa";

/**
 * AS HORAS DO TRABALHO — 31-10-2026, o mesmo bloco do painel.
 *
 * Num trabalho por hora, depois do «Cheguei» confirmado: a hora de início e a
 * de fim (hora de Lisboa, «HH:MM»), dois campos que se escrevem — não é um
 * cronómetro. Um campo vazio, ao tocar, põe a hora de agora, e continua a
 * poder mudar-se. Com os materiais à parte, as quantidades usadas. «OK» grava
 * no site, que conta as horas (ao quarto de hora, para cima, mínimo MINIMO_DE_HORAS) e o
 * total; corrigir é carregar em OK outra vez, enquanto o cliente não as
 * confirmar.
 */
export function HorasDoTrabalho({ t }: { t: Trabalho }) {
  // A folha da mudança (11-11-2026): numa mudança com a lista de parceiros, em vez das horas simples.
  if (t.baseDoPreco === "hora" && t.porHora?.folha && (t.porHora.podeMarcar || t.porHora.marcadas)) return <FolhaDaMudanca t={t} />;
  return <HorasSimples t={t} />;
}

function HorasSimples({ t }: { t: Trabalho }) {
  const c = useCores();
  const { recarregar } = useTrabalhos();
  const h = t.porHora;
  /*
   * d204 (03-12-2026): VÁRIOS DIAS, como no painel. O 1.º dia nos dois campos de
   * sempre; os do «+ Acrescentar dia» em `outros`. O site soma-os e conta as
   * horas uma vez (dias-das-horas.ts).
   */
  const hoje = diaEmLisboa(new Date());
  const iniciais = diasIniciais(h?.campos ?? { dia: null, inicio: "", fim: "" }, hoje);
  const [dia1, setDia1] = useState(iniciais[0].dia);
  const [inicio, setInicio] = useState(iniciais[0].inicio);
  const [fim, setFim] = useState(iniciais[0].fim);
  const [outros, setOutros] = useState<DiaNoEcra[]>(iniciais.slice(1));
  const [quantidades, setQuantidades] = useState<Record<string, string>>(() => {
    const q: Record<string, string> = {};
    for (const [id, n] of Object.entries(h?.campos.materiais ?? {})) q[id] = String(n);
    return q;
  });
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);

  if (t.baseDoPreco !== "hora" || !h || (!h.podeMarcar && !h.marcadas)) return null;
  const aParte = t.materiais && !t.materiais.incluidos ? t.materiais.itens : [];
  const resumo: ResumoDasHoras | null = h.resumo;
  const todos: DiaNoEcra[] = [{ dia: dia1, inicio, fim }, ...outros];
  const mudarOutro = (i: number, m: Partial<DiaNoEcra>) => setOutros(outros.map((d, j) => (j === i ? { ...d, ...m } : d)));
  const valido = todos.every((d) => lerHora(d.inicio) != null && lerHora(d.fim) != null);

  async function gravar() {
    setAEnviar(true);
    setErro(null);
    try {
      const materiais: Record<string, number> = {};
      for (const [id, v] of Object.entries(quantidades)) {
        const n = Math.floor(Number(v.replace(",", ".")));
        if (Number.isFinite(n) && n > 0) materiais[id] = n;
      }
      const r = await pedir<{ ok: boolean; mensagem?: string | null }>("/api/profissionais/trabalho/horas", {
        metodo: "POST",
        corpo: {
          negociacaoId: t.negociacaoId,
          ...corpoDosDias(todos.map((d) => ({ dia: d.dia, inicio: d.inicio.trim(), fim: d.fim.trim() }))),
          ...(Object.keys(materiais).length > 0 ? { materiais } : {}),
        },
      });
      setMensagem(r.mensagem ?? null);
      await recarregar();
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : "Não foi possível gravar as horas. Tente outra vez.");
    } finally {
      setAEnviar(false);
    }
  }

  const campo = (rotulo: string, valor: string, mudar: (v: string) => void) => (
    <View style={{ flex: 1, gap: 4 }}>
      <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1 }}>{rotulo}</Text>
      <CampoDeHora
        value={valor}
        onChangeText={mudar}
        // Vazio, ao tocar, põe a hora de agora (em Lisboa) — e continua editável.
        onFocus={() => {
          if (!valor.trim()) mudar(agoraNoCampo());
        }}
        editable={h.podeMarcar}
        placeholder="12:15"
        placeholderTextColor={c.suave}
        accessibilityLabel={rotulo}
        style={[estilos.campo, { borderColor: c.linha, color: c.tinta, backgroundColor: c.fundo }]}
      />
    </View>
  );

  // O dia de cada linha: «‹ qua, 03/12 ›» — sem teclado; nunca depois de hoje.
  const escolhaDoDia = (dia: string, mudar: (v: string) => void) => (
    <View style={estilos.linha}>
      <Botao titulo="‹" tipo="secundario" desactivado={!h.podeMarcar} aoCarregar={() => mudar(diaAnterior(dia))} />
      <Text style={{ flex: 1, textAlign: "center", color: c.tinta, fontWeight: "700" }}>{diaCurto(dia)}</Text>
      <Botao titulo="›" tipo="secundario" desactivado={!h.podeMarcar || diaSeguinte(dia) > hoje} aoCarregar={() => mudar(diaSeguinte(dia))} />
    </View>
  );

  return (
    <Caixa>
      <TituloDaCaixa>{TITULO_DAS_HORAS}</TituloDaCaixa>
      {h.valorPorHora != null ? (
        <Text style={{ color: c.suave }}>
          {porHoraCurto(h.valorPorHora)} sem IVA{h.recebePorHora != null ? ` · recebe ${porHoraCurto(h.recebePorHora)}` : ""}
        </Text>
      ) : null}
      {outros.length > 0 ? escolhaDoDia(dia1, setDia1) : null}
      <View style={{ flexDirection: "row", gap: ESPACO.s }}>
        {campo(HORA_DE_INICIO, inicio, setInicio)}
        {campo(HORA_DE_FIM, fim, setFim)}
      </View>
      {outros.map((d, i) => (
        <View key={i} style={{ gap: ESPACO.s }}>
          {escolhaDoDia(d.dia, (v) => mudarOutro(i, { dia: v }))}
          <View style={{ flexDirection: "row", gap: ESPACO.s }}>
            {campo(HORA_DE_INICIO, d.inicio, (v) => mudarOutro(i, { inicio: v }))}
            {campo(HORA_DE_FIM, d.fim, (v) => mudarOutro(i, { fim: v }))}
          </View>
          {h.podeMarcar ? <Botao titulo={REMOVER_DIA} tipo="secundario" aoCarregar={() => setOutros(outros.filter((_, j) => j !== i))} /> : null}
        </View>
      ))}
      {h.podeMarcar ? <Botao titulo={ACRESCENTAR_DIA} tipo="secundario" aoCarregar={() => setOutros([...outros, diaAcrescentado(todos, hoje)])} /> : null}
      {aParte.length > 0 && h.podeMarcar ? (
        <View style={{ gap: ESPACO.s }}>
          <Text style={{ color: c.tinta, fontWeight: "600" }}>Materiais à parte usados</Text>
          {aParte.map((m) => (
            <View key={m.id} style={estilos.linha}>
              <Text style={{ flex: 1, color: c.tinta }} numberOfLines={1}>
                {m.nome} ({m.preco.toFixed(2).replace(".", ",")} €/{m.unidade})
              </Text>
              <TextInput
                value={quantidades[m.id] ?? ""}
                onChangeText={(v) => setQuantidades({ ...quantidades, [m.id]: v })}
                keyboardType="number-pad"
                placeholder="0"
                placeholderTextColor={c.suave}
                accessibilityLabel={`Quantidade de ${m.nome}`}
                style={[estilos.campo, { width: 72, borderColor: c.linha, color: c.tinta, backgroundColor: c.fundo }]}
              />
            </View>
          ))}
        </View>
      ) : null}
      <Text style={{ color: c.suave, fontSize: LETRA.pequena }}>{REGRA_DAS_HORAS}</Text>
      {h.podeMarcar ? (
        <Botao titulo={GRAVAR_AS_HORAS} ocupado={aEnviar} desactivado={!valido} aoCarregar={() => void gravar()} />
      ) : null}
      {mensagem ? <Mensagem tom="bom" texto={mensagem} /> : resumo ? <Text style={{ color: c.tinta, lineHeight: 22 }}>{resumo.textoParaQuemFez}</Text> : null}
      {h.estadoTexto ? <Mensagem tom={h.contestadas ? "aviso" : h.confirmadas ? "bom" : "aviso"} texto={h.estadoTexto} /> : null}
      {erro ? <Mensagem texto={erro} /> : null}
    </Caixa>
  );
}

const estilos = StyleSheet.create({
  campo: { borderWidth: 1, borderRadius: RAIO.m, paddingHorizontal: ESPACO.m, minHeight: 50, fontSize: LETRA.media, fontWeight: "700" },
  linha: { flexDirection: "row", alignItems: "center", gap: ESPACO.s },
});
