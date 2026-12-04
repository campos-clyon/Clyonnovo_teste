/**
 * AS FRASES QUE NÃO SAEM — a guarda do que a Vitória (o agente, o Gemini da
 * recolha) nunca diz a um cliente: preços que não batem com o site, taxas que
 * não são o IVA, promessas que não se fazem, fazer-se passar por uma pessoa ou
 * pôr a CLYON a fazer o trabalho. Nasceu com as lições da Vitória (d11,
 * 27-10-2026); as lições saíram na d213 (04-12-2026) e a guarda ficou, aqui.
 */
import { semAcentos } from "./leitor-da-recolha";
import { euroDasFontes, eurosNoTexto } from "./o-que-o-site-sabe";
import { precoDeAntesDaD60 } from "./precos-antes-da-d60";
import { PROPRIO_DIA } from "./frases-proibidas";
import { TAXA_IVA } from "./taxas-plataforma";

/*
 * OS NÚMEROS CERTOS NO SÍTIO ERRADO — d154 (29-11-2026). A guarda dos euros só
 * vê se cada número existe nas fontes: «entre 40 € e 120 €» e «30,00 €» existem
 * (são outros preços), e a faixa antiga dos móveis e a visita paga
 * passavam. Estas duas frases apanham-se pelo que dizem.
 */
/** A faixa dos móveis de antes da recolha por peça (d6, 03-11-2026), sem ou com IVA. */
const FAIXA_ANTIGA_DOS_MOVEIS =
  /(?<![\d.,])(?:40(?:,00)?\s?€?\s?(?:–|-|a|e)\s?120(?:,00)?|49,20\s?€?\s?(?:–|-|a|e)\s?147,60)\s?€/u;
/** Uma visita ao local com um preço, na mesma frase: o site não tem preço de visita. */
const VISITA_COM_PRECO =
  /\bvisitas?\b[^.!?\n]{0,100}?(?<![\d.,])\d+(?:,\d{1,2})?\s?€|(?<![\d.,])\d+(?:,\d{1,2})?\s?€[^.!?\n]{0,60}?\bvisitas?\b/iu;

/** As frases de um texto — para ver se o que é proibido vem negado. */
function frases(texto: string): string[] {
  return texto.split(/[.!?\n]+/).map((f) => f.trim()).filter(Boolean);
}

function negada(frase: string): boolean {
  return /\b(nao|nem|sem|nunca|nenhum|nenhuma)\b/.test(semAcentos(frase));
}

/**
 * PORQUE É QUE ESTA RESPOSTA NÃO PODE SER DITA — ou `null`, quando pode.
 *
 * É a guarda das respostas livres dos modelos: nenhuma muda um preço
 * (euros que não batem com as fontes do site), uma taxa (percentagens que não
 * são o IVA) ou uma promessa (o «próprio dia», os contentores, os big bags),
 * nem a faz passar por uma pessoa (é a assistente automática — d85,
 * 22-11-2026), nem põe a CLYON a fazer o trabalho.
 */
export function motivoParaBloquear(texto: string): string | null {
  const t = String(texto ?? "");
  if (!t.trim()) return null;
  // d62/d63 (17-11-2026): um preço de antes da d60 não volta por uma resposta livre.
  const deAntes = precoDeAntesDaD60(t);
  if (deAntes) return `${deAntes} A Vitória não muda preços.`;
  // d154 (29-11-2026): números que existem noutros preços, ditos onde não valem.
  if (FAIXA_ANTIGA_DOS_MOVEIS.test(t)) return "Diz a faixa antiga dos móveis, de antes da recolha por peça (d6) — a Vitória não muda preços.";
  if (VISITA_COM_PRECO.test(t)) return "Põe preço numa visita ao local — o site não tem esse preço; a Vitória não muda preços.";
  for (const n of eurosNoTexto(t)) {
    if (!euroDasFontes(n)) {
      return `Tem ${String(n).replace(".", ",")} €, que não bate com os preços do site — a Vitória não muda preços.`;
    }
  }
  const iva = Math.round(TAXA_IVA * 100);
  for (const m of t.matchAll(/(\d+(?:[.,]\d+)?)\s*%/g)) {
    if (Math.abs(Number(m[1].replace(",", ".")) - iva) > 0.001) {
      return `Tem ${m[1]} %, que não é o IVA — a Vitória não muda taxas.`;
    }
  }
  for (const f of frases(t)) {
    const s = semAcentos(f);
    if (/\bproprio\s+dia\b/.test(s) && !negada(f)) return `Promete «no ${PROPRIO_DIA}» — a data é do profissional.`;
    if (/\bcontentor(es)?\b/.test(s) && !negada(f)) return "Fala de contentores — a CLYON não os tem.";
    if (/\bbig\s?-?bags?\b/.test(s) && !negada(f)) return "Fala de big bags — a CLYON não os tem.";
  }
  const s = semAcentos(t);
  /*
   * A VERDADE SOBRE QUEM ESCREVE — 22-11-2026 (decisão d85). Dizia «nunca IA
   * nem virtual»; desde a d85 a Vitória diz que é a assistente automática da
   * CLYON (o AI Act e a política do fornecedor do modelo). Bloqueia-se o
   * contrário: fazer-se passar por uma pessoa («sou uma pessoa», «não sou um
   * robô», «escrevo à mão»). «Não sou uma pessoa» é a verdade, e sai.
   */
  for (const f of frases(t)) {
    const sf = semAcentos(f);
    const pessoa = /(?:^|[^a-z])(nao\s+)?(?:eu\s+)?sou\s+(?:uma\s+|um\s+)?(pessoa|humana|humano)\b/.exec(sf);
    if (pessoa && !pessoa[1]) return "Faz-se passar por uma pessoa — a Vitória é a assistente automática da CLYON.";
    if (/\bnao\s+sou\s+(?:um\s+|uma\s+)?(robo|robot|bot|maquina|programa|ia|assistente\s+automatica|inteligencia\s+artificial)\b/.test(sf)) {
      return "Nega ser automática — a Vitória é a assistente automática da CLYON.";
    }
    if (/\b(escrevo|respondo|estou\s+a\s+escrever)\s+a\s+mao\b/.test(sf)) return "Diz que escreve à mão — a Vitória é a assistente automática da CLYON.";
  }
  if (/\b(assistente\s+virtual|assistente\s+online)\b/.test(s)) {
    return "A Vitória é a «assistente automática» da CLYON (desde a d85).";
  }
  if (/\b(a\s+nossa\s+equipa\s+(vai|leva|faz|carrega|desmonta|recolhe)|vamos\s+buscar|nos\s+(levamos|fazemos\s+o\s+trabalho|recolhemos))\b/.test(s)) {
    return "Fala como empresa que faz o trabalho — quem faz é o profissional escolhido.";
  }
  return null;
}

