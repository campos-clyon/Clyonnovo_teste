import { NextRequest, NextResponse } from "next/server";
import * as bcrypt from "bcryptjs";
import * as jose from "jose";

import { getColaboradorByNome, getDb } from "@/lib/db";
import { COOKIE_SESSAO_ADMIN, DURACAO_SESSAO_ADMIN_SEGUNDOS, getColaboradorSecretKey } from "@/lib/colaborador-auth";
import { paginaInicialDoPapel, type PapelDoPainel } from "@/lib/papel-do-painel";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { limitarPorConta } from "@/lib/limite-rota-publica";
import { contaActiva } from "@/lib/conta-do-painel";
import { localDosCabecalhos, navegadorESistema } from "@/lib/sessoes-do-backoffice";
import { registarEntrada } from "@/lib/sessoes-do-backoffice-na-base";
import { contaTemCodigo } from "@/lib/codigo-de-entrada-na-base";

const BCRYPT_HASH_REGEX = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;

// Mensagem genérica para não revelar se o nome existe na base de dados.
const CREDENCIAIS_INVALIDAS = "Nome ou palavra-passe incorretos.";

/*
 * FORÇA BRUTA — DUAS CHAVES, E NUM SÍTIO PARTILHADO.
 *
 * Era um Map em memória, só por IP. Em serverless cada instância tem a sua
 * memória: dez instâncias quentes eram dez contadores, e cada instância nova
 * começava do zero. E só por IP não trava quem tenta a MESMA conta a partir
 * de muitas máquinas, que é exactamente como se ataca a conta de alguém.
 *
 * Agora é o `checkRateLimit` (Redis da Upstash, igual para todas as
 * instâncias), com duas chaves: por máquina, e por conta. Contam-se todas as
 * tentativas, certas ou erradas — quem entra à primeira gasta uma.
 */
const JANELA_SEGUNDOS = 15 * 60;
const TENTATIVAS_POR_IP = 10;
const TENTATIVAS_POR_CONTA = 5;
const TENTATIVAS_POR_CONTA_DE_TODAS_AS_MAQUINAS = 50;

/*
 * UM HASH A FINGIR — d184, 01-12-2026. Sem conta, a resposta saía sem bcrypt
 * e a demora dizia que nomes existem. Agora os dois caminhos gastam o mesmo.
 */
let hashAFingir: Promise<string> | null = null;
async function compararAFingir(senha: string): Promise<void> {
  hashAFingir ??= bcrypt.hash("clyon-sem-conta-" + Date.now(), 10);
  await bcrypt.compare(senha, await hashAFingir).catch(() => false);
}

/*
 * QUANTO DURA A SESSÃO — d184, 01-12-2026. Era 8 h, ou 30 DIAS com «manter
 * sessão». Agora: 8 h, ou 12 h com «manter sessão» — e enquanto uma janela do
 * backoffice estiver aberta, o batimento renova-a (`renovarSeFaltaPouco`),
 * por isso ninguém sai a meio do dia. Fechado mais de 12 h (de um dia para o
 * outro), entra-se outra vez.
 */
const DURACAO_COM_MANTER_SESSAO_SEGUNDOS = 12 * 60 * 60;

function demasiadasTentativas() {
  return NextResponse.json(
    { error: "Demasiadas tentativas. Tente novamente dentro de alguns minutos." },
    { status: 429, headers: { "Retry-After": String(JANELA_SEGUNDOS) } },
  );
}

export async function POST(req: NextRequest) {
  const porIp = await checkRateLimit(
    `colaborador-login-ip:${getClientIp(req)}`,
    TENTATIVAS_POR_IP,
    JANELA_SEGUNDOS,
  );
  if (!porIp.allowed) return demasiadasTentativas();

  try {
    const { nome, senha, rememberMe } = await req.json();
    const nomeNormalizado = typeof nome === "string" ? nome.trim().toUpperCase() : "";
    const senhaNormalizada = typeof senha === "string" ? senha : "";
    const manterSessao = rememberMe === true;

    if (!nomeNormalizado || !senhaNormalizada) {
      return NextResponse.json({ error: "Nome e senha são obrigatórios" }, { status: 400 });
    }

    // Por conta: vale para nomes que existem e para os que não existem, e por
    // isso não diz a ninguém quais são os verdadeiros.
    //
    // d184 (01-12-2026): POR CONTA E POR MÁQUINA. Só por conta, cinco
    // tentativas de qualquer pessoa trancavam a entrada do administrador (ou de
    // um assistente) durante 15 minutos. O tecto apertado é por conta+IP; o da
    // conta sozinha fica largo, só contra quem tenta de muitas máquinas.
    const porConta = await limitarPorConta(
      "colaborador-login-conta",
      `${nomeNormalizado}|${getClientIp(req)}`,
      TENTATIVAS_POR_CONTA,
      JANELA_SEGUNDOS,
    );
    if (porConta.erro) return demasiadasTentativas();
    const porContaDeTodasAsMaquinas = await limitarPorConta(
      "colaborador-login-conta-todas",
      nomeNormalizado,
      TENTATIVAS_POR_CONTA_DE_TODAS_AS_MAQUINAS,
      JANELA_SEGUNDOS,
    );
    if (porContaDeTodasAsMaquinas.erro) return demasiadasTentativas();

    const db = await getDb();
    if (!db) {
      console.error("[Colaborador Login] DATABASE_URL not configured");
      return NextResponse.json(
        { error: "Área interna indisponível. Verifique a configuração da base de dados." },
        { status: 503 },
      );
    }

    // O segredo verifica-se ANTES de comparar a palavra-passe, e não no fim
    // quando se assina o token.
    //
    // Estava a ser usado só no fim, e o resultado era o pior diagnóstico
    // possível: num ambiente sem JWT_SECRET — um preview onde a variável não
    // foi copiada, por exemplo — a palavra-passe certa passava a comparação e
    // rebentava a seguir, devolvendo "Erro interno do servidor". Quem estava a
    // entrar concluía, com toda a razão, que a palavra-passe não funcionava.
    if (!process.env.JWT_SECRET) {
      console.error("[Colaborador Login] JWT_SECRET não está definido neste ambiente");
      return NextResponse.json(
        {
          error:
            "Área interna mal configurada: falta o JWT_SECRET neste ambiente. " +
            "A palavra-passe não é o problema.",
        },
        { status: 503 },
      );
    }

    const colaborador = await getColaboradorByNome(nomeNormalizado);
    if (!colaborador) {
      await compararAFingir(senhaNormalizada);
      return NextResponse.json({ error: CREDENCIAIS_INVALIDAS }, { status: 401 });
    }

    if (!colaborador.senha || !BCRYPT_HASH_REGEX.test(colaborador.senha)) {
      // Só o id: o nome é a credencial de entrada deste painel, e escrevê-lo
      // nos registos é dar metade do par a quem os leia.
      console.error("[Colaborador Login] hash de palavra-passe inválido", {
        colaboradorId: colaborador.id,
      });
      return NextResponse.json(
        { error: "As credenciais deste colaborador precisam de ser repostas." },
        { status: 500 },
      );
    }

    let senhaValida = false;
    try {
      senhaValida = await bcrypt.compare(senhaNormalizada, colaborador.senha);
    } catch (error) {
      console.error("[Colaborador Login] Password compare failed", error);
      return NextResponse.json(
        { error: "As credenciais deste colaborador precisam de ser repostas." },
        { status: 500 },
      );
    }

    if (!senhaValida) {
      return NextResponse.json({ error: CREDENCIAIS_INVALIDAS }, { status: 401 });
    }

    /*
     * A CONTA COM CÓDIGO JÁ NÃO ENTRA POR AQUI — d75, 20-11-2026.
     *
     * Esta porta fica só para a transição: enquanto uma conta não tem código,
     * entra com utilizador e palavra-passe. Assim que o administrador lhe dá
     * um, a palavra-passe deixa de servir — e a resposta é a mesma de uma
     * palavra-passe errada, para não dizer nada a quem a tenha apanhado. Se a
     * base não souber responder, fecha-se.
     */
    let temCodigo: boolean;
    try {
      temCodigo = await contaTemCodigo(colaborador.id);
    } catch (e) {
      console.error("[Colaborador Login] não consegui ver o código da conta:", e instanceof Error ? e.message : e);
      return NextResponse.json(
        { error: "Não foi possível entrar agora. Tente daqui a instantes." },
        { status: 503 },
      );
    }
    if (temCodigo) {
      return NextResponse.json({ error: CREDENCIAIS_INVALIDAS }, { status: 401 });
    }

    // Dois papéis entram: o administrador e o assistente.
    //
    // Aceita-se `funcao === "admin"` além de `isAdmin === 1` porque houve
    // contas gravadas só com a função, com isAdmin a 0; o token normaliza para
    // 1. Sem isto, um administrador antigo ficava fechado fora do painel.
    //
    // O assistente é `funcao === "assistente"` com a conta activa. As funções
    // de motorista e ajudante deixaram de existir: as contas continuam na
    // tabela — não se apagam registos de pessoas que trabalharam connosco —
    // mas não têm para onde entrar.
    const eAdministrador = colaborador.isAdmin === 1 || colaborador.funcao === "admin";
    const eAssistente = !eAdministrador && colaborador.funcao === "assistente";
    if (!eAdministrador && !eAssistente) {
      return NextResponse.json(
        { error: "Esta conta não tem acesso ao backoffice." },
        { status: 403 },
      );
    }
    if (eAssistente && Number(colaborador.active) !== 1) {
      // A palavra-passe conferiu, portanto não se está a revelar nada a um
      // estranho: é a própria pessoa a saber que a conta foi fechada.
      return NextResponse.json(
        { error: "Esta conta de assistente está desactivada. Fale com a administração." },
        { status: 403 },
      );
    }
    /*
     * O administrador desactivado também fica à porta. As rotas passaram a
     * confirmá-lo na base em cada chamada (`conta-do-painel.ts`); deixá-lo
     * entrar aqui era dar-lhe um painel onde todos os botões respondem 401.
     * Só um `active = 0` escrito conta — é o mesmo critério das rotas.
     */
    if (eAdministrador && !contaActiva(colaborador)) {
      return NextResponse.json(
        { error: "Esta conta de administrador está desactivada." },
        { status: 403 },
      );
    }

    const papel: PapelDoPainel = eAdministrador ? "admin" : "assistente";
    const isAdmin = eAdministrador ? 1 : 0;

    /*
     * `setIssuedAt`: a hora a que o token nasceu vai lá dentro. É o que deixa
     * as rotas recusarem os tokens emitidos ANTES de uma troca de
     * palavra-passe — ver `tokenAnteriorATrocaDeSenha`.
     */
    const duracaoSegundos = manterSessao ? DURACAO_COM_MANTER_SESSAO_SEGUNDOS : DURACAO_SESSAO_ADMIN_SEGUNDOS;
    const token = await new jose.SignJWT({
      id: colaborador.id,
      nome: colaborador.nome,
      isAdmin,
      papel,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime(`${duracaoSegundos}s`)
      .sign(getColaboradorSecretKey());

    /*
     * O REGISTO DE ENTRADAS — 27-10-2026 (decisão d15): quem entrou, quando
     * e de onde (cidade e país aproximados; o IP não se guarda). Uma falha
     * aqui não impede ninguém de entrar.
     */
    try {
      await registarEntrada({
        colaboradorId: colaborador.id,
        nome: String(colaborador.nome ?? ""),
        papel,
        ...navegadorESistema(req.headers.get("user-agent")),
        ...localDosCabecalhos(req.headers),
      });
    } catch (e) {
      console.error("[Colaborador Login] registo de entrada:", e instanceof Error ? e.message : e);
    }

    const resposta = NextResponse.json({
      token,
      colaborador: {
        id: colaborador.id,
        nome: colaborador.nome,
        isAdmin,
        papel,
      },
      // Onde o browser deve cair: o painel do administrador ou o do assistente.
      paginaInicial: paginaInicialDoPapel(papel),
    });

    // O mesmo token, agora também onde o servidor o vê. httpOnly para que
    // nenhum script da página lhe toque; sameSite lax para sobreviver a vir
    // de um link externo sem servir para pedidos cruzados.
    resposta.cookies.set(COOKIE_SESSAO_ADMIN, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: duracaoSegundos,
    });

    return resposta;
  } catch (error) {
    console.error("[Colaborador Login]", error);
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 });
  }
}
