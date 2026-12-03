import { Platform, type TextInputProps } from "react-native";
import { TextInput } from "./Texto";
import { mascaraDaHora } from "../../../src/lib/hora-escrita";

/**
 * O CAMPO DE UMA HORA — d204 (03-12-2026, o #717). O mesmo do site: o teclado
 * de números chega («1215» → «12:15», a máscara põe o «:» sozinho), e «12h15»,
 * «12.15» ou «12,15» também se lêem (`hora-escrita.ts`). No iPhone, o teclado
 * de números e pontuação; no Android, o numérico (o «numbers-and-punctuation»
 * não existe lá e caía no teclado de letras).
 */
export const TECLADO_DA_HORA: TextInputProps["keyboardType"] = Platform.OS === "ios" ? "numbers-and-punctuation" : "numeric";

export function CampoDeHora({
  value,
  onChangeText,
  ...resto
}: Omit<TextInputProps, "keyboardType" | "maxLength" | "onChangeText" | "value"> & {
  value: string;
  onChangeText: (v: string) => void;
}) {
  return (
    <TextInput
      {...resto}
      value={value}
      onChangeText={(v) => onChangeText(mascaraDaHora(v))}
      keyboardType={TECLADO_DA_HORA}
      maxLength={5}
      autoCorrect={false}
    />
  );
}
