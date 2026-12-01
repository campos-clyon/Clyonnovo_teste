"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { EpocaFestiva } from "@/lib/epoca-das-festas";
import { ANO_QUE_CHEGA } from "@/lib/epoca-das-festas";

/*
 * A DECORAÇÃO DA ÉPOCA NO SITE — d173 (30-11-2026) e d173b (01-12-2026, o
 * dono: «quero mais decoração»).
 *
 * Quatro camadas, todas `pointer-events: none` e `aria-hidden` — nunca apanham
 * um toque, nunca tapam um botão, um campo do simulador ou o formulário, e o
 * leitor de ecrã não as lê:
 *   1. a neve (no Natal) ou as serpentinas a cair (na passagem de ano), por
 *      cima de tudo menos do menu, da barra de baixo e da faixa dos cookies;
 *   2. a grinalda de pinheiro por baixo do menu, com bolas azuis e prateadas
 *      e um cordão de luzes, e um ramo cheio em cada canto de cima com bolas
 *      penduradas. Cada bola só se pendura onde não há nada da página por
 *      baixo (medido no ecrã); se a faixa não estiver livre, fica o fio fino;
 *   3. o «cenário» do primeiro ecrã (só na inicial e nas páginas de serviço):
 *      um azul de inverno no topo, neve acumulada na base e a árvore grande —
 *      tudo ATRÁS do conteúdo, dentro do próprio bloco do título. A árvore vai
 *      para o maior espaço livre ao lado do título (computador); se não houver,
 *      fica por trás do título em tons claros (telemóvel), sem nunca passar por
 *      trás de texto pequeno — o título continua com contraste AA;
 *   4. na passagem de ano, em vez da árvore, o «Feliz 2027» com fogo de
 *      artifício, brilhos e confettis.
 *
 * Tudo em SVG desenhado aqui e CSS, sem imagens: este ficheiro é carregado à
 * parte, depois de a página aparecer (SiteChrome, `dynamic`), e só na época —
 * o primeiro ecrã e o LCP não mudam, e nada empurra o conteúdo (é tudo
 * `position: absolute`). Com «reduzir movimento» fica a decoração parada. Ao
 * imprimir, não sai.
 */

const ESTILO = `
.festa-camada{position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:45;contain:strict}
.festa-queda{position:absolute;top:-28px;will-change:transform;animation:festa-cair linear infinite}
.festa-balanco{display:block;animation:festa-balanco ease-in-out infinite alternate}
.festa-ponto{display:block;border-radius:9999px;background:#fff;background:radial-gradient(circle at 35% 35%,#fff 0 45%,#E3F6FA 70%,#CDEFF5 100%);box-shadow:0 0 0 1px rgba(0,150,180,.2),0 1px 4px rgba(0,122,140,.32)}
.festa-cristal{display:block}
.festa-papel{display:block;border-radius:1px}
.festa-grinalda{position:absolute;left:0;right:0;pointer-events:none;z-index:45;overflow:hidden}
.festa-fio{z-index:60}
.festa-canto{position:absolute;pointer-events:none;z-index:46}
.festa-heroi{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.festa-heroi *{pointer-events:none}
.festa-tinta{position:absolute;inset:0}
.festa-monte{position:absolute;left:0;right:0;bottom:-1px;display:block}
.festa-arvore{position:absolute;pointer-events:none;z-index:1}
.festa-luz{animation:festa-piscar 2.8s ease-in-out infinite}
.festa-luz.b{animation-delay:-1.4s}
.festa-luz.c{animation-delay:-.7s;animation-duration:3.4s}
.festa-estrela{transform-box:fill-box;transform-origin:center;animation:festa-estrela 3.6s ease-in-out infinite}
@keyframes festa-cair{from{transform:translate3d(0,0,0)}to{transform:translate3d(0,calc(100vh + 56px),0)}}
@keyframes festa-balanco{from{transform:translateX(-14px)}to{transform:translateX(14px)}}
@keyframes festa-piscar{0%,100%{opacity:1}50%{opacity:.3}}
@keyframes festa-estrela{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.85;transform:scale(.92)}}
@keyframes festa-rodar{from{transform:rotate(0)}to{transform:rotate(360deg)}}
@media (max-width:639px){.festa-queda:nth-child(even){display:none}}
@media (prefers-reduced-motion:reduce){
  .festa-queda{animation:none;transform:translate3d(0,var(--festa-y),0)}
  .festa-balanco,.festa-luz,.festa-estrela,.festa-papel{animation:none}
}
html[data-tema="escuro"] .festa-ponto{box-shadow:0 0 4px rgba(255,255,255,.35)}
@media print{.festa-camada,.festa-grinalda,.festa-arvore,.festa-canto,.festa-heroi{display:none!important}}
`;

/** Números «ao acaso» mas sempre os mesmos (a neve não salta de sítio entre páginas). */
function semente(n: number) {
  let s = n * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

/** Um ponto numa curva quadrática (início a, controlo b, fim c) em t. */
function quad(t: number, a: number, b: number, c: number) {
  return (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c;
}

function alturaDoMenu() {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--altura-do-menu")) || 0;
}

/* ── 1. A neve a cair ─────────────────────────────────────────────────── */

type Floco = { x: number; tam: number; dur: number; atraso: number; balanco: number; y: number; tipo: "ponto" | "cristal"; cor: string; roda: number; op: number };

function flocos(quantos: number, anoNovo: boolean): Floco[] {
  const r = semente(anoNovo ? 2027 : 1225);
  const cores = ["#D4AF37", "#C0C9D4", "#00B4CC", "#E9C46A", "#94A3B8"];
  return Array.from({ length: quantos }, (_, i) => {
    // Três tamanhos: muitos pequenos ao longe, alguns médios, e cristais grandes perto (que caem mais depressa).
    const grupo = i % 5 === 0 ? 2 : i % 3 === 0 ? 1 : 0;
    const tam = anoNovo ? 5 + r() * 5 : grupo === 2 ? 8 + r() * 7 : grupo === 1 ? 5 + r() * 3.5 : 2.2 + r() * 2.8;
    return {
      x: Math.round(r() * 1000) / 10,
      tam,
      dur: anoNovo ? 15 + r() * 12 : grupo === 2 ? 9 + r() * 6 : grupo === 1 ? 12 + r() * 8 : 15 + r() * 12,
      atraso: -r() * 26,
      balanco: 3 + r() * 4,
      y: Math.round(r() * 95),
      tipo: !anoNovo && grupo === 2 ? "cristal" : "ponto",
      cor: cores[i % cores.length],
      roda: 3 + r() * 4,
      op: anoNovo ? 0.85 : grupo === 0 ? 0.6 + r() * 0.25 : grupo === 2 ? 0.72 + r() * 0.15 : 0.8 + r() * 0.15,
    };
  });
}

function Cristal({ tam, cor = "#8ED7E6" }: { tam: number; cor?: string }) {
  // Um floco de seis braços, fino, em ciano muito claro.
  const bracos = [0, 60, 120];
  return (
    <svg className="festa-cristal" width={tam} height={tam} viewBox="-10 -10 20 20" aria-hidden>
      <g stroke={cor} strokeWidth="1.3" strokeLinecap="round" fill="none">
        {bracos.map((a) => (
          <g key={a} transform={`rotate(${a})`}>
            <line x1="0" y1="-9" x2="0" y2="9" />
            <path d="M-2.6 -6.4 L0 -4.2 L2.6 -6.4 M-2.6 6.4 L0 4.2 L2.6 6.4" />
          </g>
        ))}
      </g>
    </svg>
  );
}

function Queda({ epoca }: { epoca: EpocaFestiva }) {
  const anoNovo = epoca === "ano-novo";
  // 64 no computador; no telemóvel esconde-se metade (CSS). Só transform e opacidade: corre na placa gráfica.
  const lista = flocos(anoNovo ? 26 : 64, anoNovo);
  return (
    <div className="festa-camada" aria-hidden>
      {lista.map((f, i) => (
        <span
          key={i}
          className="festa-queda"
          style={
            {
              left: `${f.x}%`,
              animationDuration: `${f.dur}s`,
              animationDelay: `${f.atraso}s`,
              "--festa-y": `${f.y}vh`,
              opacity: f.op,
            } as React.CSSProperties
          }
        >
          <span className="festa-balanco" style={{ animationDuration: `${f.balanco}s` }}>
            {anoNovo ? (
              <span
                className="festa-papel"
                style={{
                  width: f.tam * 0.6,
                  height: f.tam * 1.3,
                  background: f.cor,
                  animation: `festa-rodar ${f.roda}s linear infinite`,
                }}
              />
            ) : f.tipo === "cristal" ? (
              <Cristal tam={Math.round(f.tam * 1.6)} />
            ) : (
              <span className="festa-ponto" style={{ width: f.tam, height: f.tam }} />
            )}
          </span>
        </span>
      ))}
    </div>
  );
}

/* ── O que está no ecrã: medir antes de pendurar ──────────────────────── */

/**
 * 0 livre · 1 ocupado (texto pequeno, botão, campo, imagem, pílula) ·
 * 2 por trás de um cartão opaco grande (o formulário: o que lá ficar não se vê) ·
 * 3 letra grande de título (só a árvore «clara» pode ficar por trás).
 */
type Estado = 0 | 1 | 2 | 3;

type Info = { esconde: boolean; bloqueia: boolean; grande: boolean; linhas: DOMRect[] };

const OCUPADOS = new Set(["A", "BUTTON", "INPUT", "SELECT", "TEXTAREA", "LABEL", "IMG", "SVG", "VIDEO", "CANVAS", "IFRAME", "PICTURE"]);
const CONTROLOS = "a,button,input,select,textarea,label,img,svg,video,canvas,iframe,picture,[role=button]";
const TRANSPARENTE = /^(transparent|rgba\(0, 0, 0, 0\))$/;

function opaco(cor: string) {
  const m = cor.match(/rgba?\(([^)]+)\)/);
  if (!m) return false;
  const partes = m[1].split(",").map((p) => parseFloat(p));
  return (partes[3] ?? 1) >= 0.99;
}

function analisar(el: Element): Info {
  const largura = document.documentElement.clientWidth;
  // Dentro de um cartão grande e opaco (o formulário do preço)? O que ficar por trás dele não se vê.
  let esconde = false;
  // No menu: um botão de fundo opaco (o WhatsApp, a localização) tapa o ramo que passa por trás dele.
  const noMenu = el.closest("header");
  if (noMenu) {
    for (let a: Element | null = el; a && a !== noMenu; a = a.parentElement) {
      if (a.matches(CONTROLOS) && opaco(getComputedStyle(a).backgroundColor)) esconde = true;
    }
  }
  for (let a: Element | null = el; !esconde && a && a !== document.body && a.tagName !== "MAIN"; a = a.parentElement) {
    const r = a.getBoundingClientRect();
    if (r.width < largura * 0.6 && r.width >= 200 && r.height >= 150 && opaco(getComputedStyle(a).backgroundColor)) {
      esconde = true;
      break;
    }
  }
  const cs = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  const temCaixa = !TRANSPARENTE.test(cs.backgroundColor) || parseFloat(cs.borderTopWidth) > 0 || cs.backgroundImage !== "none";
  const bloqueia = !!el.closest(CONTROLOS) || OCUPADOS.has(el.tagName.toUpperCase()) || (temCaixa && r.width < largura * 0.6);
  const tamanho = parseFloat(cs.fontSize) || 16;
  const peso = parseInt(cs.fontWeight, 10) || 400;
  // «Texto grande» das regras de contraste: 24 px, ou 18,66 px em negrito.
  const grande = tamanho >= 24 || (tamanho >= 18.66 && peso >= 700);
  const linhas: DOMRect[] = [];
  for (const n of Array.from(el.childNodes)) {
    if (n.nodeType !== Node.TEXT_NODE || !n.textContent?.trim()) continue;
    const intervalo = document.createRange();
    intervalo.selectNodeContents(n);
    linhas.push(...Array.from(intervalo.getClientRects()));
  }
  return { esconde, bloqueia, grande, linhas };
}

/**
 * Uma sonda com memória: o mesmo elemento só se analisa uma vez por medição.
 * Para a grinalda o menu não conta (o selector da localização desce uns
 * píxeis, e o menu fica por cima da grinalda); para a árvore, conta.
 */
function criarSonda(menuConta = true) {
  const memoria = new Map<Element, Info>();
  return (x: number, y: number): Estado => {
    if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) return 1;
    // A decoração é `pointer-events: none`: o elementFromPoint vê o que está por baixo dela.
    const el = document.elementFromPoint(x, y);
    if (!el || el === document.documentElement || el === document.body) return 0;
    if (!menuConta && el.closest("header")) return 0;
    let info = memoria.get(el);
    if (!info) {
      info = analisar(el);
      memoria.set(el, info);
    }
    if (info.esconde) return 2;
    if (info.bloqueia) return 1;
    for (const q of info.linhas) {
      // A caixa da linha tem por cima o espaço das maiúsculas e dos acentos (≈ 20 %): aí ainda não há letra.
      if (x >= q.left - 4 && x <= q.right + 4 && y >= q.top + q.height * 0.2 && y <= q.bottom + 2) return info.grande ? 3 : 1;
    }
    return 0;
  };
}

type Sonda = ReturnType<typeof criarSonda>;

/** O retângulo (no ecrã) está livre: uma grelha de pontos, todos sem nada da página. */
function retanguloLivre(sonda: Sonda, esq: number, topo: number, w: number, h: number): boolean {
  const nx = Math.max(2, Math.ceil(w / 10));
  const ny = Math.max(2, Math.ceil(h / 10));
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      if (sonda(esq + 1 + ((w - 2) * i) / (nx - 1), topo + 1 + ((h - 2) * j) / (ny - 1)) !== 0) return false;
    }
  }
  return true;
}

/* ── 2. A grinalda e os cantos ────────────────────────────────────────── */

const PASSO = 180;
const CORES_DAS_BOLAS = ["url(#festa-bola-azul)", "url(#festa-bola-prata)", "url(#festa-bola-marca)"];

function Definicoes() {
  return (
    <defs>
      <linearGradient id="festa-pinho" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#1F8468" />
        <stop offset="1" stopColor="#0B4A3F" />
      </linearGradient>
      <radialGradient id="festa-bola-azul" cx=".35" cy=".35" r=".75">
        <stop offset="0" stopColor="#8BE6F2" />
        <stop offset=".55" stopColor="#00B4CC" />
        <stop offset="1" stopColor="#007A8C" />
      </radialGradient>
      <radialGradient id="festa-bola-marca" cx=".35" cy=".35" r=".75">
        <stop offset="0" stopColor="#5BC2D2" />
        <stop offset=".6" stopColor="#007A8C" />
        <stop offset="1" stopColor="#045563" />
      </radialGradient>
      <radialGradient id="festa-bola-prata" cx=".35" cy=".35" r=".75">
        <stop offset="0" stopColor="#FFFFFF" />
        <stop offset=".55" stopColor="#D5DDE5" />
        <stop offset="1" stopColor="#8A97A8" />
      </radialGradient>
      <radialGradient id="festa-brilho" cx=".5" cy=".5" r=".5">
        <stop offset="0" stopColor="#FFE7A3" stopOpacity=".95" />
        <stop offset=".45" stopColor="#F2C45A" stopOpacity=".55" />
        <stop offset="1" stopColor="#F2C45A" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="festa-brilho-gelo" cx=".5" cy=".5" r=".5">
        <stop offset="0" stopColor="#E6FBFF" stopOpacity=".95" />
        <stop offset=".45" stopColor="#8BE6F2" stopOpacity=".5" />
        <stop offset="1" stopColor="#8BE6F2" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="festa-ouro" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#F8DC84" />
        <stop offset="1" stopColor="#C9971C" />
      </linearGradient>
    </defs>
  );
}

/** Um ramo de pinheiro ao longo de um caminho: tom de fundo, agulhas claras e escuras, e neve por cima. */
function Ramo({ d, g = 1, neve = true }: { d: string; g?: number; neve?: boolean }) {
  return (
    <g>
      <path d={d} stroke="url(#festa-pinho)" strokeWidth={14 * g} fill="none" strokeLinecap="round" />
      <path d={d} stroke="#2F9A79" strokeWidth={21 * g} fill="none" strokeDasharray="1.4 3" opacity=".8" />
      <path d={d} stroke="#08382F" strokeWidth={12 * g} fill="none" strokeDasharray="1 2.2" strokeDashoffset="1.4" opacity=".6" />
      <path d={d} stroke="#5CC29E" strokeWidth={5 * g} fill="none" strokeDasharray="0.8 4.3" strokeDashoffset="3" opacity=".75" />
      {neve ? (
        <g transform={`translate(0 ${-5 * g})`}>
          <path d={d} stroke="#FFFFFF" strokeWidth={4.5 * g} fill="none" strokeDasharray="7 10" strokeLinecap="round" opacity=".95" />
          <path d={d} stroke="#F2FBFE" strokeWidth={3 * g} fill="none" strokeDasharray="3 15" strokeDashoffset="9" strokeLinecap="round" />
        </g>
      ) : null}
    </g>
  );
}

function Lampada({ x, y, i }: { x: number; y: number; i: number }) {
  const gelo = i % 2 === 1;
  return (
    <g className={i % 3 === 0 ? "festa-luz" : i % 3 === 1 ? "festa-luz b" : "festa-luz c"}>
      <circle cx={x} cy={y + 2} r="7.5" fill={gelo ? "url(#festa-brilho-gelo)" : "url(#festa-brilho)"} />
      <rect x={x - 1.2} y={y - 2.6} width="2.4" height="2" rx=".5" fill="#4B5B55" />
      <ellipse cx={x} cy={y + 1.6} rx="2.3" ry="3.1" fill={gelo ? "#D9F7FC" : "#FFE9A8"} />
    </g>
  );
}

/** Uma bola pendurada por um fio: o topo do fio em y0, o centro da bola em yc. */
function BolaPendurada({ x, y0, yc, r, cor }: { x: number; y0: number; yc: number; r: number; cor: string }) {
  return (
    <g>
      <line x1={x} y1={y0} x2={x} y2={yc - r - 2} stroke="#AEB9C6" strokeWidth="1" />
      <rect x={x - r * 0.3} y={yc - r - 2.6} width={r * 0.6} height="3" rx=".6" fill="#C9A43A" />
      <circle cx={x} cy={yc} r={r} fill={cor} />
      <circle cx={x - r * 0.33} cy={yc - r * 0.33} r={r * 0.24} fill="#fff" opacity=".75" />
      <path d={`M${x - r * 0.8} ${yc + r * 0.1} Q${x} ${yc + r * 0.45} ${x + r * 0.8} ${yc + r * 0.1}`} stroke="#fff" strokeWidth=".8" fill="none" opacity=".45" />
    </g>
  );
}

/** Uma estrela de quatro pontas, fina (os brilhos da passagem de ano e das bolas). */
function Brilho({ x, y, r, b, cor = "url(#festa-ouro)" }: { x: number; y: number; r: number; b?: boolean; cor?: string }) {
  const d = `M${x} ${y - r} Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y} Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r} Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y} Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r} Z`;
  return <path className={b ? "festa-luz b" : "festa-luz"} d={d} fill={cor} />;
}

function EstrelaPendurada({ x, y0, yc, r }: { x: number; y0: number; yc: number; r: number }) {
  return (
    <g>
      <line x1={x} y1={y0} x2={x} y2={yc - r} stroke="#C3CCD6" strokeWidth="1" />
      <circle cx={x} cy={yc} r={r * 1.5} fill="url(#festa-brilho)" />
      <path
        d={`M${x} ${yc - r} L${x + r * 0.29} ${yc - r * 0.31} L${x + r * 0.95} ${yc - r * 0.31} L${x + r * 0.43} ${yc + r * 0.12} L${x + r * 0.6} ${yc + r * 0.8} L${x} ${yc + r * 0.4} L${x - r * 0.6} ${yc + r * 0.8} L${x - r * 0.43} ${yc + r * 0.12} L${x - r * 0.95} ${yc - r * 0.31} L${x - r * 0.29} ${yc - r * 0.31} Z`}
        fill="url(#festa-ouro)"
        stroke="#B8860B"
        strokeWidth=".5"
      />
    </g>
  );
}

/** O laço onde dois ramos se encontram: azul, com as pontas a cair. */
function Laco({ x = 0, y = 0, k = 1 }: { x?: number; y?: number; k?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <circle cx="-5" cy="5" r="6" fill="#0F5E4E" />
      <circle cx="5" cy="5" r="6" fill="#127259" />
      <circle cx="0" cy="2" r="5.5" fill="#1A8467" />
      <path d="M0 6 C -8 -2 -15 4 -11 9 C -8 12 -3 9 0 6 Z" fill="#00B4CC" />
      <path d="M0 6 C 8 -2 15 4 11 9 C 8 12 3 9 0 6 Z" fill="#00A3BA" />
      <path d="M-1 7 L -6 19 L -3 18 L -1 21 Z M1 7 L 6 19 L 3 18 L 1 21 Z" fill="#007A8C" />
      <circle cx="0" cy="6.5" r="2.4" fill="#E8F7FA" />
    </g>
  );
}

/* A grinalda cheia: um arco por PASSO, a corda em y = quad(t, 6, 46, 6). */
const yCorda = (x: number) => quad(x / PASSO, 6, 46, 6);
const yLuzes = (x: number) => quad(x / PASSO, 12, 58, 12);
/** A altura da grinalda (no computador; no telemóvel, a 62 %). */
const ALTURA_DA_GRINALDA = 68;

/** As peças penduradas de cada arco (bolas ou estrelas), com o retângulo que ocupam. */
type Pendente = { id: string; x: number; y0: number; yc: number; r: number };

function pendentesDoArco(): Pendente[] {
  const m = PASSO / 2;
  return [
    { id: "m", x: m, y0: yCorda(m) + 4, yc: 55, r: 9.5 },
    { id: "a", x: 46, y0: yCorda(46) + 4, yc: 40, r: 6 },
    { id: "b", x: PASSO - 46, y0: yCorda(PASSO - 46) + 4, yc: 40, r: 6 },
  ];
}

function ArcoDeNatal({ i, escondidos }: { i: number; escondidos: Set<string> }) {
  const d = `M0 6 Q${PASSO / 2} 46 ${PASSO} 6`;
  const luzes = [0.1, 0.27, 0.44, 0.61, 0.78, 0.94];
  return (
    <g transform={`translate(${i * PASSO} 0)`}>
      <Ramo d={d} />
      <path d={`M0 12 Q${PASSO / 2} 58 ${PASSO} 12`} stroke="#33433E" strokeWidth="1" fill="none" opacity=".55" />
      {luzes.map((t, j) => (
        <Lampada key={j} x={t * PASSO} y={yLuzes(t * PASSO)} i={i * 6 + j} />
      ))}
      {pendentesDoArco().map((p, j) =>
        escondidos.has(`${i}${p.id}`) ? null : (
          <BolaPendurada key={p.id} x={p.x} y0={p.y0} yc={p.yc} r={p.r} cor={CORES_DAS_BOLAS[(i + j) % CORES_DAS_BOLAS.length]} />
        ),
      )}
      <Laco y={0} k={1.35} />
    </g>
  );
}

function ArcoDeAnoNovo({ i, escondidos }: { i: number; escondidos: Set<string> }) {
  const meio = PASSO / 2;
  const cores = ["#D4AF37", "#00B4CC", "#B8C2CE"];
  const c1 = cores[i % 3];
  const c2 = cores[(i + 1) % 3];
  return (
    <g transform={`translate(${i * PASSO} 0)`}>
      {/* O fio prateado com contas, as serpentinas encaracoladas e os brilhos. */}
      <path d={`M0 6 Q${meio} 46 ${PASSO} 6`} stroke="#C3CCD6" strokeWidth="2.4" fill="none" />
      <path d={`M0 6 Q${meio} 46 ${PASSO} 6`} stroke="#F1F5F9" strokeWidth="4" fill="none" strokeDasharray="0.1 9" strokeLinecap="round" />
      <path d={`M${meio - 20} 26 c 9 5 -8 10 1 15 s -8 10 1 15`} stroke={c1} strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <path d={`M${meio + 22} 25 c -9 5 8 10 -1 15 s 8 10 -1 15`} stroke={c2} strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <path d={`M${meio - 64} 14 c 7 4 -7 8 1 12 s -6 8 1 12`} stroke={c2} strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d={`M${meio + 64} 14 c -7 4 7 8 -1 12 s 6 8 -1 12`} stroke={c1} strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <Brilho x={meio - 40} y={34} r={6} />
      <Brilho x={meio + 42} y={32} r={5} b />
      <circle cx={meio + 76} cy={18} r="2" fill="#D4AF37" />
      <circle cx={meio - 78} cy={16} r="1.8" fill="#C0C9D4" />
      {pendentesDoArco().map((p) =>
        escondidos.has(`${i}${p.id}`) ? null : p.id === "m" ? (
          <EstrelaPendurada key={p.id} x={p.x} y0={p.y0} yc={p.yc - 1} r={9} />
        ) : (
          <BolaPendurada key={p.id} x={p.x} y0={p.y0} yc={p.yc} r={p.r} cor={p.id === "a" ? "url(#festa-bola-prata)" : "url(#festa-ouro)"} />
        ),
      )}
      <Brilho x={0} y={7} r={7} b />
    </g>
  );
}

/** «Feliz 2027» numa placa pendurada a meio da grinalda (só no telemóvel, na passagem de ano). */
function PlacaDoAno({ x }: { x: number }) {
  return (
    <g>
      <line x1={x - 30} y1={yCorda(x - 30) + 2} x2={x - 26} y2={40} stroke="#C3CCD6" strokeWidth="1.2" />
      <line x1={x + 30} y1={yCorda(x + 30) + 2} x2={x + 26} y2={40} stroke="#C3CCD6" strokeWidth="1.2" />
      <rect x={x - 46} y={38} width="92" height="28" rx="8" fill="#FFFFFF" stroke="#D4AF37" strokeWidth="1.6" />
      <text x={x} y={58} textAnchor="middle" fontFamily="var(--font-poppins), sans-serif" fontWeight="700" fontSize="15" fill="#8A6A12">
        Feliz {ANO_QUE_CHEGA}
      </text>
    </g>
  );
}

/** No telemóvel a grinalda fica a 62 % — o espaço entre o menu e o título é menor. */
function escalaDaGrinalda(largura: number) {
  return largura < 640 ? 0.62 : 1;
}

/** O fio fino do topo (nos painéis e no simulador): só o ramo e as luzes, por cima da margem do menu. */
function FioDeNatal({ i }: { i: number }) {
  const d = `M0 3 Q${PASSO / 2} 11 ${PASSO} 3`;
  return (
    <g transform={`translate(${i * PASSO} 0)`}>
      <path d={d} stroke="url(#festa-pinho)" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d={d} stroke="#2F9A79" strokeWidth="7" fill="none" strokeDasharray="1.2 2.6" opacity=".75" />
      {[30, 70, 110, 150].map((x, j) => (
        <g key={x} className={j % 2 ? "festa-luz b" : "festa-luz"}>
          <circle cx={x} cy={3 + 8 * (x / PASSO) * (1 - x / PASSO) * 2} r="3.4" fill="url(#festa-brilho)" />
          <circle cx={x} cy={3 + 8 * (x / PASSO) * (1 - x / PASSO) * 2} r="1.3" fill={j % 2 ? "#BFEFF7" : "#FFE9A8"} />
        </g>
      ))}
    </g>
  );
}

function FioDeAnoNovo({ i }: { i: number }) {
  const meio = PASSO / 2;
  return (
    <g transform={`translate(${i * PASSO} 0)`}>
      <path d={`M0 2 Q${meio} 10 ${PASSO} 2`} stroke="#C3CCD6" strokeWidth="1.4" fill="none" />
      <Brilho x={meio - 30} y={6} r={3.2} />
      <Brilho x={meio + 34} y={6} r={2.6} b />
      <circle cx={meio} cy={6.5} r="1.6" fill="#00B4CC" />
    </g>
  );
}

const ALTURA_DO_FIO = 12;

/*
 * O CANTO: um ramo cheio no canto de cima (esquerdo; o direito é o mesmo ao
 * espelho), com um laço grande, um cacho de bolas e luzes, e três peças
 * penduradas em fios de comprimentos diferentes — cada uma só desce até onde
 * a página está livre por baixo (no telemóvel, pela margem).
 */
const LARGURA_DO_CANTO = 180;
const ZONAS_DO_CANTO: Array<[number, number, number, number]> = [
  [0, 0, 172, 50],
  [0, 0, 32, 104],
];
type PecaDoCanto = { x: number; y0: number; r: number; comp: number; tipo: "bola" | "cristal" | "estrela" };
const PECAS_DO_CANTO: PecaDoCanto[] = [
  { x: 13, y0: 92, r: 9, comp: 120, tipo: "bola" },
  { x: 44, y0: 58, r: 10, comp: 84, tipo: "cristal" },
  { x: 122, y0: 40, r: 8, comp: 48, tipo: "bola" },
];

type MedidaDoCanto = { k: number; comp: number[] };

function Canto({ epoca, lado, medida }: { epoca: EpocaFestiva; lado: "esq" | "dir"; medida: MedidaDoCanto }) {
  const { k, comp } = medida;
  const fundo = Math.max(108, ...PECAS_DO_CANTO.map((p, j) => (comp[j] ? p.y0 + comp[j] + p.r + 4 : 0)));
  const natal = epoca === "natal";
  const ramos = ["M-6 4 Q80 12 172 6", "M-6 8 Q46 26 112 42", "M-4 6 Q20 40 22 104", "M-6 6 Q34 22 66 50"];
  const luzes: Array<[number, number]> = [
    [40, quad(46 / 178, 4, 12, 6) + 6],
    [96, quad(102 / 178, 4, 12, 6) + 6],
    [150, quad(156 / 178, 4, 12, 6) + 6],
    [70, 34],
    [100, 44],
    [14, 64],
  ];
  return (
    <div
      className="festa-canto"
      style={{ top: "var(--altura-do-menu)", [lado === "esq" ? "left" : "right"]: 0, width: LARGURA_DO_CANTO * k, height: fundo * k }}
      aria-hidden
    >
      <svg width={LARGURA_DO_CANTO * k} height={fundo * k} viewBox={`0 0 ${LARGURA_DO_CANTO} ${fundo}`}>
        <Definicoes />
        <g transform={lado === "dir" ? `translate(${LARGURA_DO_CANTO} 0) scale(-1 1)` : undefined}>
          {PECAS_DO_CANTO.map((p, j) => {
            if (!comp[j]) return null;
            const yc = p.y0 + comp[j];
            if (!natal) {
              return p.tipo === "bola" ? (
                <BolaPendurada key={j} x={p.x} y0={p.y0} yc={yc} r={p.r} cor={j === 0 ? "url(#festa-ouro)" : "url(#festa-bola-prata)"} />
              ) : (
                <EstrelaPendurada key={j} x={p.x} y0={p.y0} yc={yc} r={p.r} />
              );
            }
            return p.tipo === "cristal" ? (
              <g key={j}>
                <line x1={p.x} y1={p.y0} x2={p.x} y2={yc - p.r} stroke="#AEB9C6" strokeWidth="1" />
                <circle cx={p.x} cy={yc} r={p.r * 1.3} fill="url(#festa-brilho-gelo)" />
                <g transform={`translate(${p.x} ${yc}) scale(${p.r / 9})`}>
                  <g stroke="#C9D3DE" strokeWidth="2" strokeLinecap="round" fill="none">
                    {[0, 60, 120].map((a) => (
                      <g key={a} transform={`rotate(${a})`}>
                        <line x1="0" y1="-9" x2="0" y2="9" />
                        <path d="M-2.6 -6.4 L0 -4.2 L2.6 -6.4 M-2.6 6.4 L0 4.2 L2.6 6.4" />
                      </g>
                    ))}
                  </g>
                </g>
              </g>
            ) : (
              <BolaPendurada key={j} x={p.x} y0={p.y0} yc={yc} r={p.r} cor={j === 0 ? "url(#festa-bola-azul)" : "url(#festa-bola-prata)"} />
            );
          })}
          {natal ? (
            <>
              {ramos.map((d) => (
                <Ramo key={d} d={d} g={1.12} />
              ))}
              {luzes.map(([x, y], j) => (
                <Lampada key={j} x={x} y={y} i={j} />
              ))}
              <BolaPendurada x={58} y0={28} yc={38} r={10} cor="url(#festa-bola-azul)" />
              <BolaPendurada x={80} y0={20} yc={28} r={8} cor="url(#festa-bola-prata)" />
              <BolaPendurada x={40} y0={42} yc={52} r={7.5} cor="url(#festa-bola-marca)" />
              <BolaPendurada x={102} y0={30} yc={40} r={6.5} cor="url(#festa-bola-azul)" />
              <Laco x={30} y={8} k={1.9} />
            </>
          ) : (
            <>
              {/* Serpentinas a sair do canto, e um cacho de brilhos. */}
              <path d="M-4 6 C 30 4, 40 22, 70 16 S 120 2, 172 8" stroke="#D4AF37" strokeWidth="3" fill="none" strokeLinecap="round" />
              <path d="M-4 10 C 24 24, 54 18, 84 34 S 104 46, 116 42" stroke="#00B4CC" strokeWidth="2.6" fill="none" strokeLinecap="round" />
              <path d="M2 4 C 14 30, 4 52, 20 70 S 18 96, 24 104" stroke="#B8C2CE" strokeWidth="2.6" fill="none" strokeLinecap="round" />
              <path d="M40 10 c 8 4 -6 9 2 13 s -6 9 2 13 s -6 9 2 13" stroke="#E9C46A" strokeWidth="2.4" fill="none" strokeLinecap="round" />
              <path d="M90 12 c -8 4 6 9 -2 13 s 6 9 -2 13" stroke="#00B4CC" strokeWidth="2.2" fill="none" strokeLinecap="round" />
              <Brilho x={30} y={22} r={11} />
              <Brilho x={62} y={36} r={7} b />
              <Brilho x={120} y={24} r={6} />
              <Brilho x={14} y={56} r={6} b cor="#D5DDE5" />
              <circle cx="78" cy="22" r="7" fill="url(#festa-bola-prata)" />
              <circle cx="48" cy="40" r="6" fill="url(#festa-ouro)" />
            </>
          )}
        </g>
      </svg>
    </div>
  );
}

/**
 * Onde se pendura: «sob-o-menu» nas páginas públicas (há espaço entre o menu
 * e o título); «cantos» no painel do parceiro (o fio fino no topo e um ramo
 * cheio em cada canto, por baixo do cabeçalho); «fio-no-topo» no simulador e
 * nas páginas sem menu — aí o conteúdo começa logo por baixo e nada o pode tapar.
 */
export type OndeVaiAGrinalda = "sob-o-menu" | "cantos" | "fio-no-topo";

type MedidaDaGrinalda = { faixaLivre: boolean; escondidos: Set<string>; cantos: Record<"esq" | "dir", MedidaDoCanto | null>; placa: boolean };

/** Mede, no ecrã, o que da grinalda cabe sem ficar por cima de nada da página. */
function medirGrinalda(onde: OndeVaiAGrinalda, epoca: EpocaFestiva): MedidaDaGrinalda {
  const sonda = criarSonda(false);
  const largura = document.documentElement.clientWidth;
  const menu = alturaDoMenu();
  const k = escalaDaGrinalda(largura);
  // 1. A faixa da corda (sem as bolas) por baixo do menu está vazia?
  let faixaLivre = onde === "sob-o-menu";
  if (faixaLivre) {
    for (const y of [menu + 6 * k, menu + 20 * k, menu + 34 * k]) {
      for (let x = 12; x < largura - 12 && faixaLivre; x += 30) {
        if (sonda(x, y) !== 0) faixaLivre = false;
      }
    }
  }
  // 2. Cada bola pendurada, só se o sítio dela estiver livre.
  const escondidos = new Set<string>();
  let placa = false;
  if (faixaLivre) {
    const larguraNoDesenho = largura / k;
    const n = Math.ceil(larguraNoDesenho / PASSO) + 1;
    const desvio = Math.round((larguraNoDesenho - n * PASSO) / 2);
    for (let i = 0; i <= n; i++) {
      for (const p of pendentesDoArco()) {
        const x = (desvio + i * PASSO + p.x) * k;
        const livre = retanguloLivre(sonda, x - (p.r + 3) * k, menu + (p.y0 + 2) * k, (2 * p.r + 6) * k, (p.yc - p.y0 + p.r + 2) * k);
        if (!livre) escondidos.add(`${i}${p.id}`);
      }
    }
    if (epoca === "ano-novo" && largura < 640) {
      placa = retanguloLivre(sonda, largura / 2 - 48 * k, menu + 34 * k, 96 * k, 34 * k);
    }
  }
  // 3. Os cantos: o ramo tem de caber inteiro; cada peça desce até onde puder.
  const cantos: MedidaDaGrinalda["cantos"] = { esq: null, dir: null };
  if (onde !== "fio-no-topo") {
    for (const lado of ["esq", "dir"] as const) {
      const xEcra = (xDesenho: number, kk: number) => (lado === "esq" ? xDesenho * kk : largura - xDesenho * kk);
      for (const kk of [k, k * 0.75]) {
        const cabe = ZONAS_DO_CANTO.every(([x0, y0, x1, y1]) => {
          const a = xEcra(x0, kk);
          const b = xEcra(x1, kk);
          return retanguloLivre(sonda, Math.min(a, b), menu + y0 * kk, Math.abs(b - a), (y1 - y0) * kk);
        });
        if (!cabe) continue;
        const comp = PECAS_DO_CANTO.map((p) => {
          for (const f of [1, 0.75, 0.5, 0.3]) {
            const c = p.comp * f;
            const x = xEcra(p.x, kk);
            if (retanguloLivre(sonda, x - (p.r + 3) * kk, menu + (p.y0 + 4) * kk, (2 * p.r + 6) * kk, (c + p.r - 2) * kk)) return c;
          }
          return 0;
        });
        cantos[lado] = { k: kk, comp };
        break;
      }
    }
  }
  return { faixaLivre, escondidos, cantos, placa };
}

/** `soTelemovel`: na inicial e nas páginas de serviço, no telemóvel, só os dois cantos pendurados (no computador os ramos estão no bloco do título). */
function Grinalda({ epoca, onde, caminho, soTelemovel = false }: { epoca: EpocaFestiva; onde: OndeVaiAGrinalda; caminho: string; soTelemovel?: boolean }) {
  const [largura, setLargura] = useState(0);
  const [medida, setMedida] = useState<MedidaDaGrinalda | null>(null);
  useEffect(() => {
    const medir = () => setLargura(document.documentElement.clientWidth);
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, []);
  useEffect(() => {
    setMedida(null);
    let feita = false;
    const medir = () => {
      // Só se mede com a página no topo: é aí que a faixa por baixo do menu está à vista.
      if (window.scrollY > 4) return;
      feita = true;
      setMedida(medirGrinalda(onde, epoca));
    };
    const tempos = [80, 500, 1300].map((ms) => window.setTimeout(medir, ms));
    const aoSubir = () => {
      if (!feita) medir();
    };
    window.addEventListener("scroll", aoSubir, { passive: true });
    return () => {
      tempos.forEach((t) => window.clearTimeout(t));
      window.removeEventListener("scroll", aoSubir);
    };
  }, [onde, epoca, caminho, largura]);
  if (!largura || (soTelemovel && largura >= 640)) return null;
  const fio = (
    <div className="festa-grinalda festa-fio" style={{ top: 0, height: ALTURA_DO_FIO }} aria-hidden>
      <svg width={largura} height={ALTURA_DO_FIO} viewBox={`0 0 ${largura} ${ALTURA_DO_FIO}`}>
        <Definicoes />
        {Array.from({ length: Math.ceil(largura / PASSO) + 1 }, (_, i) =>
          epoca === "natal" ? <FioDeNatal key={i} i={i} /> : <FioDeAnoNovo key={i} i={i} />,
        )}
      </svg>
    </div>
  );
  if (onde === "fio-no-topo") return fio;
  if (!medida) return null;
  const cantos = (
    <>
      {medida.cantos.esq ? <Canto epoca={epoca} lado="esq" medida={medida.cantos.esq} /> : null}
      {medida.cantos.dir ? <Canto epoca={epoca} lado="dir" medida={medida.cantos.dir} /> : null}
    </>
  );
  if (onde === "cantos" || !medida.faixaLivre) {
    return (
      <>
        {soTelemovel ? null : fio}
        {cantos}
      </>
    );
  }
  const k = escalaDaGrinalda(largura);
  const larguraNoDesenho = largura / k;
  const n = Math.ceil(larguraNoDesenho / PASSO) + 1;
  // A grinalda centrada: os dois lados acabam iguais.
  const desvio = Math.round((larguraNoDesenho - n * PASSO) / 2);
  const altura = Math.round(ALTURA_DA_GRINALDA * k);
  return (
    <>
      <div className="festa-grinalda" style={{ top: "var(--altura-do-menu)", height: altura }} aria-hidden>
        <svg width={largura} height={altura} viewBox={`0 0 ${larguraNoDesenho} ${ALTURA_DA_GRINALDA}`}>
          <Definicoes />
          <g transform={`translate(${desvio} 0)`}>
            {Array.from({ length: n + 1 }, (_, i) =>
              epoca === "natal" ? (
                <ArcoDeNatal key={i} i={i} escondidos={medida.escondidos} />
              ) : (
                <ArcoDeAnoNovo key={i} i={i} escondidos={medida.escondidos} />
              ),
            )}
          </g>
          {medida.placa ? <PlacaDoAno x={larguraNoDesenho / 2} /> : null}
        </svg>
      </div>
      {cantos}
    </>
  );
}

/* ── 3. O cenário do primeiro ecrã: inverno, neve acumulada e a árvore ── */

/** A árvore desenha-se numa caixa de 200 × 260. */
const W_ARVORE = 200;
const H_ARVORE = 260;

type Paleta = {
  copa: [string, string, string];
  tronco: string;
  fio: string;
  ouropel: string;
  bolas: [string, string, string];
  estrela: string;
  contorno: string;
  presentes: Array<[string, string]>;
};

const PALETA: Paleta = {
  copa: ["#21A07D", "#12755D", "#0A4C3E"],
  tronco: "#7A5535",
  fio: "#E2BC5A",
  ouropel: "#E6ECF2",
  bolas: ["url(#festa-bola-azul)", "url(#festa-bola-prata)", "url(#festa-bola-marca)"],
  estrela: "url(#festa-ouro)",
  contorno: "#B8860B",
  presentes: [
    ["#C9D4DF", "#007A8C"],
    ["#00B4CC", "#F1F5F9"],
    ["#007A8C", "#CBD5E1"],
    ["#F1F5F9", "#00A3BA"],
  ],
};

/*
 * A árvore «clara», para ficar por trás do título no telemóvel: tons pastel e
 * nada escuro — o mais escuro (≈ L 0,53) a 80 % sobre o fundo claro dá um
 * fundo de L ≥ 0,6, onde o azul do título (#007A8C) ainda tem 3:1 (texto
 * grande, AA) e o azul-escuro mais de 10:1.
 */
const PALETA_CLARA: Paleta = {
  copa: ["#CDEEE4", "#B3E2D4", "#8DCDBB"],
  tronco: "#E3D3C4",
  fio: "#F3E2A9",
  ouropel: "#FFFFFF",
  bolas: ["#BDEFF6", "#EEF2F6", "#A9DFE8"],
  estrela: "#F6DF94",
  contorno: "#EBCB6B",
  presentes: [
    ["#E6EDF3", "#A9DFE8"],
    ["#C8EFF5", "#FFFFFF"],
    ["#B5E2EA", "#EEF2F6"],
    ["#F4F8FB", "#BDEFF6"],
  ],
};

function Presente({ x, y, w, h, cor, fita }: { x: number; y: number; w: number; h: number; cor: string; fita: string }) {
  const cx = x + w / 2;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="2.5" fill={cor} />
      <rect x={x} y={y} width={w} height={h * 0.26} rx="2.5" fill="#000" opacity=".07" />
      <rect x={cx - 2.6} y={y} width="5.2" height={h} fill={fita} />
      <rect x={x} y={y + h * 0.34} width={w} height="4.4" fill={fita} />
      <path d={`M${cx} ${y} c -8 -9 -14 -2 -8 1.5 Z M${cx} ${y} c 8 -9 14 -2 8 1.5 Z`} fill={fita} />
    </g>
  );
}

function Arvore({ clara }: { clara?: boolean }) {
  const p = clara ? PALETA_CLARA : PALETA;
  const idCopa = clara ? "festa-copa-clara" : "festa-copa";
  // As camadas da copa, de baixo para cima, com o fundo em ondas (os ramos).
  const camadas = [
    "M100 96 L22 206 Q41 217 61 211 Q80 221 100 213 Q120 221 139 211 Q159 217 178 206 Z",
    "M100 70 L36 166 Q53 176 70 170 Q85 178 100 172 Q115 178 130 170 Q147 176 164 166 Z",
    "M100 46 L50 128 Q63 136 77 131 Q89 137 100 132 Q111 137 123 131 Q137 136 150 128 Z",
    "M100 26 L64 90 Q75 97 86 93 Q93 98 100 94 Q107 98 114 93 Q125 97 136 90 Z",
  ];
  const neve: Array<[number, number, number]> = [
    [24, 206, 9], [61, 211, 8], [100, 213, 9], [139, 211, 8], [176, 206, 9],
    [38, 166, 7], [70, 170, 6], [100, 172, 7], [130, 170, 6], [162, 166, 7],
    [52, 128, 6], [77, 131, 5], [100, 132, 6], [123, 131, 5], [148, 128, 6],
    [66, 90, 5], [100, 94, 5], [134, 90, 5],
  ];
  const ouropel = ["M68 84 Q100 104 132 80", "M50 122 Q100 148 152 118", "M36 160 Q100 192 166 156", "M28 198 Q100 232 174 196"];
  const fios = ["M64 76 Q100 96 136 72", "M46 112 Q100 136 154 108", "M34 150 Q100 180 166 146", "M26 190 Q100 222 176 186"];
  const luzes: Array<[number, number]> = [];
  fios.forEach((_, j) => {
    const [x0, x1, yb, yc, ye] = [
      [64, 136, 76, 96, 72],
      [46, 154, 112, 136, 108],
      [34, 166, 150, 180, 146],
      [26, 176, 190, 222, 186],
    ][j];
    const n = 4 + j;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      luzes.push([quad(t, x0, 100, x1), quad(t, yb, yc, ye)]);
    }
  });
  const bolas: Array<[number, number, number]> = [
    [86, 64, 5], [114, 60, 4.5], [74, 104, 6], [104, 110, 6.5], [128, 100, 5.5],
    [60, 142, 7], [92, 150, 7.5], [124, 146, 7], [146, 136, 6], [46, 184, 7.5],
    [78, 192, 8], [112, 196, 8], [146, 186, 7.5], [166, 176, 6], [32, 178, 6],
  ];
  return (
    <svg width="100%" height="100%" viewBox={`0 0 ${W_ARVORE} ${H_ARVORE}`}>
      <Definicoes />
      <defs>
        <linearGradient id={idCopa} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={p.copa[0]} />
          <stop offset=".55" stopColor={p.copa[1]} />
          <stop offset="1" stopColor={p.copa[2]} />
        </linearGradient>
      </defs>
      <ellipse cx="100" cy="250" rx="92" ry="7" fill="#9AD8E6" opacity={clara ? 0.2 : 0.35} />
      <rect x="91" y="204" width="18" height="24" rx="2" fill={p.tronco} />
      {camadas.map((d) => (
        <path key={d} d={d} fill={`url(#${idCopa})`} />
      ))}
      {neve.map(([x, y, r], i) => (
        <ellipse key={i} cx={x} cy={y - 1} rx={r} ry={r * 0.42} fill="#FFFFFF" opacity=".95" />
      ))}
      <g stroke={p.ouropel} strokeWidth="2.6" fill="none" strokeDasharray="0.6 3.2" strokeLinecap="round" opacity=".95">
        {ouropel.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g stroke={p.fio} strokeWidth="1" fill="none" opacity=".85">
        {fios.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      {luzes.map(([x, y], i) => (
        <g key={i} className={i % 3 === 0 ? "festa-luz" : i % 3 === 1 ? "festa-luz b" : "festa-luz c"}>
          <circle cx={x} cy={y} r="5.6" fill={i % 2 ? "url(#festa-brilho-gelo)" : "url(#festa-brilho)"} />
          <circle cx={x} cy={y} r="1.8" fill={i % 2 ? "#E6FBFF" : "#FFF1C2"} />
        </g>
      ))}
      {bolas.map(([x, y, r], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={r} fill={p.bolas[i % 3]} />
          <circle cx={x - r * 0.35} cy={y - r * 0.35} r={r * 0.28} fill="#fff" opacity=".75" />
        </g>
      ))}
      {/* A estrela, dourada, com raios e um brilho que respira. */}
      <g className="festa-estrela">
        <circle cx="100" cy="22" r="26" fill="url(#festa-brilho)" opacity={clara ? 0.6 : 1} />
        <g stroke={clara ? "#F3E2A9" : "#F2C45A"} strokeWidth="1.4" strokeLinecap="round" opacity=".8">
          <line x1="100" y1="-2" x2="100" y2="4" />
          <line x1="78" y1="10" x2="72" y2="6" />
          <line x1="122" y1="10" x2="128" y2="6" />
          <line x1="76" y1="30" x2="70" y2="33" />
          <line x1="124" y1="30" x2="130" y2="33" />
        </g>
        <path
          d="M100 6 L104.8 16.6 L116.4 17.6 L107.6 25.2 L110.3 36.6 L100 30.6 L89.7 36.6 L92.4 25.2 L83.6 17.6 L95.2 16.6 Z"
          fill={p.estrela}
          stroke={p.contorno}
          strokeWidth=".8"
        />
      </g>
      {/* Os presentes, azuis e prata. */}
      <Presente x={14} y={214} w={42} h={34} cor={p.presentes[0][0]} fita={p.presentes[0][1]} />
      <Presente x={52} y={226} w={32} h={24} cor={p.presentes[1][0]} fita={p.presentes[1][1]} />
      <Presente x={120} y={220} w={40} h={30} cor={p.presentes[2][0]} fita={p.presentes[2][1]} />
      <Presente x={156} y={232} w={32} h={18} cor={p.presentes[3][0]} fita={p.presentes[3][1]} />
    </svg>
  );
}

/** Um foguete de artifício: raios à volta de um centro, com pontas a brilhar. */
function Foguete({ x, y, r, cor, b }: { x: number; y: number; r: number; cor: string; b?: boolean }) {
  return (
    <g className={b ? "festa-luz b" : "festa-luz"}>
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2;
        const c = Math.cos(a);
        const s = Math.sin(a);
        return (
          <g key={i}>
            <line x1={x + c * r * 0.32} y1={y + s * r * 0.32} x2={x + c * r * 0.86} y2={y + s * r * 0.86} stroke={cor} strokeWidth="1.8" strokeLinecap="round" />
            <circle cx={x + c * r} cy={y + s * r} r="1.8" fill={cor} />
          </g>
        );
      })}
      <circle cx={x} cy={y} r={r * 0.16} fill={cor} />
    </g>
  );
}

function FelizAnoNovo({ clara }: { clara?: boolean }) {
  const ouro = clara ? "#F3E2A9" : "#D4AF37";
  const ciano = clara ? "#BDEFF6" : "#00B4CC";
  const prata = clara ? "#E6ECF2" : "#B8C2CE";
  return (
    <svg width="100%" height="100%" viewBox={`0 0 ${W_ARVORE} ${H_ARVORE}`}>
      <Definicoes />
      <defs>
        <linearGradient id="festa-ouro-texto" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F3D57A" />
          <stop offset=".6" stopColor="#D4AF37" />
          <stop offset="1" stopColor="#A9821F" />
        </linearGradient>
      </defs>
      <Foguete x={56} y={56} r={38} cor={ouro} />
      <Foguete x={150} y={44} r={30} cor={ciano} b />
      <Foguete x={120} y={104} r={20} cor={prata} />
      <Brilho x={18} y={110} r={8} />
      <Brilho x={186} y={96} r={6} b />
      <Brilho x={184} y={238} r={7} />
      <Brilho x={14} y={238} r={5} b />
      {clara ? null : (
        <>
          <text x="100" y="166" textAnchor="middle" fontFamily="var(--font-poppins), sans-serif" fontWeight="600" fontSize="34" fill="#64748B">
            Feliz
          </text>
          <text x="100" y="226" textAnchor="middle" fontFamily="var(--font-poppins), sans-serif" fontWeight="800" fontSize="64" fill="url(#festa-ouro-texto)">
            {ANO_QUE_CHEGA}
          </text>
        </>
      )}
      <path d="M30 246 c 10 -7 18 5 28 -2 s 18 5 28 -2" stroke={ciano} strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M120 250 c 10 -7 18 5 28 -2 s 18 5 28 -2" stroke={ouro} strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <rect x="30" y="140" width="4" height="9" rx="1" fill={ciano} transform="rotate(25 32 144)" />
      <rect x="170" y="130" width="4" height="9" rx="1" fill={ouro} transform="rotate(-30 172 134)" />
    </svg>
  );
}

/** O monte de neve na base do bloco: duas ondas brancas, com um brilho de gelo. */
function MonteDeNeve({ altura }: { altura: number }) {
  return (
    <svg className="festa-monte" width="100%" height={altura} viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id="festa-neve-fundo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E4F4FA" />
          <stop offset="1" stopColor="#F6FCFE" />
        </linearGradient>
      </defs>
      <path d="M0 18 C 120 0 240 24 360 12 S 600 -2 720 14 S 960 28 1080 10 S 1320 0 1440 16 L1440 60 L0 60 Z" fill="url(#festa-neve-fundo)" />
      <path d="M0 18 C 120 0 240 24 360 12 S 600 -2 720 14 S 960 28 1080 10 S 1320 0 1440 16" stroke="#C4E5F1" strokeWidth="1.6" fill="none" />
      <path d="M0 34 C 160 16 280 40 440 28 S 720 12 860 30 S 1140 42 1280 26 S 1400 24 1440 30 L1440 60 L0 60 Z" fill="#FFFFFF" />
      <path d="M0 34 C 160 16 280 40 440 28 S 720 12 860 30 S 1140 42 1280 26 S 1400 24 1440 30" stroke="#BFE2EF" strokeWidth="1.6" fill="none" />
      <path d="M0 37 C 160 19 280 43 440 31 S 720 15 860 33 S 1140 45 1280 29 S 1400 27 1440 33" stroke="#E7F6FB" strokeWidth="3" fill="none" />
    </svg>
  );
}

/** Na passagem de ano: confettis no chão do bloco, em vez de neve. */
function ChaoDeConfettis({ altura }: { altura: number }) {
  const r = semente(31);
  const cores = ["#D4AF37", "#C0C9D4", "#00B4CC", "#E9C46A", "#94A3B8"];
  return (
    <svg className="festa-monte" width="100%" height={altura} viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id="festa-chao" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity=".9" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="1440" height="60" fill="url(#festa-chao)" />
      {Array.from({ length: 90 }, (_, i) => {
        const x = r() * 1440;
        const y = 22 + Math.sqrt(r()) * 36;
        return <rect key={i} x={x} y={y} width="9" height="4" rx="1" fill={cores[i % cores.length]} transform={`rotate(${Math.round(r() * 180)} ${x + 4} ${y + 2})`} opacity=".85" />;
      })}
    </svg>
  );
}

type Lugar = { left: number; top: number; w: number; h: number; clara: boolean };
type Enfeite = { x: number; y: number; t: number };

/*
 * OS RAMOS DOS CANTOS DO BLOCO DO TÍTULO (d173b, a imagem do dono): ramos de
 * pinheiro com geada que entram pelos quatro cantos, com um cordão de luzes
 * quentes e bolas azuis e prateadas. Desenham-se ATRÁS do conteúdo (e, em
 * cima, atrás do menu): passam por trás do botão do WhatsApp, nunca por cima.
 * O tamanho de cada um mede-se: o ramo ocupa um quarto de elipse a partir do
 * canto (largura × altura) que não pode conter texto, botões nem o logótipo;
 * por trás do cartão do formulário pode (não se vê).
 */
type QualCanto = "ce" | "cd" | "be" | "bd";
type Galho = { x0: number; y0: number; cx: number; cy: number; x1: number; y1: number; agulha: number };
type BolaDoRamo = { x: number; y0: number; yc: number; r: number; cor: number };
type Ramalhete = { canto: QualCanto; w: number; h: number; oy: number; bolas: BolaDoRamo[] };

const ANGULOS_DOS_GALHOS = [4, 20, 36, 52, 68, 84];

function galhosDoRamalhete(w: number, h: number): Galho[] {
  const agulha = Math.max(9, Math.min(24, Math.min(w, h) * 0.17));
  return ANGULOS_DOS_GALHOS.map((graus, k) => {
    const a = (graus * Math.PI) / 180;
    const x1 = w * Math.cos(a) * 0.9;
    const y1 = h * Math.sin(a) * 0.9;
    const x0 = -14;
    const y0 = -14;
    // O meio do galho descai um pouco (o peso das agulhas e da neve).
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2 + Math.hypot(x1 - x0, y1 - y0) * 0.08;
    return { x0, y0, cx, cy, x1, y1, agulha: agulha * (k % 2 ? 0.82 : 1) };
  });
}

function pontoDoGalho(g: Galho, t: number) {
  return { x: quad(t, g.x0, g.cx, g.x1), y: quad(t, g.y0, g.cy, g.y1) };
}

/** As bolas candidatas de um ramalhete (penduradas em cima; pousadas em baixo). */
function bolasCandidatas(w: number, h: number, emBaixo: boolean): BolaDoRamo[] {
  const galhos = galhosDoRamalhete(w, h);
  const r = Math.max(6, Math.min(15, Math.min(w, h) * 0.075));
  const pontos: Array<[number, number, number]> = emBaixo
    ? [[1, 0.42, 0], [3, 0.36, 1], [2, 0.55, 0], [4, 0.5, 1]]
    : [[1, 0.72, 0], [2, 0.55, 1], [4, 0.78, 0], [3, 0.88, 1], [0, 0.62, 1]];
  return pontos.map(([g, t, cor], i) => {
    const p = pontoDoGalho(galhos[g], t);
    const fio = emBaixo ? 0 : 8 + ((i * 7) % 18);
    const raio = r * (i % 3 === 2 ? 0.8 : 1);
    return { x: p.x, y0: p.y, yc: p.y + fio + raio + 2, r: raio, cor };
  });
}

/** As agulhas de um galho (e dos seus raminhos), juntas num caminho por cor — poucos elementos, muitos traços. */
function agulhasDoGalho(g: Galho, saida: { verdes: string[]; geada: string[]; neve: string[]; pe: string[] }, raminhos: boolean, semente0: number) {
  const r = semente(semente0);
  const comprimento = Math.hypot(g.x1 - g.x0, g.y1 - g.y0);
  const passos = Math.max(8, Math.round(comprimento / 4.2));
  saida.pe.push(`M${g.x0.toFixed(1)} ${g.y0.toFixed(1)}Q${g.cx.toFixed(1)} ${g.cy.toFixed(1)} ${g.x1.toFixed(1)} ${g.y1.toFixed(1)}`);
  for (let s = 0; s <= passos; s++) {
    const t = s / passos;
    const p = pontoDoGalho(g, t);
    const dx = 2 * (1 - t) * (g.cx - g.x0) + 2 * t * (g.x1 - g.cx);
    const dy = 2 * (1 - t) * (g.cy - g.y0) + 2 * t * (g.y1 - g.cy);
    const n = Math.hypot(dx, dy) || 1;
    const tx = dx / n;
    const ty = dy / n;
    const base = g.agulha * (1 - 0.5 * t);
    for (const lado of [1, -1]) {
      for (const [ao, an, f] of [
        [0.5, 0.86, 1],
        [0.82, 0.5, 0.78],
        [0.2, 0.98, 0.62],
      ] as const) {
        const l = base * f * (0.85 + r() * 0.3);
        const ex = p.x + (tx * ao - ty * lado * an) * l;
        const ey = p.y + (ty * ao + tx * lado * an) * l;
        const seg = `M${p.x.toFixed(1)} ${p.y.toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}`;
        saida.verdes[Math.floor(r() * saida.verdes.length)] += seg;
        // A geada nas pontas de metade das agulhas.
        if (r() < 0.5) saida.geada.push(`M${(p.x + (ex - p.x) * 0.5).toFixed(1)} ${(p.y + (ey - p.y) * 0.5).toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}`);
      }
    }
    // Montinhos de neve pousados por cima do galho.
    if (s % 4 === 2 && t < 0.9) {
      const k = g.agulha * 0.28 * (1 - 0.4 * t);
      const nx2 = p.x + ty * g.agulha * 0.15;
      const ny2 = p.y - Math.abs(tx) * g.agulha * 0.2;
      saida.neve.push(`M${(nx2 - k).toFixed(1)} ${ny2.toFixed(1)}a${k.toFixed(1)} ${(k * 0.7).toFixed(1)} 0 1 1 ${(2 * k).toFixed(1)} 0a${k.toFixed(1)} ${(k * 0.5).toFixed(1)} 0 1 1 ${(-2 * k).toFixed(1)} 0`);
    }
  }
  if (!raminhos) return;
  // Dois raminhos de cada lado, a meio e a dois terços.
  [0.32, 0.5, 0.66, 0.82].forEach((t, i) => {
    const p = pontoDoGalho(g, t);
    const dx = 2 * (1 - t) * (g.cx - g.x0) + 2 * t * (g.x1 - g.cx);
    const dy = 2 * (1 - t) * (g.cy - g.y0) + 2 * t * (g.y1 - g.cy);
    const a = Math.atan2(dy, dx) + (i % 2 ? 0.6 : -0.6);
    const l = comprimento * (0.34 - t * 0.12);
    const x1 = p.x + Math.cos(a) * l;
    const y1 = p.y + Math.sin(a) * l;
    agulhasDoGalho(
      { x0: p.x, y0: p.y, cx: (p.x + x1) / 2, cy: (p.y + y1) / 2 + l * 0.06, x1, y1, agulha: g.agulha * 0.78 },
      saida,
      false,
      semente0 * 7 + i,
    );
  });
}

function GalhosDoRamalhete({ galhos, anoNovo }: { galhos: Galho[]; anoNovo: boolean }) {
  if (anoNovo) {
    // Na passagem de ano, os galhos são serpentinas onduladas, em ouro, ciano e prata.
    const cores = ["#D4AF37", "#00B4CC", "#B8C2CE"];
    return (
      <g>
        {galhos.map((g, k) => {
          const passos = 60;
          const pts: string[] = [];
          for (let s = 0; s <= passos; s++) {
            const t = s / passos;
            const p = pontoDoGalho(g, t);
            const dx = 2 * (1 - t) * (g.cx - g.x0) + 2 * t * (g.x1 - g.cx);
            const dy = 2 * (1 - t) * (g.cy - g.y0) + 2 * t * (g.y1 - g.cy);
            const n = Math.hypot(dx, dy) || 1;
            const o = Math.sin(t * 16 + k) * g.agulha * 0.4;
            pts.push(`${(p.x - (dy / n) * o).toFixed(1)},${(p.y + (dx / n) * o).toFixed(1)}`);
          }
          return <polyline key={k} points={pts.join(" ")} stroke={cores[k % 3]} strokeWidth={Math.max(2.2, g.agulha * 0.18)} fill="none" strokeLinecap="round" />;
        })}
      </g>
    );
  }
  const saida = { verdes: ["", "", "", ""], geada: [] as string[], neve: [] as string[], pe: [] as string[] };
  galhos.forEach((g, k) => agulhasDoGalho(g, saida, true, 101 + k));
  const espessura = Math.max(1.5, galhos[0].agulha * 0.12);
  const tons = ["#134F3F", "#1C6A53", "#2A8467", "#3F9E7E"];
  return (
    <g strokeLinecap="round" fill="none">
      <path d={saida.pe.join("")} stroke="#123F33" strokeWidth={galhos[0].agulha * 0.9} opacity=".85" />
      {saida.verdes.map((d, i) => (
        <path key={i} d={d} stroke={tons[i]} strokeWidth={espessura} />
      ))}
      <path d={saida.geada.join("")} stroke="#F2FAFD" strokeWidth={espessura * 0.95} opacity=".85" />
      <path d={saida.neve.join("")} fill="#FFFFFF" stroke="none" opacity=".95" />
    </g>
  );
}

function RamalheteDoCanto({ r, anoNovo }: { r: Ramalhete; anoNovo: boolean }) {
  const emBaixo = r.canto[0] === "b";
  const aDireita = r.canto[1] === "d";
  const galhos = galhosDoRamalhete(r.w, r.h);
  const larg = r.w + 60;
  const alt = r.h + 70;
  // Desenha-se sempre o canto de cima à esquerda; os outros são o mesmo ao espelho.
  const espelho = `scale(${aDireita ? -1 : 1}, ${emBaixo ? -1 : 1})`;
  const luzes: Array<[number, number]> = [];
  for (const k of [1, 3]) {
    // Oito luzes por galho, do pé até perto da ponta.
    for (let n = 0; n < 8; n++) {
      const p = pontoDoGalho(galhos[k], 0.12 + n * 0.105);
      luzes.push([p.x, p.y + 3]);
    }
  }
  const caixa: React.CSSProperties = {
    position: "absolute",
    width: larg,
    height: alt,
    transform: espelho,
    [aDireita ? "right" : "left"]: -20,
    [emBaixo ? "bottom" : "top"]: emBaixo ? -20 : r.oy - 20,
  };
  const vista = `-20 -20 ${larg} ${alt}`;
  return (
    <>
      {/* Os galhos numa camada própria (não se voltam a pintar); as luzes e as bolas noutra. */}
      <div style={{ ...caixa, willChange: "transform" }}>
        <svg width={larg} height={alt} viewBox={vista}>
          <GalhosDoRamalhete galhos={galhos} anoNovo={anoNovo} />
        </svg>
      </div>
      <div style={caixa}>
        <svg width={larg} height={alt} viewBox={vista}>
          <Definicoes />
          {anoNovo ? null : (
            <g stroke="#5B4A2E" strokeWidth="1" fill="none" opacity=".55">
              {[1, 3].map((k) => (
                <path key={k} d={`M${galhos[k].x0} ${galhos[k].y0 + 3} Q${galhos[k].cx} ${galhos[k].cy + 3} ${galhos[k].x1} ${galhos[k].y1 + 3}`} />
              ))}
            </g>
          )}
          {luzes.map(([x, y], i) => (
            <Lampada key={i} x={x} y={y} i={i} />
          ))}
          {r.bolas.map((b, i) => {
            const cor = anoNovo ? (b.cor ? "url(#festa-bola-prata)" : "url(#festa-ouro)") : b.cor ? "url(#festa-bola-prata)" : "url(#festa-bola-azul)";
            // Ao espelho, o brilho da bola volta a ficar em cima.
            return emBaixo ? (
              <g key={i}>
                <circle cx={b.x} cy={b.yc} r={b.r} fill={cor} />
                <circle cx={b.x - b.r * 0.33} cy={b.yc + b.r * 0.33} r={b.r * 0.24} fill="#fff" opacity=".75" />
              </g>
            ) : (
              <BolaPendurada key={i} x={b.x} y0={b.y0} yc={b.yc} r={b.r} cor={cor} />
            );
          })}
        </svg>
      </div>
    </>
  );
}

type Cena = { lugar: Lugar | null; enfeites: Enfeite[]; ramos: Ramalhete[]; z: number };

/** O bloco do primeiro ecrã: a <section> do título (ou o antepassado que ocupa a largura toda). */
function encontrarHeroi(h1: HTMLElement): HTMLElement | null {
  const largura = document.documentElement.clientWidth;
  const s = h1.closest("section");
  if (s instanceof HTMLElement && s.getBoundingClientRect().width >= largura * 0.9 && !s.closest("header")) return s;
  let el: HTMLElement | null = h1;
  while (el && el.parentElement && el.parentElement.tagName !== "MAIN") {
    const pai: HTMLElement = el.parentElement;
    if (el.getBoundingClientRect().width >= largura * 0.9 && pai.getBoundingClientRect().height > el.getBoundingClientRect().height * 1.3) return el;
    el = pai;
  }
  return null;
}

/**
 * A camada vai ATRÁS do conteúdo do bloco: se o conteúdo tem `z-index` (z-10
 * na inicial), por baixo dele e por cima dos fundos; senão, -1 dentro do bloco
 * isolado (que passa a desenhar os seus filhos à parte, sem sair de lá).
 */
function zDaCamada(heroi: HTMLElement, h1: HTMLElement) {
  const filho = Array.from(heroi.children).find((c) => c.contains(h1));
  if (!filho) return -1;
  const cs = getComputedStyle(filho);
  const z = parseInt(cs.zIndex, 10);
  return cs.position !== "static" && Number.isFinite(z) && z >= 2 ? 1 : -1;
}

/** As bandas da silhueta (em unidades da caixa 200 × 260): a estrela, a copa em camadas, os presentes. */
const SILHUETA_ARVORE: Array<[number, number, number, number]> = [
  [0, 42, 76, 124],
  [42, 92, 62, 138],
  [92, 132, 48, 152],
  [132, 172, 34, 166],
  [172, 214, 20, 180],
  [206, 252, 12, 190],
];
const SILHUETA_ANO_NOVO: Array<[number, number, number, number]> = [
  [10, 100, 16, 192],
  [100, 252, 8, 192],
];

/**
 * Onde pôr a árvore (ou o «Feliz 2027») e de que tamanho são os ramos dos
 * cantos. Mede-se o bloco do título numa grelha de pontos (o que está em cada
 * um: nada, texto, botão, o cartão do formulário, a letra grande do título) e
 * procura-se a MAIOR árvore que cabe:
 *  - no computador, na margem à direita do formulário (como na imagem do
 *    dono) — pode ficar com um bocado por trás do cartão, que a tapa, e com a
 *    ponta direita fora do ecrã, mas a estrela vê-se sempre; se a margem for
 *    estreita, ao lado do título;
 *  - senão (telemóvel), «clara», por trás da letra grande do título — nunca
 *    por trás de texto pequeno, de um botão ou de um campo.
 */
function medirCena(heroi: HTMLElement, h1: HTMLElement, epoca: EpocaFestiva): Omit<Cena, "z"> {
  const sonda = criarSonda();
  const hr = heroi.getBoundingClientRect();
  const largura = document.documentElement.clientWidth;
  const telemovel = largura < 640;
  const menu = alturaDoMenu();
  const c = telemovel ? 8 : 12;
  const x0 = Math.max(hr.left, 0);
  const x1 = Math.min(hr.right, largura);
  const y0 = Math.max(hr.top, 0);
  const y1 = Math.min(hr.bottom, window.innerHeight) - 2;
  const nx = Math.floor((x1 - x0) / c);
  const ny = Math.floor((y1 - y0) / c);
  if (nx < 6 || ny < 6) return { lugar: null, enfeites: [], ramos: [] };
  const est = new Uint8Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) est[j * nx + i] = sonda(x0 + i * c + c / 2, y0 + j * c + c / 2);
  // A árvore fica por baixo do menu (as bolas dos ramos ficam à frente, é a mesma festa).
  const jMin = Math.max(0, Math.ceil((menu + (telemovel ? 14 : 24) - y0) / c));

  // Imagens integrais: quantas células de cada tipo há num retângulo, em quatro contas.
  const integral = (f: (i: number, j: number) => boolean) => {
    const I = new Int32Array((nx + 1) * (ny + 1));
    for (let j = 0; j < ny; j++) {
      let linha = 0;
      for (let i = 0; i < nx; i++) {
        linha += f(i, j) ? 1 : 0;
        I[(j + 1) * (nx + 1) + i + 1] = I[j * (nx + 1) + i + 1] + linha;
      }
    }
    return I;
  };
  const soma = (I: Int32Array, ia: number, ja: number, ib: number, jb: number) =>
    I[jb * (nx + 1) + ib] - I[ja * (nx + 1) + ib] - I[jb * (nx + 1) + ia] + I[ja * (nx + 1) + ia];
  // Uma célula de folga à volta do que está ocupado.
  const perto = (i: number, j: number, ok: (e: number) => boolean) => {
    for (let b = -1; b <= 1; b++)
      for (let a = -1; a <= 1; a++) {
        const ii = i + a;
        const jj = j + b;
        if (ii >= 0 && jj >= 0 && ii < nx && jj < ny && ok(est[jj * nx + ii])) return true;
      }
    return false;
  };
  const proibidoInteira = integral((i, j) => perto(i, j, (e) => e === 1 || e === 3));
  const proibidoClara = integral((i, j) => perto(i, j, (e) => e === 1));
  const escondido = integral((i, j) => est[j * nx + i] === 2);

  const caixa = h1.getBoundingClientRect();
  const sil = epoca === "natal" ? SILHUETA_ARVORE : SILHUETA_ANO_NOVO;
  type Achado = { x: number; y: number; w: number; h: number };
  const procurar = (
    proibido: Int32Array,
    hMax: number,
    hMin: number,
    ancora: (w: number, h: number) => [number, number],
    opcoes: { cxMin?: number; foraMax?: number; escondidoMax?: number } = {},
  ): Achado | null => {
    const foraMax = opcoes.foraMax ?? 0;
    for (let h = Math.min(hMax, (ny - jMin - 1) * c); h >= hMin; h -= 8) {
      const w = (h * W_ARVORE) / H_ARVORE;
      const wc = Math.ceil(w / c);
      const hc = Math.ceil(h / c);
      const [ax, ay] = ancora(w, h);
      let melhor: [number, number] | null = null;
      let melhorD = Infinity;
      for (let j = jMin; j + hc <= ny; j++) {
        for (let i = 0; i + Math.ceil(wc * (1 - foraMax)) <= nx; i++) {
          const cx = x0 + i * c + w / 2;
          if (opcoes.cxMin !== undefined && cx < opcoes.cxMin) continue;
          let area = 0;
          let esc = 0;
          let ok = true;
          for (let b = 0; b < sil.length && ok; b++) {
            const [sy0, sy1, sx0, sx1] = sil[b];
            const ia = i + Math.floor(((sx0 / W_ARVORE) * w) / c);
            const ibSem = i + Math.ceil(((sx1 / W_ARVORE) * w) / c);
            const ib = Math.min(nx, ibSem);
            const ja = j + Math.floor(((sy0 / H_ARVORE) * h) / c);
            const jb = Math.min(ny, j + Math.ceil(((sy1 / H_ARVORE) * h) / c));
            // A estrela vê-se sempre: nem fora do ecrã, nem por trás do cartão.
            if (b === 0 && ibSem > nx) ok = false;
            if (ia >= nx) continue;
            if (soma(proibido, ia, ja, ib, jb) > 0) ok = false;
            const e = soma(escondido, ia, ja, ib, jb);
            if (b === 0 && e > 0) ok = false;
            area += (ibSem - ia) * (jb - ja);
            esc += e + (ibSem - ib) * (jb - ja);
          }
          if (!ok || esc > area * (opcoes.escondidoMax ?? 0.35)) continue;
          const cy = y0 + j * c + h / 2;
          const d = Math.hypot(cx - ax, cy - ay);
          if (d < melhorD) {
            melhorD = d;
            melhor = [x0 + i * c, y0 + j * c];
          }
        }
      }
      if (melhor) return { x: melhor[0], y: melhor[1], w: Math.round(w), h };
    }
    return null;
  };

  let achado: Achado | null = null;
  let clara = false;
  if (!telemovel) {
    // 1. Na margem à direita do que a página mostra (o formulário), como na imagem do dono.
    let fimDoConteudo = 0;
    for (let j = jMin; j < ny; j++) for (let i = 0; i < nx; i++) if (est[j * nx + i] !== 0) fimDoConteudo = Math.max(fimDoConteudo, x0 + (i + 1) * c);
    const margem = x1 - fimDoConteudo;
    if (margem >= 90) {
      achado = procurar(proibidoInteira, 520, 220, (w, h) => [x1 - w * 0.4, y1 - h / 2], {
        cxMin: fimDoConteudo - 10,
        foraMax: 0.22,
        escondidoMax: 0.5,
      });
    }
    // 2. Inteira, ao lado do título: o mais perto possível da ponta direita das letras.
    if (!achado) {
      const fim = Math.max(...Array.from(h1.getClientRects()).map((r) => r.right), caixa.right * 0.6);
      achado = procurar(proibidoInteira, 440, 170, (w, h) => [fim + w / 2 + 16, caixa.top + h / 2 - 20]);
    }
  }
  if (!achado) {
    clara = true;
    // 3. Clara, por trás do título, encostada à direita do bloco do título.
    const direita = Math.min(hr.right, largura) - 8;
    achado = procurar(proibidoClara, telemovel ? 300 : 360, telemovel ? 104 : 140, (w, h) => [direita - w / 2, caixa.top + h / 2]);
  }

  // Os ramos dos cantos: o maior quarto de elipse sem nada por dentro (nem a árvore).
  const bloqueadas: Array<[number, number]> = [];
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const x = x0 + i * c + c / 2;
      const y = y0 + j * c + c / 2;
      const naArvore = achado && x > achado.x - 6 && x < achado.x + achado.w + 6 && y > achado.y - 6 && y < achado.y + achado.h + 6;
      if (naArvore || perto(i, j, (e) => e === 1 || e === 3)) bloqueadas.push([x - hr.left, y - hr.top]);
    }
  const W = hr.width;
  const H = hr.height;
  const ramos: Ramalhete[] = [];
  const cantos: QualCanto[] = telemovel ? [] : ["ce", "cd", "be", "bd"];
  // No telemóvel os de cima começam por baixo do menu (o logótipo e a conta ocupam os cantos).
  const oyCima = telemovel ? Math.max(0, menu - hr.top) : 0;
  const fundoVisivel = hr.bottom <= window.innerHeight - 2;
  for (const canto of cantos) {
    const emBaixo = canto[0] === "b";
    if (emBaixo && !fundoVisivel) continue;
    const local = (x: number, y: number): [number, number] => [canto[1] === "d" ? W - x : x, emBaixo ? H - y : y - oyCima];
    const pontos = bloqueadas.map(([x, y]) => local(x, y)).filter(([x, y]) => x >= -2 && y >= -2);
    let melhor: { w: number; h: number } | null = null;
    const maxW = telemovel ? 150 : 380;
    const maxH = telemovel ? 120 : 360;
    const minLado = telemovel ? 50 : 80;
    for (let w = maxW; w >= minLado; w -= 10) {
      for (let h = maxH; h >= minLado; h -= 10) {
        if (Math.max(w, h) > 4.5 * Math.min(w, h)) continue;
        if (melhor && w * h <= melhor.w * melhor.h) break;
        const livre = pontos.every(([x, y]) => (x / w) ** 2 + (y / h) ** 2 >= 1);
        if (livre) {
          melhor = { w, h };
          break;
        }
      }
    }
    if (!melhor) continue;
    // Cada bola só fica se o sítio dela também estiver livre.
    const bolas = bolasCandidatas(melhor.w, melhor.h, emBaixo).filter((b) =>
      pontos.every(([x, y]) => Math.abs(x - b.x) > b.r + 4 || y < b.y0 - 2 || y > b.yc + b.r + 4),
    );
    ramos.push({ canto, w: melhor.w, h: melhor.h, oy: oyCima, bolas });
  }

  // Os enfeites soltos no fundo (cristais de neve, ou brilhos no ano novo), só em células livres.
  const enfeites: Enfeite[] = [];
  const r = semente(epoca === "natal" ? 12 : 31);
  const quantos = telemovel ? 9 : 22;
  for (let tentativa = 0; tentativa < 600 && enfeites.length < quantos; tentativa++) {
    const i = Math.floor(r() * nx);
    const j = jMin + Math.floor(r() * (ny - jMin));
    if (perto(i, j, (e) => e !== 0)) continue;
    const x = x0 + i * c + c / 2;
    const y = y0 + j * c + c / 2;
    if (achado && x > achado.x - 10 && x < achado.x + achado.w + 10 && y > achado.y - 10 && y < achado.y + achado.h + 10) continue;
    if (enfeites.some((e) => Math.hypot(e.x + hr.left - x, e.y + hr.top - y) < 60)) continue;
    enfeites.push({ x: x - hr.left, y: y - hr.top, t: 5 + r() * 7 });
  }
  return {
    lugar: achado ? { left: Math.round(achado.x - hr.left), top: Math.round(achado.y - hr.top), w: achado.w, h: achado.h, clara } : null,
    enfeites,
    ramos,
  };
}

/** A geada: pontinhos brancos espalhados, só a aclarar (nunca tira contraste ao texto). */
function Geada() {
  const r = semente(77);
  return (
    <svg width="100%" height="100%" style={{ position: "absolute", inset: 0 }} aria-hidden>
      <defs>
        <pattern id="festa-geada" width="140" height="140" patternUnits="userSpaceOnUse">
          {Array.from({ length: 26 }, (_, i) => (
            <circle key={i} cx={Math.round(r() * 140)} cy={Math.round(r() * 140)} r={0.6 + r() * 1.3} fill="#FFFFFF" opacity={0.5 + r() * 0.5} />
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#festa-geada)" />
    </svg>
  );
}

function CenaDoHeroi({ epoca, caminho }: { epoca: EpocaFestiva; caminho: string }) {
  const [heroi, setHeroi] = useState<HTMLElement | null>(null);
  const [cena, setCena] = useState<Cena | null>(null);

  useEffect(() => {
    let vivo = true;
    let alvo: HTMLElement | null = null;
    let antes: { isolation: string; position: string } | null = null;
    let espera = 0;
    const medir = () => {
      if (!vivo) return;
      const h1 = document.querySelector("main h1");
      if (!(h1 instanceof HTMLElement)) return;
      const novo = encontrarHeroi(h1);
      if (!novo) return;
      if (novo !== alvo) {
        if (alvo && antes) Object.assign(alvo.style, antes);
        alvo = novo;
        antes = { isolation: novo.style.isolation, position: novo.style.position };
        // Isolado, o bloco desenha a camada atrás dos seus filhos sem sair dele. Não muda o lugar de nada.
        novo.style.isolation = "isolate";
        if (getComputedStyle(novo).position === "static") novo.style.position = "relative";
        setHeroi(novo);
      }
      // Só se mede com a página no topo: o primeiro ecrã tem de estar à vista.
      if (window.scrollY > 4) return;
      setCena({ ...medirCena(novo, h1, epoca), z: zDaCamada(novo, h1) });
    };
    const adiado = () => {
      window.clearTimeout(espera);
      espera = window.setTimeout(medir, 250);
    };
    setCena(null);
    const tempos = [120, 700, 1600].map((ms) => window.setTimeout(medir, ms));
    void document.fonts?.ready.then(() => window.setTimeout(medir, 50));
    const h1 = document.querySelector("main h1");
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(adiado) : null;
    if (h1 && ro) ro.observe(h1);
    window.addEventListener("resize", adiado);
    const aoSubir = () => {
      if (window.scrollY <= 4) adiado();
    };
    window.addEventListener("scroll", aoSubir, { passive: true });
    return () => {
      vivo = false;
      tempos.forEach((t) => window.clearTimeout(t));
      window.clearTimeout(espera);
      ro?.disconnect();
      window.removeEventListener("resize", adiado);
      window.removeEventListener("scroll", aoSubir);
      if (alvo && antes) Object.assign(alvo.style, antes);
      setHeroi(null);
    };
  }, [caminho, epoca]);

  if (!heroi || !cena) return null;
  const natal = epoca === "natal";
  const telemovel = document.documentElement.clientWidth < 640;
  const l = cena.lugar;
  return createPortal(
    <div className="festa-heroi" style={{ zIndex: cena.z }} aria-hidden>
      {/* O azul-gelo, no bloco inteiro e muito claro; mais branco em baixo, onde está a neve. */}
      <div
        className="festa-tinta"
        style={{
          background: natal
            ? "linear-gradient(180deg, rgba(206,236,248,.5) 0%, rgba(222,242,251,.3) 35%, rgba(230,245,252,.22) 70%, rgba(255,255,255,.5) 100%)"
            : "linear-gradient(180deg, rgba(222,228,242,.55) 0%, rgba(236,240,248,.3) 35%, rgba(244,246,251,.2) 100%)",
        }}
      />
      <Geada />
      {cena.enfeites.map((e, i) => (
        <div key={i} style={{ position: "absolute", left: e.x - e.t, top: e.y - e.t, width: e.t * 2, height: e.t * 2, opacity: 0.8 }}>
          {natal ? (
            <Cristal tam={e.t * 2} cor="#A9DFEA" />
          ) : (
            <svg width={e.t * 2} height={e.t * 2} viewBox="-10 -10 20 20">
              <Definicoes />
              <Brilho x={0} y={0} r={9} b={i % 2 === 1} cor={i % 3 === 0 ? "#C0C9D4" : "url(#festa-ouro)"} />
            </svg>
          )}
        </div>
      ))}
      {natal ? <MonteDeNeve altura={telemovel ? 40 : 70} /> : <ChaoDeConfettis altura={telemovel ? 30 : 46} />}
      {l ? (
        <div className="festa-arvore" style={{ left: l.left, top: l.top, width: l.w, height: l.h, opacity: l.clara ? 0.8 : 1 }}>
          {natal ? <Arvore clara={l.clara} /> : <FelizAnoNovo clara={l.clara} />}
        </div>
      ) : null}
      {cena.ramos.map((r) => (
        <RamalheteDoCanto key={r.canto} r={r} anoNovo={!natal} />
      ))}
    </div>,
    heroi,
  );
}

/** A inicial e as páginas de serviço (e das cidades de cada serviço) levam a árvore. */
const COM_ARVORE = [
  "/recolha-",
  "/esvaziamento-",
  "/mudancas",
  "/pequenas-mudancas",
  "/transporte-de-moveis",
  "/retirar-moveis-velhos",
  "/servicos",
  "/orcamento-recolha-lisboa",
];

export function temArvore(caminho: string): boolean {
  return caminho === "/" || COM_ARVORE.some((p) => caminho === p || caminho.startsWith(p));
}

export default function DecoracaoFestiva({
  epoca,
  caminho,
  grinalda,
}: {
  epoca: EpocaFestiva;
  caminho: string;
  grinalda: OndeVaiAGrinalda;
}) {
  // A neve e a grinalda pendurados no <body> (as posições contam-se a partir do
  // topo do documento); o cenário vai para dentro do bloco do título. Na inicial
  // e nas páginas de serviço não há grinalda de lado a lado: os ramos estão nos
  // cantos do bloco do título, como na imagem do dono (d173b).
  const cenario = temArvore(caminho);
  return (
    <>
      {createPortal(
        <>
          <style dangerouslySetInnerHTML={{ __html: ESTILO }} />
          {cenario ? (
            <Grinalda epoca={epoca} onde="cantos" caminho={caminho} soTelemovel />
          ) : (
            <Grinalda epoca={epoca} onde={grinalda} caminho={caminho} />
          )}
          <Queda epoca={epoca} />
        </>,
        document.body,
      )}
      {cenario ? <CenaDoHeroi epoca={epoca} caminho={caminho} /> : null}
    </>
  );
}
