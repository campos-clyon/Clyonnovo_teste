import Constants from "expo-constants";
import { router, Stack, useSegments, type ErrorBoundaryProps } from "expo-router";
import * as Notifications from "expo-notifications";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as Updates from "expo-updates";
import { useFonts } from "expo-font";
import { useEffect, useState } from "react";
import { Poppins_600SemiBold } from "@expo-google-fonts/poppins/600SemiBold";
import { Poppins_700Bold } from "@expo-google-fonts/poppins/700Bold";
import { Poppins_800ExtraBold } from "@expo-google-fonts/poppins/800ExtraBold";
import { PlusJakartaSans_400Regular } from "@expo-google-fonts/plus-jakarta-sans/400Regular";
import { PlusJakartaSans_500Medium } from "@expo-google-fonts/plus-jakarta-sans/500Medium";
import { PlusJakartaSans_600SemiBold } from "@expo-google-fonts/plus-jakarta-sans/600SemiBold";
import { PlusJakartaSans_700Bold } from "@expo-google-fonts/plus-jakarta-sans/700Bold";
import { ActivityIndicator, Platform, Pressable, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ActualizacaoAutomatica } from "../componentes/ActualizacaoAutomatica";
import { FaixaDoGuardado } from "../componentes/Guardado";
import { GrinaldaNoTopo } from "../componentes/Festa";
import { AvisoNoTopo } from "../componentes/AvisoNoTopo";
import { Text } from "../componentes/Texto";
import { CatalogoProvider } from "../estado/Catalogo";
import { PedidosProvider, usePedidos } from "../estado/Pedidos";
import { SessaoProvider, useSessao } from "../estado/Sessao";
import { SITE } from "../lib/api";
import { contadorDeErros, corpoDoErro, ecraDe, enviarErroDaApp, versaoDaApp } from "../lib/erro-da-app";
import { caminhoDoAviso } from "../lib/links";
import { avisarAPrimeiraAbertura } from "../lib/primeira-abertura";
import { CORES } from "../tema";

/**
 * A APP DE CLIENTE DA CLYON — d8 (27-10-2026), fase 2 (28-10-2026).
 *
 * v3 (29-10-2026): a app abre SEMPRE no Início, com ou sem conta — os
 * separadores Início · Serviços · Pedir · Perfil são os mesmos para todos
 * (C0; «Pedidos» passou para o Início e o Perfil a 29-10-2026). A conta só se pede para enviar um pedido. Com sessão: o pedido
 * (E5). Sem sessão: o pedido aberto pelo link (E5L, convidado). Sempre: a
 * informação útil (I1–I6), o pedido de empresa, entrar (E1) e os dois ecrãs
 * dos links de clyon.pt (E1a e E1b) — que só abrem com um token que o
 * `+native-intent.tsx` guardou.
 */

const contarOErro = contadorDeErros((corpo) => enviarErroDaApp(SITE, corpo));

/*
 * O LOGOTIPO FICA ATÉ HAVER DADOS, NO MÁXIMO UM SEGUNDO — d153 (29-11-2026).
 * Enquanto o logotipo está no ecrã, a app traz do telemóvel a conta, a
 * carteira e a lista da última vez e começa a ler o site (`Sessao.tsx`,
 * `Pedidos.tsx`). Sai quando as letras e a lista estão prontas, ou ao fim de
 * `LOGOTIPO_NO_MAXIMO_MS` — a app continua a abrir logo.
 */
const LOGOTIPO_NO_MAXIMO_MS = 1000;
const ARRANQUE = Date.now();
let logotipoEscondido = false;
function esconderOLogotipo(): void {
  if (logotipoEscondido) return;
  logotipoEscondido = true;
  SplashScreen.hideAsync().catch(() => {});
}
try {
  SplashScreen.preventAutoHideAsync().catch(() => {});
} catch {
  /* sem o módulo (no navegador): não há logotipo a segurar */
}

/** Esconde o logotipo quando a lista já se pode mostrar (a guardada serve). */
function LogotipoAteHaverDados({ ligado }: { ligado: boolean }) {
  const { pedidos, aLer } = usePedidos();
  const pronto = !ligado || !aLer || pedidos.length > 0;
  useEffect(() => {
    if (pronto) esconderOLogotipo();
  }, [pronto]);
  return null;
}

/**
 * SE UM ECRÃ REBENTAR — «Algo correu mal. Tentar outra vez.» no lugar do ecrã,
 * e o erro vai ao site, limpo e sem sessão (S3). Cores escritas à mão: aqui
 * não se pode depender de nada que possa ter sido o que rebentou.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const segmentos = useSegments();
  useEffect(() => esconderOLogotipo(), []);
  useEffect(() => {
    if (Platform.OS === "web") return;
    try {
      contarOErro(corpoDoErro(error, ecraDe(segmentos), versaoDaApp(Constants.expoConfig?.version, Updates.updateId)));
    } catch {
      /* contar o erro nunca pode ser outro erro */
    }
  }, [error]);
  return (
    <View style={{ flex: 1, backgroundColor: "#FFFFFF", justifyContent: "center", padding: 24, gap: 16 }}>
      <Text style={{ color: "#0F172A", fontSize: 22, fontWeight: "800" }}>Algo correu mal.</Text>
      <Text style={{ color: "#475569", fontSize: 16, lineHeight: 23 }}>
        Os seus pedidos estão guardados no site. Tente outra vez; se voltar a acontecer, fale com a CLYON pelo WhatsApp.
      </Text>
      <Pressable
        onPress={() => void retry()}
        accessibilityRole="button"
        style={({ pressed }) => ({
          backgroundColor: "#0A7C87",
          borderRadius: 12,
          minHeight: 50,
          alignItems: "center",
          justifyContent: "center",
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <Text style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "800" }}>Tentar outra vez</Text>
      </Pressable>
    </View>
  );
}

export default function Raiz() {
  useEffect(() => {
    const t = setTimeout(esconderOLogotipo, Math.max(0, LOGOTIPO_NO_MAXIMO_MS - (Date.now() - ARRANQUE)));
    return () => clearTimeout(t);
  }, []);
  return (
    <SafeAreaProvider>
      <SessaoProvider>
        <CatalogoProvider>
          <Navegacao />
        </CatalogoProvider>
      </SessaoProvider>
    </SafeAreaProvider>
  );
}

/** Tocar num aviso — com a app fechada ou aberta — abre esse pedido (pelo `pedidoId`, S10). */
function useAbrirAoTocarNoAviso(ligado: boolean) {
  useEffect(() => {
    if (Platform.OS === "web" || !ligado) return;
    const abrir = (r: Notifications.NotificationResponse | null) => {
      if (r) router.push(caminhoDoAviso(r.notification.request.content.data) as never);
    };
    abrir(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(abrir);
    return () => sub.remove();
  }, [ligado]);
}

function Navegacao() {
  const { carregando, ligado, email } = useSessao();
  // As letras do site. Se não carregarem, segue com as do sistema — nunca fica preso.
  const [letras, erroDasLetras] = useFonts({
    Poppins_600SemiBold,
    Poppins_700Bold,
    Poppins_800ExtraBold,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });
  useAbrirAoTocarNoAviso(ligado);
  // A primeira abertura neste telemóvel, uma vez, sem identificador (d108).
  useEffect(() => {
    void avisarAPrimeiraAbertura();
  }, []);
  // Nunca preso num ecrã vazio: as letras têm 4 s; depois segue com as do sistema.
  const [semEsperarPelasLetras, setSemEsperarPelasLetras] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSemEsperarPelasLetras(true), 4000);
    return () => clearTimeout(t);
  }, []);
  if (carregando || (!letras && !erroDasLetras && !semEsperarPelasLetras)) {
    return (
      <View style={{ flex: 1, backgroundColor: CORES.fundo, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={CORES.ciano} size="large" />
      </View>
    );
  }
  return (
    <PedidosProvider activo={ligado} conta={email}>
      <StatusBar style="dark" />
      <LogotipoAteHaverDados ligado={ligado} />
      <Stack
        screenOptions={{
          headerShown: false,
          /*
           * TRANSIÇÕES LIMPAS — 02-11-2026 (dono: ao abrir um pedido viam-se
           * dois ecrãs ao mesmo tempo, «como imagens a juntarem-se»). Sem
           * `animation`, o Android usa a transição do sistema, que esvanece e
           * aproxima os dois ecrãs ao mesmo tempo. Agora uma só: o ecrã novo
           * entra da direita por cima do anterior, sempre com o fundo opaco do
           * tema (branco).
           */
          animation: "slide_from_right",
          contentStyle: { backgroundColor: CORES.fundo },
          headerStyle: { backgroundColor: CORES.fundo },
          headerTintColor: CORES.marca,
          headerTitleStyle: { color: CORES.tinta, fontSize: 17 },
          headerBackTitle: "Voltar",
        }}
      >
        <Stack.Screen name="(app)" />
        <Stack.Protected guard={ligado}>
          <Stack.Screen name="pedido/[id]" options={{ headerShown: true, title: "Pedido" }} />
          <Stack.Screen name="pagar/[id]" options={{ headerShown: true, title: "Pagamento" }} />
          <Stack.Screen name="avaliacoes" options={{ headerShown: true, title: "As minhas avaliações" }} />
        </Stack.Protected>
        <Stack.Screen name="convidado/[id]" options={{ headerShown: true, title: "Pedido" }} />
        <Stack.Screen name="morada" options={{ headerShown: true, title: "A sua morada" }} />
        <Stack.Screen name="conversas" options={{ headerShown: true, title: "Conversas" }} />
        <Stack.Screen name="ajuda" options={{ headerShown: true, title: "Ajuda" }} />
        <Stack.Screen name="algo-nao-funciona" options={{ headerShown: true, title: "Algo não funciona?" }} />
        <Stack.Screen name="notificacoes" options={{ headerShown: true, title: "Notificações" }} />
        <Stack.Screen name="info/[tema]" options={{ headerShown: true, title: "" }} />
        <Stack.Screen name="juntar/[id]" options={{ headerShown: true, title: "Juntar à conta" }} />
        <Stack.Screen name="empresa" options={{ headerShown: true, title: "Pedido de empresa" }} />
        {/* Os links de clyon.pt abrem aqui, dentro ou fora da sessão. Por último: nunca são o ecrã de arranque. */}
        {/* Entrar também com sessão: pedir o link de outra conta (o E1a pergunta «Trocar de conta?»). */}
        <Stack.Screen name="entrar/index" options={{ headerShown: true, title: ligado ? "Entrar com outro email" : "Entrar" }} />
        <Stack.Screen name="entrar/confirmar" />
        <Stack.Screen name="pedido-do-link" />
      </Stack>
      <ActualizacaoAutomatica />
      {/* «Guardado» no fundo, depois de gravar (d155). */}
      <FaixaDoGuardado />
      {/* d173: a grinalda da época (Natal, passagem de ano), fina, no topo de todos os ecrãs; sozinha depois de 3/1. */}
      <GrinaldaNoTopo />
      {/* O aviso em pop-up no topo quando um pedido muda (02-11-2026). */}
      {ligado ? <AvisoNoTopo /> : null}
    </PedidosProvider>
  );
}
