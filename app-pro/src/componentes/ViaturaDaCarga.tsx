import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { Text } from "./Texto";
import {
  notaDaViaturaDaCarga,
  tituloDaViaturaDaCarga,
  type ViaturaDaCargaParaOParceiro,
} from "../../../src/lib/viaturas";
import { ESPACO, LETRA, RAIO, useCores } from "../tema";

/**
 * «VIATURA PROMETIDA AO CLIENTE» — d36 (02-12-2026), como no painel
 * (`Trabalhos.tsx`). O parceiro propunha «por carga» sem saber se a carga era
 * de 10, 16 ou 22 m³: agora vê a viatura que a proposta ao cliente diz, com a
 * imagem, a legenda, o peso e a mesma frase. Vem feita do servidor
 * (`viaturaDaCarga`, de `viaturas.ts`); o título e a nota também vêm de lá.
 * A imagem é por URL e é reforço: se não carregar, fica o texto.
 */
export function ViaturaDaCarga({ v }: { v: ViaturaDaCargaParaOParceiro }) {
  const c = useCores();
  const [semImagem, setSemImagem] = useState(false);
  return (
    <View style={[estilos.caixa, { borderColor: c.linha }]}>
      <Text style={{ color: c.tinta, fontWeight: "800", fontSize: LETRA.normal }}>{tituloDaViaturaDaCarga(v)}</Text>
      {!semImagem ? (
        <Image
          source={{ uri: v.imagemUrl }}
          onError={() => setSemImagem(true)}
          resizeMode="contain"
          accessibilityLabel={v.legenda}
          style={estilos.imagem}
        />
      ) : null}
      <Text style={{ color: c.tinta, fontWeight: "700", fontSize: LETRA.normal }}>{v.legenda}</Text>
      <Text style={{ color: c.tinta, fontSize: LETRA.pequena + 1 }}>Até {v.pesoAte}.</Text>
      <Text style={{ color: c.tinta, fontSize: LETRA.pequena + 1, lineHeight: 20 }}>{v.frase}</Text>
      <Text style={{ color: c.suave, fontSize: LETRA.pequena, lineHeight: 18 }}>{notaDaViaturaDaCarga(v)}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  caixa: { borderWidth: 1, borderRadius: RAIO.m, padding: ESPACO.m, gap: 4 },
  imagem: { width: "100%", aspectRatio: 16 / 9, borderRadius: RAIO.s },
});
