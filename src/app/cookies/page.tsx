import type { Metadata } from "next";
import Link from "next/link";

import { BUSINESS_EMAIL, BUSINESS_NAME, SITE_URL } from "@/lib/seo-data";

export const metadata: Metadata = {
  title: "Política de Cookies — Recolha de Móveis em Lisboa",
  // Até 155 caracteres, o essencial primeiro e sem frases cortadas: o
  // Google mostra uns 155 e corta o resto a meio (29-09-2026).
  description:
    "Política de cookies do site da CLYON: que cookies usa, para que servem e como gerir as suas preferências.",
  alternates: { canonical: `${SITE_URL}/cookies` },
  robots: { index: true, follow: true },
};

/*
 * A lista real, lida do código e não de um modelo.
 *
 * A tabela anterior listava um `cookie_consent` de 12 meses e um `session_id`
 * que não existem em lado nenhum, e não mencionava nenhum dos cinco cookies
 * que o site escreve de facto. Uma política de cookies que descreve cookies
 * imaginários é pior do que não a ter: dá a quem a lê — e a quem a fiscaliza —
 * a certeza de que ninguém a verificou.
 *
 * Quem mexer nos cookies do site tem de vir aqui a seguir.
 */
const COOKIE_TABLE = [
  {
    name: "clyon_cookie_consent",
    type: "Necessário",
    provider: "clyon.pt",
    purpose:
      "Guarda a sua escolha no aviso de cookies (aceitar, recusar ou personalizar), para não voltarmos a perguntar.",
    duration: "180 dias",
  },
  {
    name: "clyon_cookie_preferences",
    type: "Necessário",
    provider: "clyon.pt (no dispositivo)",
    purpose:
      "Guarda que categorias aceitou. Fica no armazenamento local do navegador, não é enviado para o servidor.",
    duration: "Até limpar o navegador",
  },
  {
    name: "next-auth.session-token",
    type: "Necessário",
    provider: "clyon.pt",
    purpose:
      "Mantém a sessão de quem entrou na conta de cliente. É httpOnly — o JavaScript da página não lhe acede.",
    duration: "30 dias",
  },
  {
    name: "next-auth.csrf-token / callback-url",
    type: "Necessário",
    provider: "clyon.pt",
    purpose:
      "Protegem o processo de entrada contra pedidos forjados e guardam para onde voltar depois de entrar.",
    duration: "Sessão",
  },
  {
    name: "clyon_profissional",
    type: "Necessário",
    provider: "clyon.pt",
    purpose:
      "Mantém a sessão de um parceiro no painel dele. httpOnly.",
    duration: "30 dias",
  },
  {
    name: "clyon_admin",
    type: "Necessário",
    provider: "clyon.pt",
    purpose:
      "Mantém a sessão de quem trabalha no backoffice da CLYON. httpOnly.",
    duration: "8 horas, ou 30 dias se pedir para manter a sessão",
  },
  {
    name: "clyon_mvp_chave / clyon_mvp",
    type: "Necessário",
    provider: "clyon.pt",
    purpose:
      "Dão acesso à área da plataforma que ainda está em testes fechados. Só existem para quem recebeu a chave.",
    duration: "30 dias",
  },
  {
    name: "_ga, _ga_*",
    type: "Analítica",
    provider: "Google Analytics",
    purpose:
      "Análise agregada de tráfego, páginas mais visitadas e origem dos visitantes. Só é guardado se aceitar a analítica; sem isso, o Google Analytics funciona sem cookies e recebe apenas sinais sem cookies e sem identificadores de anúncios (como qualquer pedido na internet, levam o endereço IP e o tipo de navegador).",
    duration: "24 meses",
  },
  {
    name: "Vercel Analytics e Speed Insights",
    type: "Analítica",
    provider: "Vercel",
    purpose:
      "Contagem de visitas e tempo de carregamento das páginas. Não usam cookies e os dados vão para o nosso próprio domínio. A contagem de visitas é anónima e corre sempre; o tempo de carregamento só se mede se aceitar a analítica.",
    duration: "Não aplicável",
  },
  {
    name: "_gcl_au",
    type: "Marketing",
    provider: "Google Ads",
    purpose:
      "Medição das campanhas e remarketing (anúncios da CLYON a quem já visitou o site, em Portugal e nos países onde vivem portugueses). Só é guardado se aceitar os cookies de marketing, e só então há remarketing; sem isso, o Google Ads funciona sem cookies e recebe apenas sinais sem cookies e sem identificadores de anúncios (como qualquer pedido na internet, levam o endereço IP e o tipo de navegador), para medir as campanhas de forma agregada.",
    duration: "90 dias",
  },
];


export default function CookiesPage() {
  return (
    <div className="min-h-screen bg-white">
      {/* ── Hero ── */}
      <section className="sob-o-menu relative overflow-hidden bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,0.16),transparent_24%),linear-gradient(135deg,#ecfeff_0%,#ffffff_42%,#f8fafc_100%)]">
        <div className="mx-auto max-w-5xl px-4 pb-14 pt-24 sm:px-6 lg:px-8 lg:pb-16">
          <h1 className="max-w-4xl text-[2.4rem] font-bold leading-[1.05] tracking-tight text-slate-950 sm:text-[3.6rem]">
            Política de Cookies
          </h1>
          <p className="mt-5 max-w-3xl text-base leading-8 text-slate-600">
            Esta página explica o que o site {BUSINESS_NAME} guarda no seu dispositivo, para que
            serve cada coisa, e como pode mudar de ideias. A lista mais abaixo é a real — o que não
            estiver lá, não pomos.
          </p>
          <p className="mt-3 text-sm text-slate-500">
            Última atualização: 1 de dezembro de 2026.
          </p>
        </div>
      </section>

      {/* ── Corpo ── */}
      <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="space-y-6">
          <PolicySection
            title="O que são cookies?"
            body={
              <>
                Cookies são pequenos ficheiros de texto que os sites guardam no seu dispositivo
                (computador, tablet ou telemóvel) quando visita uma página. Servem para memorizar
                preferências, manter sessões abertas, medir a utilização do site e, em alguns casos,
                mostrar publicidade relevante. No site clyon.pt usamos apenas os cookies estritamente
                necessários e os que o utilizador aceite expressamente.
              </>
            }
          />

          <PolicySection
            title="1. Cookies necessários"
            body={
              <>
                São indispensáveis para o funcionamento básico do site. Sem eles, funcionalidades
                como o simulador de orçamento, o login de colaboradores ou a memorização das suas
                preferências de consentimento deixam de funcionar. Não podem ser desactivados no
                painel de preferências.
                <br />
                <br />
                <strong>Exemplos de utilização na CLYON:</strong>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  <li>Guardar as respostas ao simulador de recolha de móveis enquanto o preenche.</li>
                  <li>Manter sessão ativa na área de cliente ou de colaborador.</li>
                  <li>Registar a sua escolha no banner de cookies para não voltar a aparecer.</li>
                </ul>
              </>
            }
          />

          <PolicySection
            title="2. Cookies de analítica"
            body={
              <>
                Utilizamos ferramentas de análise (nomeadamente Google Analytics) para perceber como
                os visitantes usam o site: páginas mais visitadas, tempo médio de permanência, taxa
                de conclusão do simulador de orçamento, origem do tráfego (pesquisa, redes sociais,
                referências). Os dados são agregados e anónimos — não identificam o utilizador
                individualmente. Só são ativados com o seu consentimento explícito.
                <br />
                <br />
                Estes dados ajudam-nos a melhorar a página de{" "}
                <Link href="/recolha-de-moveis" className="text-acao hover:underline">
                  recolha de móveis em Lisboa
                </Link>
                , os fluxos de{" "}
                <Link href="/esvaziamento-de-casas" className="text-acao hover:underline">
                  esvaziamento de casa
                </Link>{" "}
                e o simulador de orçamento.
              </>
            }
          />

          <PolicySection
            title="3. Cookies de marketing"
            body={
              <>
                {/* d185 (Jurídico, 01-12-2026): o que corre de facto — só o Google Ads; não há pixel
                    do Facebook nem do Instagram. O remarketing é da d30 (30-11-2026). */}
                Servem para medir as campanhas do Google Ads e para o remarketing: mostrar anúncios
                da CLYON, no Google, a quem já visitou o site, em Portugal e nos países onde vivem
                portugueses. Só são ativados com o seu consentimento explícito; sem ele, não há
                remarketing nem anúncios personalizados. Não usamos cookies do Facebook nem do
                Instagram.
              </>
            }
          />

          <PolicySection
            title="4. Cookies de terceiros"
            body={
              <>
                Alguns serviços integrados no site definem os seus próprios cookies:
                <ul className="mt-3 list-disc space-y-1 pl-5">
                  <li>
                    <strong>Google Analytics</strong> — análise de tráfego (categoria: analítica).
                  </li>
                  <li>
                    <strong>Google Maps</strong> — mostrar mapas nas páginas de cidade (categoria:
                    necessário / funcional).
                  </li>
                  <li>
                    <strong>WhatsApp</strong> — botão de contacto direto (categoria: necessário).
                  </li>
                  <li>
                    <strong>Vercel</strong> — plataforma de alojamento e desempenho (categoria:
                    necessário).
                  </li>
                </ul>
                Estes serviços têm as suas próprias políticas de privacidade — consulte-as se
                pretender mais detalhes.
              </>
            }
          />

          {/* Tabela detalhada */}
          <section className="rounded-[28px] border border-cyan-100 bg-white p-7 shadow-[0_20px_50px_-38px_rgba(14,116,144,0.16)]">
            <h2 className="text-2xl font-bold text-slate-950">
              5. Cookies utilizados no site clyon.pt
            </h2>
            <p className="mt-3 text-sm text-slate-500">
              Lista detalhada dos principais cookies em uso. Cookies auxiliares de bibliotecas podem
              variar por sessão.
            </p>
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th className="p-3 font-semibold text-slate-700">Nome</th>
                    <th className="p-3 font-semibold text-slate-700">Tipo</th>
                    <th className="p-3 font-semibold text-slate-700">Fornecedor</th>
                    <th className="p-3 font-semibold text-slate-700">Finalidade</th>
                    <th className="p-3 font-semibold text-slate-700">Duração</th>
                  </tr>
                </thead>
                <tbody>
                  {COOKIE_TABLE.map((row) => (
                    <tr
                      key={row.name}
                      className="border-b border-slate-100 last:border-none"
                    >
                      <td className="p-3 font-mono text-xs text-slate-800">{row.name}</td>
                      <td className="p-3 text-slate-600">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                            row.type === "Necessário"
                              ? "bg-cyan-50 text-acao"
                              : row.type === "Analítica"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-violet-50 text-violet-700"
                          }`}
                        >
                          {row.type}
                        </span>
                      </td>
                      <td className="p-3 text-slate-600">{row.provider}</td>
                      <td className="p-3 text-slate-600">{row.purpose}</td>
                      <td className="p-3 text-slate-600">{row.duration}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <PolicySection
            title="6. Como gerir as suas preferências"
            body={
              <>
                À entrada do site é apresentado um banner onde pode:
                <ul className="mt-3 list-disc space-y-1 pl-5">
                  <li>
                    <strong>Aceitar todos</strong> — permite necessários, analítica e marketing.
                  </li>
                  <li>
                    <strong>Recusar opcionais</strong> — só ficam ativos os necessários.
                  </li>
                  <li>
                    <strong>Personalizar</strong> — escolhe categoria a categoria.
                  </li>
                </ul>
                <br />
                Pode alterar as suas escolhas em qualquer momento através do botão{" "}
                <strong>&ldquo;Gerir cookies&rdquo;</strong> disponível no rodapé do site.
                <br />
                <br />
                Adicionalmente, todos os browsers permitem bloquear cookies nas suas próprias
                configurações. Ter em conta que bloquear cookies necessários pode impedir o
                funcionamento correto do site.
              </>
            }
          />

          <PolicySection
            title="7. Alterações a esta política"
            body={
              <>
                Podemos atualizar esta política sempre que houver mudanças na tecnologia usada, nos
                fornecedores ou na legislação aplicável. Publicaremos sempre a versão em vigor
                nesta página com a data da última atualização. Recomendamos consulta periódica.
              </>
            }
          />

          <PolicySection
            title="8. Contacto e reclamações"
            body={
              <>
                Para dúvidas ou reclamações sobre esta política envie email para{" "}
                <strong>{BUSINESS_EMAIL}</strong>.
                <br />
                <br />
                Também pode consultar a nossa{" "}
                <Link href="/privacidade" className="text-acao hover:underline">
                  Política de Privacidade
                </Link>{" "}
                completa ou apresentar reclamação junto da{" "}
                <a
                  href="https://www.cnpd.pt"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-acao hover:underline"
                >
                  Comissão Nacional de Proteção de Dados (CNPD)
                </a>.
              </>
            }
          />
        </div>
      </section>
    </div>
  );
}

function PolicySection({ title, body }: { title: string; body: React.ReactNode }) {
  return (
    <section className="rounded-[28px] border border-cyan-100 bg-white p-7 shadow-[0_20px_50px_-38px_rgba(14,116,144,0.16)]">
      <h2 className="text-2xl font-bold text-slate-950">{title}</h2>
      <div className="mt-4 text-base leading-8 text-slate-600">{body}</div>
    </section>
  );
}
