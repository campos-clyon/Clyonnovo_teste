import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { RolagemComTeclado } from "../../componentes/Teclado";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "../../componentes/Texto";
import { Botao, Caixa, ContornosDoFormulario, CaixaComErro, CampoDeTexto, FormularioComErros, Mensagem, TituloDaCaixa, useFormulario } from "../../componentes/ui";
import { useConta } from "../../estado/Conta";
import { ErroDaApi, errosPorCampo, pedir } from "../../lib/api";
import { faltasEm, SERVICOS_DA_INSCRICAO, type Perfil } from "../../lib/conta";
import { avisoDoRaio, escolhasDoRaio, limitesDoRaio, prenderORaio, raioDentro, recomendadoDoRaio } from "../../lib/raio";
import { horaCurta } from "../../lib/trabalhos";
import {
  custosFixosPorTrabalhoDe,
  RUBRICAS_DOS_CUSTOS_FIXOS,
  totalDosCustosFixosAnuais,
} from "../../../../src/lib/custos-fixos-do-profissional";
import { ESPACO, LETRA, RAIO, useCores } from "../../tema";

/**
 * SERVIÇOS E RAIO — o ecrã «servicos» do painel: o que faz, até onde vai (só
 * um raio à volta da base, decisão do dono a 18-10-2026) e, se quiser, os
 * custos dele, que entram na sugestão de valor de cada pedido. Vazio, entra a
 * referência da CLYON.
 *
 * O raio vai de 60 a 500 km, recomendado 100 (d150, 29-11-2026): os limites
 * vêm do perfil, ou da constante única em lib/raio.ts com um site de antes.
 */

const fmt = (v: number | null | undefined) => (v == null ? "" : String(v).replace(".", ","));
const ler = (t: string): number | null => {
  const limpo = t.trim().replace(",", ".");
  if (limpo === "") return null;
  const n = Number(limpo);
  return Number.isFinite(n) ? n : NaN;
};

export default function EcraDosServicos() {
  const c = useCores();
  const margens = useSafeAreaInsets();
  const { perfil, perfilDoSite, depoisDeGravar } = useConta();
  // Na primeira vez, sem nada guardado: os contornos dos campos, para o ecrã não saltar (d153).
  if (!perfil) {
    return (
      <View style={[estilos.pagina, { flex: 1, backgroundColor: c.fundo }]}>
        <ContornosDoFormulario campos={4} />
      </View>
    );
  }
  return (
    <RolagemComTeclado
      style={{ backgroundColor: c.fundo }}
      contentContainerStyle={[estilos.pagina, { paddingBottom: margens.bottom + ESPACO.xxl }]}
      keyboardShouldPersistTaps="handled"
    >
      {/* O guardado no telemóvel mostra-se logo; quando o do site chega, o formulário recomeça uma vez com ele (d153). */}
      <Formulario key={perfilDoSite ? "site" : "telemovel"} perfil={perfil} aoGravar={depoisDeGravar} />
    </RolagemComTeclado>
  );
}

/** Os nomes curtos do aviso «Falta: …», pela ordem do ecrã (d9, 12-11-2026). */
const ROTULOS_DOS_SERVICOS: Record<string, string> = {
  categorias: "o que faz",
  raioKm: "raio de ação",
  custoKm: "custo por km",
  custoHoraPessoa: "custo por hora e pessoa",
  pessoasNaEquipa: "pessoas na equipa",
  horasPorTrabalho: "tempo médio por trabalho",
  trabalhosPorMes: "trabalhos por mês",
  custosFixosAnuais: "custos fixos",
  margemPercent: "margem de lucro",
  riscoPercent: "seguro de risco",
};

function Formulario({ perfil, aoGravar }: { perfil: Perfil; aoGravar: () => Promise<void> }) {
  const c = useCores();
  const [categorias, setCategorias] = useState<string[]>(perfil.categorias);
  // A lista única (29-10-2026): a mesma do registo, do painel e do backoffice.
  const escolhas = SERVICOS_DA_INSCRICAO;
  const [raio, setRaio] = useState(String(perfil.raioKm));
  const [custos, setCustos] = useState({
    custoKm: fmt(perfil.custoKm),
    custoHoraPessoa: fmt(perfil.custoHoraPessoa),
    pessoasNaEquipa: fmt(perfil.pessoasNaEquipa),
    horasPorTrabalho: fmt(perfil.horasPorTrabalho),
    trabalhosPorMes: fmt(perfil.trabalhosPorMes),
    margemPercent: fmt(perfil.margemPercent),
    riscoPercent: fmt(perfil.riscoPercent),
  });
  const [fixos, setFixos] = useState<Record<string, string>>(
    Object.fromEntries(RUBRICAS_DOS_CUSTOS_FIXOS.map(({ chave }) => [chave, fmt(perfil.custosFixosAnuais?.[chave] ?? null)])),
  );
  // d9: o que falta fica a vermelho, o ecrã desce até ao primeiro e o aviso diz o quê.
  const formulario = useFormulario(ROTULOS_DOS_SERVICOS);
  const erros = formulario.erros;
  const [erro, setErro] = useState<string | null>(null);
  const [gravadoAs, setGravadoAs] = useState<string | null>(null);
  const [aGravar, setAGravar] = useState(false);
  const faltas = faltasEm(perfil, "servicos");
  // A margem que vale sem a dele: a de referência da CLYON, que a rota do perfil
  // manda (a das Configs, d11, 28-10-2026) — a mesma do painel. Era «40» escrito aqui.
  const margemDeReferencia =
    typeof perfil.margemDeReferenciaPercent === "number" ? perfil.margemDeReferenciaPercent : null;

  const raioKm = raio.trim() === "" ? NaN : Math.round(Number(raio.replace(",", ".")));
  // d150: 60 a 500 km, recomendado 100 — do perfil, ou da constante da app.
  const limites = limitesDoRaio(perfil);
  const raioForaDosLimites = !raioDentro(raioKm, limites);
  const fixosLidos = Object.fromEntries(Object.entries(fixos).map(([k, v]) => [k, ler(v)]));
  const anual = totalDosCustosFixosAnuais(fixosLidos);
  const porMes = ler(custos.trabalhosPorMes);
  const porTrabalho = custosFixosPorTrabalhoDe(anual, porMes);

  const alternar = (id: string) =>
    setCategorias((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const mudar = (k: keyof typeof custos) => (t: string) => setCustos((s) => ({ ...s, [k]: t }));

  async function gravar() {
    formulario.limparErros();
    setErro(null);
    setGravadoAs(null);
    // Fora de 60–500 o site recusa: diz-se já, sem ir ao servidor.
    if (raioForaDosLimites) {
      formulario.mostrarErros({ raioKm: avisoDoRaio(limites) });
      return;
    }
    setAGravar(true);
    try {
      await pedir("/api/profissionais/perfil", {
        metodo: "PUT",
        corpo: {
          categorias,
          raioKm,
          custoKm: ler(custos.custoKm),
          custoHoraPessoa: ler(custos.custoHoraPessoa),
          pessoasNaEquipa: ler(custos.pessoasNaEquipa),
          horasPorTrabalho: ler(custos.horasPorTrabalho),
          trabalhosPorMes: ler(custos.trabalhosPorMes),
          margemPercent: ler(custos.margemPercent),
          riscoPercent: ler(custos.riscoPercent),
          custosFixosAnuais: fixosLidos,
        },
      });
      setGravadoAs(horaCurta(new Date().toISOString()));
      await aoGravar();
    } catch (e) {
      const porCampo = errosPorCampo(e);
      formulario.mostrarErros(porCampo);
      if (Object.keys(porCampo).length === 0) setErro(e instanceof ErroDaApi ? e.message : "Não foi possível guardar.");
    } finally {
      setAGravar(false);
    }
  }

  return (
    <FormularioComErros formulario={formulario}>
      {faltas.length > 0 ? (
        <Mensagem tom="aviso" texto={`${faltas.length === 1 ? "Falta um campo" : `Faltam ${faltas.length} campos`} aqui: ${faltas.map((f) => f.rotulo.toLowerCase()).join(", ")}.`} />
      ) : null}

      <CaixaComErro campo="categorias">
        <TituloDaCaixa>O que faz</TituloDaCaixa>
        <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1, lineHeight: 19 }}>Recebe pedidos só dos serviços que escolher.</Text>
        {escolhas.map((s) => {
          const activo = categorias.includes(s.id);
          return (
            <Pressable
              key={s.id}
              onPress={() => alternar(s.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: activo }}
              style={({ pressed }) => [estilos.opcao, { borderColor: activo ? c.marca : c.linha, opacity: pressed ? 0.7 : 1 }]}
            >
              <Ionicons name={activo ? "checkbox" : "square-outline"} size={22} color={activo ? c.marca : c.suave} />
              <Text style={{ flex: 1, color: c.tinta }}>{s.label}</Text>
            </Pressable>
          );
        })}
      </CaixaComErro>

      <CaixaComErro campo="raioKm">
        <TituloDaCaixa>Raio de ação</TituloDaCaixa>
        <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1, lineHeight: 19 }}>
          Recebe os pedidos até esta distância da sua base, por estrada.
        </Text>
        <View style={estilos.raio}>
          <Pressable
            onPress={() => setRaio(String(prenderORaio(Number.isFinite(raioKm) ? raioKm - 10 : limites.minimoKm, limites)))}
            accessibilityRole="button"
            accessibilityLabel="Menos 10 km"
            style={[estilos.passo, { borderColor: c.linha }]}
          >
            <Ionicons name="remove" size={22} color={c.marca} />
          </Pressable>
          <View style={estilos.kmEscrito}>
            <TextInput
              value={raio}
              onChangeText={(t) => {
                setRaio(t.replace(/[^0-9]/g, ""));
                formulario.tirarErro("raioKm");
              }}
              keyboardType="number-pad"
              maxLength={3}
              placeholder="—"
              placeholderTextColor={c.suave}
              accessibilityLabel="Raio de ação em quilómetros"
              style={[estilos.km, { color: raioForaDosLimites ? c.mau : c.tinta }]}
            />
            <Text style={[estilos.km, { color: c.tinta }]}> km</Text>
          </View>
          <Pressable
            onPress={() => setRaio(String(prenderORaio(Number.isFinite(raioKm) ? raioKm + 10 : limites.minimoKm, limites)))}
            accessibilityRole="button"
            accessibilityLabel="Mais 10 km"
            style={[estilos.passo, { borderColor: c.linha }]}
          >
            <Ionicons name="add" size={22} color={c.marca} />
          </Pressable>
        </View>
        {raioForaDosLimites ? <Mensagem tom="aviso" texto={avisoDoRaio(limites)} /> : null}
        <View style={estilos.recomendado}>
          <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1 }}>{recomendadoDoRaio(limites)}</Text>
          {raioKm !== limites.recomendadoKm ? (
            <Pressable
              onPress={() => {
                setRaio(String(limites.recomendadoKm));
                formulario.tirarErro("raioKm");
              }}
              accessibilityRole="button"
              accessibilityLabel={`Pôr ${limites.recomendadoKm} km`}
              hitSlop={8}
            >
              <Text style={{ color: c.marca, fontWeight: "700", fontSize: LETRA.pequena + 1 }}>Pôr {limites.recomendadoKm} km</Text>
            </Pressable>
          ) : null}
        </View>
        <View style={estilos.pastilhas}>
          {escolhasDoRaio(limites).map((r) => (
            <Pressable
              key={r}
              onPress={() => setRaio(String(r))}
              accessibilityRole="button"
              style={[estilos.pastilha, { borderColor: r === raioKm ? c.marca : c.linha, backgroundColor: r === raioKm ? c.marca : "transparent" }]}
            >
              <Text style={{ color: r === raioKm ? c.sobreMarca : c.tinta, fontWeight: "700", fontSize: LETRA.pequena + 1 }}>{r} km</Text>
            </Pressable>
          ))}
        </View>
      </CaixaComErro>

      <Caixa>
        <TituloDaCaixa>Os meus custos</TituloDaCaixa>
        <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1, lineHeight: 19 }}>
          Entram na sugestão de valor de cada pedido. Pode deixar vazio: aí entra a referência da CLYON — que é o custo de um profissional
          médio, e não o seu.
        </Text>
        <CampoDeTexto rotulo="Custo por km (€)" value={custos.custoKm} onChangeText={mudar("custoKm")} keyboardType="decimal-pad" placeholder="0,50" campo="custoKm" />
        <CampoDeTexto
          rotulo="Custo por hora e pessoa (€)"
          value={custos.custoHoraPessoa}
          onChangeText={mudar("custoHoraPessoa")}
          keyboardType="decimal-pad"
          placeholder="9"
          campo="custoHoraPessoa"
        />
        <CampoDeTexto
          rotulo="Pessoas na equipa"
          value={custos.pessoasNaEquipa}
          onChangeText={mudar("pessoasNaEquipa")}
          keyboardType="number-pad"
          placeholder="3"
          campo="pessoasNaEquipa"
        />
        <CampoDeTexto
          rotulo="Tempo médio por trabalho (horas)"
          value={custos.horasPorTrabalho}
          onChangeText={mudar("horasPorTrabalho")}
          keyboardType="decimal-pad"
          placeholder="ex.: 2,5"
          dica="Deslocação e recolha incluídas. Com isto preenchido, a conta usa o seu tempo em vez de o estimar a partir do pedido."
          campo="horasPorTrabalho"
        />
      </Caixa>

      <CaixaComErro campo="custosFixosAnuais">
        <TituloDaCaixa>Custos fixos, por ano</TituloDaCaixa>
        <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1, lineHeight: 19 }}>
          O que paga tenha ou não trabalho. O site divide pelos trabalhos que faz num ano e põe a parte de cada trabalho na conta.
        </Text>
        {RUBRICAS_DOS_CUSTOS_FIXOS.map(({ chave, rotulo }) => (
          <CampoDeTexto
            key={chave}
            rotulo={`${rotulo} (€ por ano)`}
            value={fixos[chave] ?? ""}
            onChangeText={(t) => setFixos((f) => ({ ...f, [chave]: t }))}
            keyboardType="decimal-pad"
            placeholder="0"
          />
        ))}
        <CampoDeTexto
          rotulo="Trabalhos por mês"
          value={custos.trabalhosPorMes}
          onChangeText={mudar("trabalhosPorMes")}
          keyboardType="number-pad"
          placeholder="20"
          campo="trabalhosPorMes"
        />
        {anual != null && anual > 0 ? (
          <Text style={{ color: c.tinta, fontSize: LETRA.pequena + 1 }}>
            {anual.toFixed(2).replace(".", ",")} € por ano
            {porTrabalho != null && porMes
              ? ` ÷ ${porMes * 12} trabalhos = ${porTrabalho.toFixed(2).replace(".", ",")} € por trabalho`
              : " — indique os trabalhos por mês para o site dividir"}
          </Text>
        ) : null}
      </CaixaComErro>

      <Caixa>
        <TituloDaCaixa>A margem e o risco</TituloDaCaixa>
        <CampoDeTexto
          rotulo="Margem de lucro desejada (%)"
          value={custos.margemPercent}
          onChangeText={mudar("margemPercent")}
          keyboardType="number-pad"
          placeholder={margemDeReferencia != null ? String(margemDeReferencia) : undefined}
          dica={
            "Sobre o custo mínimo de cada trabalho. A sugestão de valor propõe custo mais esta margem." +
            (margemDeReferencia != null ? ` Vazio, entram os ${margemDeReferencia} % da referência.` : "")
          }
          campo="margemPercent"
        />
        <CampoDeTexto
          rotulo="Seguro de risco (%)"
          value={custos.riscoPercent}
          onChangeText={mudar("riscoPercent")}
          keyboardType="number-pad"
          placeholder="0"
          dica="De 0 a 25 %. Uma reserva para partidos, cancelamentos e viagens em vão: entra no custo mínimo, antes da margem."
          campo="riscoPercent"
        />
      </Caixa>

      {erro ? <Mensagem texto={erro} /> : null}
      {formulario.aviso ? <Mensagem texto={formulario.aviso} /> : null}
      {gravadoAs ? <Mensagem tom="bom" texto={`Guardado às ${gravadoAs}.`} /> : null}
      <Botao titulo="Guardar" ocupado={aGravar} aoCarregar={() => void gravar()} />
    </FormularioComErros>
  );
}

const estilos = StyleSheet.create({
  vazio: { flex: 1, alignItems: "center", justifyContent: "center" },
  pagina: { padding: ESPACO.l, gap: ESPACO.l },
  opcao: { flexDirection: "row", alignItems: "center", gap: ESPACO.s, borderWidth: 1, borderRadius: RAIO.m, padding: ESPACO.m },
  raio: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  passo: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  km: { fontSize: 28, fontWeight: "800", fontVariant: ["tabular-nums"], padding: 0 },
  kmEscrito: { flexDirection: "row", alignItems: "center" },
  recomendado: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: ESPACO.s },
  pastilhas: { flexDirection: "row", flexWrap: "wrap", gap: ESPACO.xs },
  pastilha: { borderWidth: 1, borderRadius: 999, paddingHorizontal: ESPACO.m, paddingVertical: 7 },
});
