/**
 * QUANDO O CONTEÚDO DE CADA PÁGINA MUDOU — escrito à mão. (28-10-2026, d1.)
 *
 * É o `lastmod` do sitemap. Até aqui vinha do histórico do git, por GRUPOS de
 * páginas (conteudo-datas.generated.ts): mexer no modelo das páginas de cidade
 * — um botão, uma importação — punha 145 endereços com a mesma data, e uma
 * análise de fora leu isso como o que é: um carimbo, e não uma data. Um
 * `lastmod` que não é verdade ensina o Google a ignorá-lo em todo o sitemap.
 *
 * A regra agora:
 *   · os artigos do blog levam a data deles (`publishDate`/`updatedDate`);
 *   · os perfis dos profissionais, a última mudança na base;
 *   · as páginas desta lista, a data em que o TEXTO delas mudou (não um
 *     botão, não o menu, não o rodapé);
 *   · as outras — as de cidade, as de mudanças por cidade, as regiões e as
 *     que não estão aqui — não levam `lastmod`. Sem data verdadeira, nenhuma.
 *
 * Nunca a data do build nem a do git: a Vercel clona sem o histórico, e a do
 * build muda a cada envio. QUEM MUDAR O TEXTO DE UMA PÁGINA, MUDA A DATA DELA
 * AQUI (AAAA-MM-DD, hora de Lisboa).
 */
export const ACTUALIZADO_EM: Record<string, string> = {
  // 05-12-2026 (d220): o prazo das propostas passou a «menos de 2 horas» no texto destas páginas.
  // 05-12-2026 (d220): o prazo das propostas passou a «menos de 2 horas» no texto destas páginas.
  // 03-12-2026 (d196, SEO das mudanças): títulos e descrições das mudanças sem o valor no título, guia próprio
  // nas 8 cidades principais e um parágrafo nas outras, /mudancas-baratas nova, o hub com FAQ novas e a
  // página inicial com as mudanças por zona.
  // 06-12-2026 (d243): «quanto custa» — o preço por hora e o mínimo no topo, o que muda o preço e como funciona.
  "/mudancas-baratas": "2026-12-06",
  "/mudancas/lisboa": "2026-12-03",
  "/mudancas/alcochete": "2026-12-03",
  "/mudancas/barreiro": "2026-12-03",
  "/mudancas/montijo": "2026-12-03",
  "/mudancas/sintra": "2026-12-03",
  "/mudancas/oeiras": "2026-12-03",
  "/mudancas/carnaxide": "2026-12-03",
  "/mudancas/palmela": "2026-12-03",
  "/mudancas/odivelas": "2026-12-03",
  "/mudancas/lumiar": "2026-12-03",
  "/mudancas/sesimbra": "2026-12-03",
  "/mudancas/setubal": "2026-12-03",
  "/mudancas/cascais": "2026-12-03",
  "/mudancas/benfica": "2026-12-03",
  "/mudancas/alvalade": "2026-12-03",
  "/mudancas/loures": "2026-12-03",
  "/mudancas/monte-abraao": "2026-12-03",
  "/mudancas/queluz": "2026-12-03",
  "/mudancas/moita": "2026-12-03",
  // 02-12-2026 (d192): o mínimo das mudanças à hora passa de 3 para 2 horas (e o mínimo da referência em euros) —
  // /mudancas, /precos/mudancas e as páginas de tipo de mudança.
  // 01-12-2026 (d185): Termos (§10 do entulho, validade da proposta, SILiAmb, «aprovados», 16/12), Privacidade e
  // Cookies (formulários, origens, prazos, remarketing), avaliações sem o número fixo, 200 km, FAQ da validade,
  // /empresas, /sobre-nos, /contactos, /trabalhos, /regioes, montagem sem «No fim», /mudancas (pela tabela da montagem).
  // 01-12-2026 (d177): os títulos dos móveis com um só padrão («desde 73,80 € c/ IVA»), «Lisboa» no título de
  // /recolha-de-moveis, a Câmara grátis no de /recolha-monos-lisboa, os títulos das mudanças com o com IVA, a descrição
  // e o H1 de /pequenas-mudancas.
  // 29-11-2026 (d158): nas mudanças, os km da tarifa de cada parceiro passam a ser «km incluídos» (ida e volta).
  // 27-11-2026 (d9, d13, d15): os passos do «como funciona» em «você» e o «recebe» do parceiro, /quero-ser-parceiro
  // com «parceiro», o aviso da zona e o redirect de /profissionais; os títulos de recolha de móveis com o IVA ao lado.
  // 26-11-2026 (d4): as páginas públicas passam a tratar por «você» (Descreva, Receba, Escolha, Peça); o texto de cada uma mudou.
  // 23-11-2026 (d96): /mudancas com o parágrafo das cidades e uma linha própria em cada cartão.
  // 23-11-2026 (d7): o cartão do guia «Quanto custa uma mudança» em /mudancas lê a lista de parceiros, como o resto da página.
  // 17-11-2026 (d62/d63, acertos): o cartão das mudanças em /contactos com o com IVA da mesma etiqueta (49,20 €/h).
  // 17-11-2026 (d63): os monos desde 60 € + IVA (a recolha mínima), o esvaziamento de casa desde 260 € + IVA
  // (o T0/T1) e o mínimo da mudança dito com as pessoas (120 € com 2, 165 € com 3) — nas páginas que os mostram.
  // 16-11-2026 (d60): os preços que pagam a saída — a 1.ª peça grande a 65 €, a recolha mínima de 60 €, os
  // andares por peça grande, o esvaziamento T2–T4 e a moradia, e as mudanças na referência (40 €/h com 2
  // pessoas, 55 €/h com 3, 15 km incluídos) — nas páginas que os mostram.
  // 16-11-2026 (d51): o IVA pelo regime do parceiro (NA_PROPOSTA_COM_IVA) na inicial, nos contactos,
  // no «Como funciona» e na ajuda dos parceiros; as mudanças com o preço por hora combinado antes; a
  // versão do esvaziamento da página do anúncio; saíram os testemunhos que não estão no Google.
  // 15-11-2026 (d39): «o parceiro escolhido» em vez de «o parceiro que escolher» — o parceiro é
  // escolhido pelo cliente ou, num orçamento em valor único, pela CLYON.
  // 15-11-2026 (d30): as duas faturas de cada trabalho e «a proposta já é o total a pagar» em vez de
  // «há fatura em todas as vendas» e «o preço já vem com IVA»; /orcamento-recolha-lisboa sem entulho.
  // 04-11-2026 (d7): a recolha mínima dos móveis (40 € + IVA), os exemplos por peça pela tabela
  // (o sofá é uma peça grande) e o entulho a granel ao preço dos sacos (1 m³ = 40 sacos).
  // 03-11-2026 (d6 v2): a recolha de móveis por peça — pequena 15 €, média 30 €, grande 50 € + IVA —
  // em vez de «40 – 120 €», nas páginas que a mostram (os cartões, as frases, as tabelas).
  // As três páginas legais dizem a data no próprio texto («Última atualização»).
  "/termos": "2026-12-01",
  "/privacidade": "2026-12-05", // d228: a Anthropic lê as fotografias e traduz; o Gemini só nos áudios
  "/cookies": "2026-12-01",

  // 29-10-2026: «parceiro» em vez de «profissional» em tudo o que o cliente lê
  // (dono). Antes, 28-10-2026 (d1): as avaliações por fonte, a promessa do prazo e os
  // botões do orçamento mudaram o texto destas páginas.
  // 29-11-2026 (d17): o formulário da inicial diz o «desde» da mudança da lista de parceiros.
  // 30-11-2026 (d169): o comentário de uma cliente, abaixo do desfile de avaliações.
  "/": "2026-12-05",
  // 10-11-2026 (d29): os dados estruturados de /avaliacoes, /trabalhos, /precos e /blog
  // (o que a página diz ao Google sobre si: o caminho, as perguntas, a lista dos artigos).
  "/avaliacoes": "2026-12-05",
  "/faq": "2026-12-05",
  "/sobre-nos": "2026-12-01",
  "/trabalhos": "2026-12-01",
  // 18-11-2026 (d8): o guia novo para quem tem carrinha entra na lista dos artigos.
  // 03-12-2026 (d198): os quatro guias novos das mudanças.
  "/blog": "2026-12-03",
  "/servicos": "2026-12-05",
  // 29-11-2026 (d21): o título e a descrição com o preço e o IVA ao lado.
  "/recolha-de-moveis": "2026-12-06",
  "/recolha-de-sofas": "2026-11-26",
  "/recolha-de-camas": "2026-11-26",
  "/recolha-de-armarios": "2026-11-26",
  // 02-11-2026: liga às secções «recolha gratuita» de Lisboa e de Setúbal.
  "/recolha-gratuita-de-moveis-usados": "2026-12-06",
  "/recolha-de-eletrodomesticos": "2026-12-05",
  "/recolha-de-moveis-urgente": "2026-12-05",
  "/retirar-moveis-velhos": "2026-12-05",
  "/orcamento-recolha-lisboa": "2026-12-05",
  "/como-funciona": "2026-12-05",
  // 31-10-2026 (d1): «Pedidos no mesmo dia custam mais?» passou a responder com NO_MESMO_DIA.
  "/precos": "2026-12-05",
  "/empresas": "2026-12-01",
  // d43: a página nova dos armazéns, escritórios e lojas.
  "/esvaziamento-de-armazens-e-escritorios": "2026-11-15",
  // 31-10-2026: o sem IVA nunca sozinho — cada preço com o com IVA ao lado (antes,
  // 29-10-2026: «parceiro»; e a garagem, o sótão e a cave na tabela do esvaziamento).
  "/precos/esvaziamento-de-casas": "2026-11-17",
  // 03-12-2026 (d198): liga aos guias das horas e do km.
  // 04-12-2026 (d209): o preço novo das mudanças (58/65 €/h, deslocação até 20 km e 1,50 € por km a mais).
  "/precos/mudancas": "2026-12-06",
  "/contactos": "2026-12-05",
  "/servicos/esvaziamento-apartamento": "2026-11-26",
  "/servicos/manutencao-casa": "2026-11-26",
  // 26-11-2026 (d132): a montagem de móveis volta, com a tabela por peça.
  "/servicos/montagem-moveis": "2026-12-01",
  // 30-11-2026 (d169): o comentário de uma cliente, por baixo do primeiro ecrã.
  "/recolha-de-monos": "2026-12-05",
  // 03-11-2026 (d1 v2): os andares sem elevador por m³ na calculadora e nos factores do preço.
  // E no mesmo dia (d4): o saco a 4,00–4,80 € (10 sacos 40–48 €) e os andares por trabalho.
  "/recolha-de-entulho": "2026-12-05",
  "/precos/recolha-de-entulho": "2026-11-15",
  // 04-11-2026 (d7): os móveis com a recolha mínima e o sofá, a cama e o armário como peças grandes.
  // 18-11-2026 (d5): a descrição com o máximo da tabela, 15 a 65 € + IVA, e o com IVA ao lado.
  "/precos/recolha-de-monos-e-moveis": "2026-11-18",
  "/esvaziamento-de-casas": "2026-12-05",
  "/esvaziamento-de-casas-amadora": "2026-11-17",
  // 11-11-2026: as mudanças ao preço de cada parceiro (o «desde» dos parceiros da lista, ou a referência).
  "/mudancas": "2026-12-05",
  "/transporte-de-moveis": "2026-12-03",
  "/pequenas-mudancas": "2026-12-03",
  "/mudancas-de-escritorio": "2026-12-03",
  // 31-10-2026 (d6 de 28-10): o primeiro ecrã, o número da semana, a app CLYON Pro.
  // 04-11-2026: as fotografias da carrinha no formulário (d17) e sem entulho na frase de abertura (d18).
  // 11-11-2026 (d7): a taxa das mudanças pela lista de parceiros, dita ao lado do exemplo.
  // 18-11-2026 (d5): o menu «Soluções» sem a limpeza (serviço futuro).
  // 18-11-2026 (d8): o título e a descrição («Trabalho com carrinha…»), o bloco de Lisboa, Loures e
  // a Linha de Sintra com as ligações por zona, e a linha das mudanças escolhidas (3 horas).
  // 30-11-2026 (d167): o «como recebe» diz que a parte da CLYON se paga na carteira, em «Pagar».
  // 30-11-2026 (d168): o testemunho de um parceiro, por cima do formulário.
  // 04-12-2026 (d58): Setúbal (Palmela e Azeitão) no título, na descrição, no bloco das zonas e no primeiro ecrã; a nota da zona já coberta no formulário.
  "/quero-ser-parceiro": "2026-12-04",
  // 17-11-2026 (d68): a Amora no título, na descrição e no H1 (a página para onde /recolha-moveis-amora vai).
  "/recolha-moveis-seixal": "2026-12-01",
  // 23-11-2026 (d5): o título de Lisboa (móveis) e o do Seixal (monos).
  "/recolha-moveis-lisboa": "2026-12-01",
  // 01-12-2026 (d38): o preço, sem IVA com o com IVA ao lado, e «Pedir propostas» no primeiro ecrã das páginas de cidade.
  "/recolha-moveis-almada": "2026-12-01",
  "/recolha-moveis-setubal": "2026-12-01",
  "/recolha-monos-seixal": "2026-12-01",
  // 23-11-2026 (d96): as 15 páginas de cidade que o Google pôs de lado, com texto, título e descrição próprios.
  "/recolha-monos-odivelas": "2026-12-01",
  "/recolha-monos-sesimbra": "2026-12-01",
  "/recolha-monos-montijo": "2026-12-01",
  "/recolha-monos-carnaxide": "2026-12-01",
  "/recolha-monos-olivais": "2026-12-01",
  "/esvaziamento-casas-almada": "2026-12-01",
  "/esvaziamento-casas-seixal": "2026-12-01",
  "/esvaziamento-casas-oeiras": "2026-12-01",
  "/esvaziamento-casas-barreiro": "2026-12-01",
  "/esvaziamento-casas-queluz": "2026-12-01",
  "/esvaziamento-casas-monte-abraao": "2026-12-01",
  "/esvaziamento-casas-alcochete": "2026-12-01",
  "/esvaziamento-casas-carnaxide": "2026-12-01",
  "/esvaziamento-casas-olivais": "2026-12-01",
  "/recolha-entulho-loures": "2026-12-01",
  // d96: o título e a descrição dos monos em Lisboa e em Cascais (o de móveis em Lisboa já está em cima).
  // 29-11-2026 (d21): o título e a descrição com o preço e o IVA ao lado.
  "/recolha-monos-lisboa": "2026-12-01",
  "/recolha-monos-cascais": "2026-12-01",
  // d96: factos corrigidos que estas páginas mostram — o ecocentro de Loures e de Odivelas (é o do Lumiar),
  // os monos de Odivelas pelas juntas, Oeiras grátis até 1 m³, Moscavide fora dos Olivais, o Alto da Loba fora de Carnaxide.
  "/recolha-moveis-loures": "2026-12-01",
  "/recolha-monos-loures": "2026-12-01",
  "/esvaziamento-casas-loures": "2026-12-01",
  "/recolha-moveis-odivelas": "2026-12-01",
  "/esvaziamento-casas-odivelas": "2026-12-01",
  "/recolha-moveis-olivais": "2026-12-01",
  "/recolha-entulho-olivais": "2026-12-01",
  "/recolha-monos-oeiras": "2026-12-01",
  "/recolha-moveis-oeiras": "2026-12-06",
  "/recolha-moveis-carnaxide": "2026-12-01",
  "/recolha-entulho-carnaxide": "2026-12-01",
  // d96: as mudanças com texto próprio (Seixal, Amadora, Almada) e os Olivais sem Moscavide nas zonas.
  "/mudancas/seixal": "2026-12-05",
  "/mudancas/amadora": "2026-12-03",
  "/mudancas/almada": "2026-12-05",
  "/mudancas/olivais": "2026-12-03",
};

/**
 * A data de uma página da lista — ou `undefined` (sem `lastmod`). Ao meio-dia
 * UTC, que é o mesmo dia em Lisboa no Inverno e no Verão.
 */
export function actualizadoEm(caminho: string): Date | undefined {
  const dia = ACTUALIZADO_EM[caminho || "/"];
  if (!dia) return undefined;
  const d = new Date(`${dia}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return undefined;
  // No dia da mudança, antes do meio-dia UTC, o meio-dia ainda não chegou: nunca uma data no futuro.
  return d.getTime() > Date.now() ? new Date() : d;
}
