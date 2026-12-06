import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { botaoDeDesbloquear, dicaDoInterruptor, rotuloDoInterruptor, type TipoDeBiometria } from "../../../src/lib/entrar-com-biometria";
import { useSessao } from "../estado/Sessao";
import { activarBiometria, biometriaDisponivel, desligarBiometria } from "../lib/biometria";
import { lerEstadoDaBiometria } from "../lib/sessao";
import { CORES } from "../tema";
import { Text } from "./Texto";
import { Aviso, Botao } from "./ui";

/**
 * ENTRAR COM A IMPRESSÃO DIGITAL — d231 (06-12-2026).
 *
 * `TentarOutraVez`: no Entrar e no Perfil sem conta, quando a impressão
 * digital está activa e a pessoa cancelou o pedido do telemóvel ao abrir.
 *
 * `InterruptorDaBiometria`: no Perfil com conta, para ligar e desligar. Só
 * aparece num telemóvel com biometria registada (e numa build com o módulo).
 */

export function TentarOutraVez() {
  const { bloqueada, desbloquear } = useSessao();
  const [aTentar, setATentar] = useState(false);
  if (!bloqueada) return null;
  return (
    <Botao
      titulo={botaoDeDesbloquear(bloqueada)}
      ocupado={aTentar}
      aoCarregar={() => {
        setATentar(true);
        void desbloquear().finally(() => setATentar(false));
      }}
    />
  );
}

export function InterruptorDaBiometria() {
  const [tipo, setTipo] = useState<TipoDeBiometria | null>(null);
  const [activa, setActiva] = useState(false);
  const [aMudar, setAMudar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const ler = useCallback(() => {
    void biometriaDisponivel().then(setTipo);
    void lerEstadoDaBiometria().then((e) => setActiva(e.activa));
  }, []);
  useFocusEffect(ler);

  if (!tipo) return null;

  async function mudar(quer: boolean) {
    if (aMudar) return;
    setAMudar(true);
    setErro(null);
    try {
      if (quer) {
        if (!(await activarBiometria())) setErro("Não ficou ativa. Tente outra vez e confirme no telemóvel.");
      } else {
        await desligarBiometria();
      }
    } catch {
      setErro("Não foi possível mudar agora. Tente outra vez.");
    } finally {
      setAMudar(false);
      ler();
    }
  }

  return (
    <>
      <Pressable
        onPress={() => void mudar(!activa)}
        accessibilityRole="switch"
        accessibilityState={{ checked: activa, disabled: aMudar }}
        accessibilityLabel={rotuloDoInterruptor(tipo)}
        style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: CORES.linha, opacity: aMudar ? 0.6 : 1 }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: CORES.tinta, fontSize: 14.5 }}>{rotuloDoInterruptor(tipo)}</Text>
          <Text style={{ color: CORES.suave, fontSize: 12.5, lineHeight: 18 }}>{dicaDoInterruptor(activa)}</Text>
        </View>
        <View style={{ width: 46, height: 28, borderRadius: 14, padding: 3, backgroundColor: activa ? CORES.marca : CORES.linhaForte, alignItems: activa ? "flex-end" : "flex-start" }}>
          <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: CORES.fundo }} />
        </View>
      </Pressable>
      {erro ? <Aviso texto={erro} tom="aviso" /> : null}
    </>
  );
}
