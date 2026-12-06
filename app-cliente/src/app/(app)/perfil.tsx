import Constants from "expo-constants";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { Entrada } from "../../componentes/Entrada";
import { InterruptorDaBiometria, TentarOutraVez } from "../../componentes/EntrarComBiometria";
import { Grupo, Linha, LinhasDaAjuda } from "../../componentes/Linhas";
import { PalavraPasseDaConta } from "../../componentes/PalavraPasseDaConta";
import { useGravouComSucesso } from "../../componentes/Guardado";
import { Text } from "../../componentes/Texto";
import { Aviso, Botao, Campo, Confirmacao, ContornoDoCampo, Ecra, Paragrafo, Titulo } from "../../componentes/ui";
import { ProcurarActualizacao, VersaoNova } from "../../componentes/VersaoNova";
import { useCatalogo } from "../../estado/Catalogo";
import { usePedidos } from "../../estado/Pedidos";
import { useSessao } from "../../estado/Sessao";
import { useLeitura } from "../../estado/useLeitura";

import { ErroDaApi, mensagemDe, pedir, versaoDestaApp } from "../../lib/api";
import { avisosLigados, desligarAvisos, ligarAvisos } from "../../lib/avisos";
import { camposDaConta, lerCarteira, lerConta, type Carteira, type Conta } from "../../lib/conta";
import { CHAVES, leituras } from "../../lib/leituras";
import { seguirDepoisDeEntrar } from "../../lib/depois-de-entrar";
import { mascararEmail } from "../../lib/entrada";
import { quantosComNovidade } from "../../lib/pedidos";
import { lerToken } from "../../lib/sessao";
import { CORES } from "../../tema";

/**
 * E11 v3 — PERFIL (maqueta 9), por secções, como a `/conta` do site.
 *
 * COM CONTA: os seus dados e a faturação (`GET`/`PATCH /api/users/me`, os
 * mesmos campos que a `/conta` grava), as notificações (os avisos no
 * telemóvel, R6, e os dois da `/conta`: email quando o estado muda e resumo
 * semanal — o «WhatsApp» saiu a 31-10-2026, d8: nenhum envio o lia), a carteira (S22, quando a rota estiver no ar), a
 * segurança (sair, sair de todos os aparelhos, apagar a conta) e a informação
 * útil. SEM CONTA: entrar (Google ou link por email) e a informação útil.
 *
 * Sair tira o telemóvel da conta no site, apaga o token, a lista guardada e o
 * rascunho, e deita fora o código do aparelho.
 *
 * ABRE CHEIO — d153 (29-11-2026). Os dados e a carteira vêm da camada das
 * leituras (`lib/conta.ts`): aparecem logo os da última vez e os do site
 * substituem-nos por trás (os campos seguem a conta enquanto ele não escreve).
 * Na primeira vez, os contornos dos campos com a mesma altura, para o ecrã
 * não saltar. Depois de «Guardar», a conta relê-se e todos os ecrãs que a
 * mostram mudam no mesmo instante.
 */

/** Os dois grupos de campos, só com os contornos, enquanto a conta não chega pela primeira vez. */
function ContornosDaConta() {
  return (
    <>
      <Grupo titulo="Os seus dados">
        <View style={{ gap: 12, paddingVertical: 10 }}>
          <ContornoDoCampo />
          <ContornoDoCampo />
          <ContornoDoCampo />
        </View>
      </Grupo>
      <Grupo titulo="Faturação">
        <View style={{ gap: 12, paddingVertical: 10 }}>
          <ContornoDoCampo />
          <ContornoDoCampo />
          <ContornoDoCampo />
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}>
              <ContornoDoCampo />
            </View>
            <View style={{ flex: 1 }}>
              <ContornoDoCampo />
            </View>
          </View>
        </View>
      </Grupo>
    </>
  );
}

function Interruptor({ titulo, ligado, aoMudar, ultima = false }: { titulo: string; ligado: boolean; aoMudar: (v: boolean) => void; ultima?: boolean }) {
  return (
    <Pressable
      onPress={() => aoMudar(!ligado)}
      accessibilityRole="switch"
      accessibilityState={{ checked: ligado }}
      style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: ultima ? 0 : 1, borderBottomColor: CORES.linha }}
    >
      <Text style={{ flex: 1, color: CORES.tinta, fontSize: 14.5 }}>{titulo}</Text>
      <View style={{ width: 46, height: 28, borderRadius: 14, padding: 3, backgroundColor: ligado ? CORES.marca : CORES.linhaForte, alignItems: ligado ? "flex-end" : "flex-start" }}>
        <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: CORES.fundo }} />
      </View>
    </Pressable>
  );
}

/** Os pedidos e as avaliações: a lista toda dos pedidos saiu da barra de baixo para aqui (29-10-2026). */
function OsMeusPedidos({ comConta }: { comConta: boolean }) {
  const { pedidos } = usePedidos();
  const novidades = comConta ? quantosComNovidade(pedidos) : 0;
  return (
    <Grupo titulo={comConta ? "Os meus pedidos" : "Pedidos"}>
      <Linha
        icone="document-text-outline"
        titulo={comConta ? "Os meus pedidos" : "Pedidos abertos neste telemóvel"}
        texto={novidades > 0 ? (novidades === 1 ? "1 pedido com novidade" : `${novidades} pedidos com novidade`) : comConta ? "Todos, em aberto, concluídos e cancelados" : "Os que abriu pela ligação da CLYON"}
        aoCarregar={() => router.push("/pedidos")}
        ultima={!comConta}
      />
      {comConta ? (
        <Linha icone="star-outline" titulo="As minhas avaliações" texto="As que recebeu dos parceiros" aoCarregar={() => router.push("/avaliacoes")} ultima />
      ) : null}
    </Grupo>
  );
}

function Rodape() {
  const { catalogo } = useCatalogo();
  return (
    <View style={{ gap: 8 }}>
      <ProcurarActualizacao />
      {catalogo?.textos.fraseUnica ? <Paragrafo pequeno suave>{catalogo.textos.fraseUnica}</Paragrafo> : null}
      <Text style={{ color: CORES.suave, fontSize: 12, textAlign: "center" }}>
        {`Versão ${versaoDestaApp()}${Constants.expoConfig?.name ? ` · ${Constants.expoConfig.name}` : ""}`}
      </Text>
    </View>
  );
}

function SemConta() {
  const { aviso } = useSessao();
  return (
    <Ecra>
      <VersaoNova />
      <Titulo>Perfil</Titulo>
      {aviso ? <Aviso texto={aviso.texto} tom={aviso.tom} /> : null}
      <View style={{ borderRadius: 22, borderWidth: 1, borderColor: CORES.linha, padding: 18, gap: 12 }}>
        <Text titulo style={{ color: CORES.tinta, fontSize: 18, fontWeight: "600" }}>
          Entrar na CLYON
        </Text>
        <Paragrafo suave>Com conta, os pedidos ficam guardados e as propostas chegam ao telemóvel.</Paragrafo>
        <TentarOutraVez />
        <Entrada depois={{ para: "pedidos" }} aoEntrar={() => void seguirDepoisDeEntrar({ para: "pedidos" })} />
      </View>
      <OsMeusPedidos comConta={false} />
      <LinhasDaAjuda />
      <Rodape />
    </Ecra>
  );
}

const comoBool = (v: number | boolean | undefined) => v === true || v === 1;

function ComConta() {
  const { email, entrada, sair } = useSessao();
  const conta = useLeitura<Conta>(CHAVES.conta)?.valor ?? null;
  const [f, setF] = useState<Record<string, string>>(() => camposDaConta(conta));
  // Ele já escreveu alguma coisa: a leitura que chega por trás não lhe apaga o que escreveu.
  const sujo = useRef(false);
  const [guardando, setGuardando] = useState(false);
  const gravouComSucesso = useGravouComSucesso();
  const [mensagem, setMensagem] = useState<{ texto: string; tom: "bom" | "mau" } | null>(null);
  const [avisos, setAvisos] = useState<boolean | null>(null);
  const [avisoDosAvisos, setAvisoDosAvisos] = useState<string | null>(null);
  const [aTestar, setATestar] = useState(false);
  const [teste, setTeste] = useState<{ texto: string; tom: "bom" | "mau" } | null>(null);
  const carteira = useLeitura<Carteira>(CHAVES.carteira)?.valor ?? null;
  const [aApagar, setAApagar] = useState<0 | 1 | 2>(0);
  const [apagando, setApagando] = useState(false);
  const [erroAoApagar, setErroAoApagar] = useState<string | null>(null);

  useEffect(() => {
    // Com a conta da última vez no ecrã, uma leitura que falha não pinta erro: a seguinte tenta outra vez.
    lerConta().catch((e) => {
      if (!leituras.ultima(CHAVES.conta)) setMensagem({ texto: mensagemDe(e, "Não foi possível ler a conta."), tom: "mau" });
    });
    void avisosLigados().then(setAvisos);
    // A carteira (S22): só aparece quando a rota responde.
    lerCarteira().catch(() => {});
  }, []);

  // Os campos seguem a conta (a guardada, depois a do site, depois a relida ao gravar) enquanto ele não escreve.
  useEffect(() => {
    if (!sujo.current) setF(camposDaConta(conta));
  }, [conta]);

  const campo = (k: string) => (v: string) => {
    sujo.current = true;
    setF((a) => ({ ...a, [k]: v }));
  };

  async function guardar() {
    setGuardando(true);
    setMensagem(null);
    try {
      const vazio = (k: string) => f[k]?.trim() || null;
      await pedir("/api/users/me", {
        metodo: "PATCH",
        corpo: {
          name: f.name?.trim() || undefined,
          phone: vazio("phone"),
          addressLine: vazio("addressLine"),
          nif: vazio("billingNif"),
          billingName: vazio("billingName"),
          billingNif: vazio("billingNif"),
          billingAddress: vazio("billingAddress"),
          billingPostalCode: vazio("billingPostalCode"),
          billingCity: vazio("billingCity"),
        },
      });
      // Relê a conta: o Perfil e o novo pedido mostram já o que ficou gravado no site (d153).
      sujo.current = false;
      // d155: o teclado fecha e aparece «Guardado» no fundo; o Perfil é este separador e fica.
      gravouComSucesso({ reler: lerConta, voltar: false });
    } catch (e) {
      setMensagem({ texto: mensagemDe(e, "Não foi possível guardar."), tom: "mau" });
    } finally {
      setGuardando(false);
    }
  }

  async function mudarNotificacao(chave: "notifOrderStatus" | "notifWeeklyDigest", valor: boolean) {
    const antes = conta;
    if (antes) leituras.pousar(CHAVES.conta, { ...antes, [chave]: valor });
    try {
      await pedir("/api/users/me", { metodo: "PATCH", corpo: { [chave]: valor } });
      void lerConta().catch(() => {});
    } catch (e) {
      if (antes) leituras.pousar(CHAVES.conta, antes);
      setMensagem({ texto: mensagemDe(e, "Não foi possível guardar."), tom: "mau" });
    }
  }

  async function mudarAvisos(ligar: boolean) {
    setAvisoDosAvisos(null);
    if (ligar) {
      const r = await ligarAvisos();
      if (r.ok) setAvisos(true);
      else if (r.motivo === "recusou") setAvisoDosAvisos("A app não tem autorização para avisos. Autorize-a nas definições do telemóvel.");
      else setAvisoDosAvisos("Não foi possível ligar os avisos agora.");
    } else {
      await desligarAvisos(await lerToken());
      setAvisos(false);
    }
  }

  /**
   * «Enviar um aviso de teste» (d5, 31-10-2026), como na CLYON Pro: o site
   * manda-lhe um aviso a ele próprio e espera pelo recibo da entrega. Quando
   * falha, diz o motivo que o site deu (por exemplo, a chave FCM em falta).
   */
  async function enviarTeste() {
    setATestar(true);
    setTeste(null);
    try {
      const r = await pedir<{ entregue?: boolean }>("/api/cliente/aviso-de-teste", { metodo: "POST" });
      setTeste({
        texto: r.entregue
          ? "Enviado e entregue. O telemóvel deve tocar dentro de segundos."
          : "Enviado. O serviço de avisos ainda não confirmou a entrega: se o telemóvel não tocar dentro de um minuto, tente outra vez.",
        tom: "bom",
      });
    } catch (e) {
      setTeste({ texto: mensagemDe(e, "Não foi possível enviar o aviso."), tom: "mau" });
    } finally {
      setATestar(false);
    }
  }

  async function apagarConta() {
    setApagando(true);
    setErroAoApagar(null);
    try {
      await pedir("/api/users/me", { metodo: "DELETE", corpo: { confirmacao: "ELIMINAR" } });
      setAApagar(0);
      await sair();
    } catch (e) {
      setErroAoApagar(mensagemDe(e, "Não foi possível apagar a conta."));
    } finally {
      setApagando(false);
    }
  }


  const nome = conta?.name?.trim() || null;
  const iniciais = (nome ?? email ?? "?")
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  return (
    <Ecra>
      <VersaoNova />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: CORES.marcaSuave, alignItems: "center", justifyContent: "center" }}>
          <Text titulo style={{ color: CORES.marca, fontSize: 19, fontWeight: "700" }}>
            {iniciais}
          </Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text titulo style={{ color: CORES.tinta, fontSize: 18, fontWeight: "600" }} numberOfLines={1}>
            {nome ?? "A sua conta"}
          </Text>
          <Text style={{ color: CORES.suave, fontSize: 13 }} numberOfLines={1}>
            {email ? mascararEmail(email) : ""}
          </Text>
          <Text style={{ color: CORES.suave, fontSize: 12.5 }}>{entrada === "google" ? "Entrou com o Google" : entrada === "palavra-passe" ? "Entrou com o email e a palavra-passe" : "Entrou com a ligação por email"}</Text>
        </View>
      </View>

      {mensagem ? <Aviso texto={mensagem.texto} tom={mensagem.tom} /> : null}

      <OsMeusPedidos comConta />

      {conta ? (
        <>
          <Grupo titulo="Os seus dados">
            <View style={{ gap: 12, paddingVertical: 10 }}>
              <Campo rotulo="Nome" valor={f.name ?? ""} aoMudar={campo("name")} autoComplete="name" />
              <Campo rotulo="Telemóvel" valor={f.phone ?? ""} aoMudar={campo("phone")} keyboardType="phone-pad" autoComplete="tel" />
              <Campo rotulo="Morada habitual" valor={f.addressLine ?? ""} aoMudar={campo("addressLine")} autoComplete="street-address" />
            </View>
          </Grupo>
          <Grupo titulo="Faturação">
            <View style={{ gap: 12, paddingVertical: 10 }}>
              <Campo rotulo="Nome ou empresa" valor={f.billingName ?? ""} aoMudar={campo("billingName")} />
              <Campo rotulo="NIF para a fatura" valor={f.billingNif ?? ""} aoMudar={(v) => campo("billingNif")(v.replace(/[^\d]/g, "").slice(0, 9))} keyboardType="number-pad" />
              <Campo rotulo="Morada de faturação" valor={f.billingAddress ?? ""} aoMudar={campo("billingAddress")} />
              <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Campo rotulo="Código postal" valor={f.billingPostalCode ?? ""} aoMudar={campo("billingPostalCode")} />
                </View>
                <View style={{ flex: 1 }}>
                  <Campo rotulo="Localidade" valor={f.billingCity ?? ""} aoMudar={campo("billingCity")} />
                </View>
              </View>
            </View>
          </Grupo>
          <Botao titulo="Guardar" tipo="secundario" ocupado={guardando} aoCarregar={() => void guardar()} />

          <Grupo titulo="Notificações">
            {avisos !== null ? <Interruptor titulo="Avisos no telemóvel" ligado={avisos} aoMudar={(v) => void mudarAvisos(v)} /> : null}
            <Interruptor titulo="Email quando o estado muda" ligado={comoBool(conta.notifOrderStatus)} aoMudar={(v) => void mudarNotificacao("notifOrderStatus", v)} />
            <Interruptor titulo="Resumo semanal por email" ligado={comoBool(conta.notifWeeklyDigest)} aoMudar={(v) => void mudarNotificacao("notifWeeklyDigest", v)} ultima />
          </Grupo>
          {avisoDosAvisos ? <Aviso texto={avisoDosAvisos} tom="mau" /> : null}
          {avisos ? <Botao titulo="Enviar um aviso de teste" tipo="secundario" ocupado={aTestar} aoCarregar={() => void enviarTeste()} /> : null}
          {teste ? <Aviso texto={teste.texto} tom={teste.tom} /> : null}
        </>
      ) : mensagem?.tom === "mau" ? null : (
        <ContornosDaConta />
      )}

      {carteira ? (
        <Grupo titulo="A minha carteira">
          <View style={{ paddingVertical: 10, gap: 8 }}>
            {(carteira.linhas ?? []).map((l, i) => (
              <View key={i} style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
                <Text style={{ flex: 1, color: CORES.suave, fontSize: 13.5 }}>{l.rotulo}</Text>
                <Text style={{ color: CORES.tinta, fontSize: 13.5, fontWeight: "600" }}>{l.texto}</Text>
              </View>
            ))}
            {carteira.total ? (
              <Text titulo style={{ color: CORES.tinta, fontSize: 16, fontWeight: "700" }}>
                {[carteira.rotuloDoTotal, carteira.total].filter(Boolean).join(": ")}
              </Text>
            ) : null}
          </View>
        </Grupo>
      ) : null}

      <LinhasDaAjuda />

      {/* Só «Sair», e «Apagar a conta» pequeno por baixo, com duas confirmações (dono, 30-10-2026). */}
      <Grupo titulo="Conta">
        {/* d231: entrar com a impressão digital ou o rosto. */}
        <InterruptorDaBiometria />
        <PalavraPasseDaConta />
        <Linha icone="log-out-outline" titulo="Sair" texto="Os pedidos ficam na conta" aoCarregar={() => void sair()} ultima />
      </Grupo>
      <Pressable onPress={() => setAApagar(1)} accessibilityRole="button" style={{ alignSelf: "center", paddingVertical: 8, paddingHorizontal: 12 }}>
        <Text style={{ color: CORES.suave, fontSize: 13, textDecorationLine: "underline" }}>Apagar a conta</Text>
      </Pressable>

      <Rodape />

      <Confirmacao
        visivel={aApagar === 1}
        titulo="Quer mesmo apagar a conta?"
        texto="Os seus pedidos ficam guardados até ao fim do prazo legal e deixa de os ver aqui."
        confirmar="Continuar"
        perigo
        aoConfirmar={() => setAApagar(2)}
        aoVoltar={() => setAApagar(0)}
      />
      <Confirmacao
        visivel={aApagar === 2}
        titulo="Tem a certeza?"
        texto="A conta é apagada de vez e não dá para desfazer."
        confirmar="Apagar de vez"
        perigo
        ocupado={apagando}
        erro={erroAoApagar}
        aoConfirmar={() => void apagarConta()}
        aoVoltar={() => setAApagar(0)}
      />
    </Ecra>
  );
}

export default function Perfil() {
  const { ligado } = useSessao();
  return ligado ? <ComConta /> : <SemConta />;
}
