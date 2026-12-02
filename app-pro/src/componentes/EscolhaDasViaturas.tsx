import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { Text } from "./Texto";
import { CaixaComErro, TituloDaCaixa } from "./ui";
import { SITE } from "../lib/api";
import {
  AJUDA_DAS_VIATURAS,
  OPCOES_DE_VIATURA_DO_PARCEIRO,
  PERGUNTA_DAS_VIATURAS,
  alternarViatura,
  type ChaveDoParceiro,
} from "../../../src/lib/viaturas";
import { ESPACO, LETRA, RAIO, useCores } from "../tema";

/**
 * «COM QUE VIATURAS TRABALHA?» NA APP — d36 (02-12-2026).
 *
 * O registo e o perfil da app tinham listas suas (cinco à mão no registo, as
 * sete faixas antigas no perfil). Agora as opções vêm de `viaturas.ts`, as
 * mesmas do site (`src/components/EscolhaDasViaturas.tsx`): uma ou mais das
 * três viaturas, ou «Não tenho viatura própria», que desmarca as outras
 * (`alternarViatura`). As imagens vêm do site, por URL — nada nativo novo.
 */
export function EscolhaDasViaturas({
  valor,
  aoMudar,
  obrigatoria = false,
}: {
  valor: readonly ChaveDoParceiro[];
  aoMudar: (novo: ChaveDoParceiro[]) => void;
  obrigatoria?: boolean;
}) {
  const c = useCores();
  return (
    <CaixaComErro campo="viaturas">
      <TituloDaCaixa>
        {PERGUNTA_DAS_VIATURAS}
        {obrigatoria ? " *" : ""}
      </TituloDaCaixa>
      <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1, lineHeight: 19 }}>{AJUDA_DAS_VIATURAS}</Text>
      {OPCOES_DE_VIATURA_DO_PARCEIRO.map((o) => {
        const marcada = valor.includes(o.chave);
        return (
          <Pressable
            key={o.chave}
            onPress={() => aoMudar(alternarViatura(valor, o.chave))}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: marcada }}
            accessibilityLabel={o.detalhe ? `${o.nome}, ${o.detalhe}` : o.nome}
            style={({ pressed }) => [estilos.opcao, { borderColor: marcada ? c.marca : c.linha, opacity: pressed ? 0.7 : 1 }]}
          >
            <Ionicons name={marcada ? "checkbox" : "square-outline"} size={22} color={marcada ? c.marca : c.suave} />
            {o.imagem ? <ImagemDaViatura uri={`${SITE.replace(/\/+$/, "")}${o.imagem}`} /> : null}
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.tinta, fontWeight: "700" }}>{o.nome}</Text>
              {o.detalhe ? <Text style={{ color: c.suave, fontSize: LETRA.pequena + 1 }}>{o.detalhe}</Text> : null}
            </View>
          </Pressable>
        );
      })}
    </CaixaComErro>
  );
}

/** A imagem é reforço: se não carregar, fica o nome e o volume. */
function ImagemDaViatura({ uri }: { uri: string }) {
  const [falhou, setFalhou] = useState(false);
  if (falhou) return null;
  return <Image source={{ uri }} onError={() => setFalhou(true)} resizeMode="contain" style={estilos.imagem} accessibilityIgnoresInvertColors />;
}

const estilos = StyleSheet.create({
  opcao: { flexDirection: "row", alignItems: "center", gap: ESPACO.s, borderWidth: 1, borderRadius: RAIO.m, padding: ESPACO.m },
  imagem: { width: 64, height: 40 },
});
