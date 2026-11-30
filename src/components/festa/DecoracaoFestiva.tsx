"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { EpocaFestiva } from "@/lib/epoca-das-festas";
import { ANO_QUE_CHEGA } from "@/lib/epoca-das-festas";

/*
 * A DECORAÇÃO DA ÉPOCA NO SITE — d173 (30-11-2026, pedido do dono).
 *
 * Três camadas, todas `pointer-events: none` e `aria-hidden` — nunca tapam um
 * botão, um campo do simulador ou o formulário, e o leitor de ecrã não as lê:
 *   1. a neve (no Natal) ou as serpentinas a cair (na passagem de ano), poucas,
 *      leves, por cima de tudo menos do menu, da barra de baixo e da faixa dos
 *      cookies;
 *   2. a grinalda de pinheiro com bolas azuis e prateadas e luzes, pendurada
 *      por baixo do menu — sobe com a página, não fica a tapar o que se lê;
 *   3. a árvore com a estrela e os presentes ao lado do título (só na inicial
 *      e nas páginas de serviço): no espaço livre à direita da primeira linha
 *      do <h1>, medida no ecrã. Se não houver espaço, não aparece — nunca
 *      empurra nem tapa o formulário.
 *
 * Tudo em SVG desenhado aqui e CSS, sem imagens: este ficheiro é carregado à
 * parte, depois de a página aparecer (SiteChrome, `dynamic`), e só na época —
 * o primeiro ecrã e o LCP não mudam. Com «reduzir movimento» fica a decoração
 * parada. Ao imprimir, não sai.
 */

const ESTILO = `
.festa-camada{position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:45}
.festa-queda{position:absolute;top:-24px;will-change:transform;animation:festa-cair linear infinite}
.festa-balanco{display:block;animation:festa-balanco ease-in-out infinite alternate}
.festa-ponto{display:block;border-radius:9999px;background:#fff;background:radial-gradient(circle at 35% 35%,#fff 0 45%,#E3F6FA 70%,#CDEFF5 100%);box-shadow:0 0 0 1px rgba(0,150,180,.2),0 1px 4px rgba(0,122,140,.32)}
.festa-cristal{display:block}
.festa-papel{display:block;border-radius:1px}
.festa-grinalda{position:absolute;left:0;right:0;pointer-events:none;z-index:45;overflow:hidden}
.festa-fio{z-index:60}
.festa-luz{animation:festa-piscar 2.8s ease-in-out infinite}
.festa-luz.b{animation-delay:-1.4s}
.festa-arvore{position:absolute;pointer-events:none;z-index:1}
.festa-estrela{transform-origin:60px 15px;animation:festa-estrela 3.6s ease-in-out infinite}
@keyframes festa-cair{from{transform:translate3d(0,0,0)}to{transform:translate3d(0,calc(100vh + 48px),0)}}
@keyframes festa-balanco{from{transform:translateX(-14px)}to{transform:translateX(14px)}}
@keyframes festa-piscar{0%,100%{opacity:1}50%{opacity:.35}}
@keyframes festa-estrela{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.82;transform:scale(.94)}}
@keyframes festa-rodar{from{transform:rotate(0)}to{transform:rotate(360deg)}}
@media (max-width:639px){.festa-queda:nth-child(even){display:none}}
@media (prefers-reduced-motion:reduce){
  .festa-queda{animation:none;transform:translate3d(0,var(--festa-y),0)}
  .festa-balanco,.festa-luz,.festa-estrela,.festa-papel{animation:none}
}
html[data-tema="escuro"] .festa-ponto{box-shadow:0 0 4px rgba(255,255,255,.35)}
@media print{.festa-camada,.festa-grinalda,.festa-arvore{display:none!important}}
`;

/** Números «ao acaso» mas sempre os mesmos (a neve não salta de sítio entre páginas). */
function semente(n: number) {
  let s = n * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

type Floco = { x: number; tam: number; dur: number; atraso: number; balanco: number; y: number; cristal: boolean; cor: string; roda: number };

function flocos(quantos: number, anoNovo: boolean): Floco[] {
  const r = semente(anoNovo ? 2027 : 1225);
  const cores = ["#D4AF37", "#C0C9D4", "#00B4CC", "#E9C46A", "#94A3B8"];
  return Array.from({ length: quantos }, (_, i) => ({
    x: Math.round(r() * 1000) / 10,
    tam: anoNovo ? 5 + r() * 4 : 3.5 + r() * 5.5,
    dur: anoNovo ? 16 + r() * 12 : 11 + r() * 13,
    atraso: -r() * 24,
    balanco: 3 + r() * 4,
    y: Math.round(r() * 95),
    cristal: !anoNovo && i % 4 === 0,
    cor: cores[i % cores.length],
    roda: 3 + r() * 4,
  }));
}

function Cristal({ tam }: { tam: number }) {
  // Um floco de seis braços, fino, em ciano muito claro.
  const bracos = [0, 60, 120];
  return (
    <svg className="festa-cristal" width={tam} height={tam} viewBox="-10 -10 20 20" aria-hidden>
      <g stroke="#8ED7E6" strokeWidth="1.3" strokeLinecap="round" fill="none">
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
  const lista = flocos(anoNovo ? 18 : 30, anoNovo);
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
              opacity: anoNovo ? 0.8 : f.cristal ? 0.9 : 0.75,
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
            ) : f.cristal ? (
              <Cristal tam={Math.round(f.tam * 2.4)} />
            ) : (
              <span className="festa-ponto" style={{ width: f.tam, height: f.tam }} />
            )}
          </span>
        </span>
      ))}
    </div>
  );
}

/* ── A grinalda ─────────────────────────────────────────────────────────── */

const PASSO = 168;
const CORES_DAS_BOLAS = ["url(#festa-bola-azul)", "url(#festa-bola-prata)", "url(#festa-bola-marca)"];

function Definicoes() {
  return (
    <defs>
      <linearGradient id="festa-pinho" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#1C7A63" />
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
      <linearGradient id="festa-ouro" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#F8DC84" />
        <stop offset="1" stopColor="#C9971C" />
      </linearGradient>
    </defs>
  );
}

/** A altura da grinalda (no computador; no telemóvel, a 70 %). */
const ALTURA_DA_GRINALDA = 54;

/** y da curva da grinalda (quadrática de 0→PASSO, a meio desce até y = 28) em x. */
function yNaCurva(x: number) {
  const t = x / PASSO;
  return (1 - t) * (1 - t) * 4 + 2 * (1 - t) * t * 52 + t * t * 4;
}

function Luz({ x, b }: { x: number; b?: boolean }) {
  const y = yNaCurva(x) + 1.5;
  return (
    <g className={b ? "festa-luz b" : "festa-luz"}>
      <circle cx={x} cy={y} r="6" fill="url(#festa-brilho)" />
      <circle cx={x} cy={y} r="2" fill="#FFE9A8" />
    </g>
  );
}

/** O laço onde dois ramos se encontram: azul, com as pontas a cair. */
function Laco() {
  return (
    <g>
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

function SwagDeNatal({ i }: { i: number }) {
  const meio = PASSO / 2;
  const d = `M0 4 Q${meio} 52 ${PASSO} 4`;
  return (
    <g transform={`translate(${i * PASSO} 0)`}>
      {/* O ramo de pinheiro: o tom de fundo, as agulhas claras e as escuras. */}
      <path d={d} stroke="url(#festa-pinho)" strokeWidth="9" fill="none" strokeLinecap="round" />
      <path d={d} stroke="#2F9A79" strokeWidth="13" fill="none" strokeDasharray="1.3 2.9" opacity=".75" />
      <path d={d} stroke="#08382F" strokeWidth="7" fill="none" strokeDasharray="1 2.1" strokeDashoffset="1.4" opacity=".6" />
      <path d={d} stroke="#4FB592" strokeWidth="3" fill="none" strokeDasharray="0.8 4.3" strokeDashoffset="3" opacity=".7" />
      {/* A bola pendurada a meio, azul, prata ou da cor da marca. */}
      <line x1={meio} y1="31" x2={meio} y2="36" stroke="#AEB9C6" strokeWidth="1" />
      <rect x={meio - 2} y="34.4" width="4" height="2.8" rx=".6" fill="#C9A43A" />
      <circle cx={meio} cy="43.4" r="6.6" fill={CORES_DAS_BOLAS[i % CORES_DAS_BOLAS.length]} />
      <circle cx={meio - 2.2} cy="41.2" r="1.5" fill="#fff" opacity=".7" />
      <Luz x={24} />
      <Luz x={52} b />
      <Luz x={116} b />
      <Luz x={144} />
      <Laco />
    </g>
  );
}

function Brilho({ x, y, r, b }: { x: number; y: number; r: number; b?: boolean }) {
  // Uma estrela de quatro pontas, fina.
  const d = `M${x} ${y - r} Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y} Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r} Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y} Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r} Z`;
  return <path className={b ? "festa-luz b" : "festa-luz"} d={d} fill="url(#festa-ouro)" />;
}

function SwagDeAnoNovo({ i }: { i: number }) {
  const meio = PASSO / 2;
  const cores = ["#D4AF37", "#00B4CC", "#B8C2CE"];
  const c1 = cores[i % 3];
  const c2 = cores[(i + 1) % 3];
  return (
    <g transform={`translate(${i * PASSO} 0)`}>
      {/* O fio prateado, as serpentinas encaracoladas e os brilhos. */}
      <path d={`M0 3 Q${meio} 30 ${PASSO} 3`} stroke="#C3CCD6" strokeWidth="1.4" fill="none" />
      <path d={`M${meio} 16 c 8 4 -7 8 1 12 s -7 8 1 12`} stroke={c1} strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d={`M${meio - 44} 11 c 6 3 -6 7 1 10 s -5 6 1 9`} stroke={c2} strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d={`M${meio + 44} 11 c -6 3 6 7 -1 10 s 5 6 -1 9`} stroke={c2} strokeWidth="2" fill="none" strokeLinecap="round" />
      <Brilho x={meio - 22} y={30} r={5} />
      <Brilho x={meio + 24} y={26} r={4} b />
      <circle cx={meio + 64} cy={16} r="1.6" fill="#D4AF37" />
      <circle cx={meio - 66} cy={14} r="1.4" fill="#C0C9D4" />
      <rect x={meio + 12} y={36} width="2.6" height="6" rx="1" fill="#00B4CC" transform={`rotate(28 ${meio + 13} 39)`} />
      <rect x={meio - 36} y={34} width="2.6" height="6" rx="1" fill="#D4AF37" transform={`rotate(-24 ${meio - 35} 37)`} />
    </g>
  );
}

/** No telemóvel a grinalda fica a 70 % — o espaço entre o menu e o título é menor. */
function escalaDaGrinalda(largura: number) {
  return largura < 640 ? 0.7 : 1;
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
          <circle
            cx={x}
            cy={3 + 8 * (x / PASSO) * (1 - x / PASSO) * 2}
            r="1.3"
            fill={j % 2 ? "#BFEFF7" : "#FFE9A8"}
          />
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

/**
 * Onde se pendura: por baixo do menu nas páginas públicas (há espaço entre o
 * menu e o título), ou um fio fino no topo nos painéis, no simulador e nas
 * páginas sem menu — aí o conteúdo começa logo por baixo e nada o pode tapar.
 */
export type OndeVaiAGrinalda = "sob-o-menu" | "fio-no-topo";

/**
 * A faixa por baixo do menu está vazia? Numa página pública cujo conteúdo
 * comece logo por baixo do menu, a grinalda passa a fio fino no topo — nunca
 * fica por cima de um título, de um botão ou de um campo.
 */
function faixaSobOMenuLivre(): boolean {
  const menu = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--altura-do-menu")) || 0;
  const largura = document.documentElement.clientWidth;
  const altura = ALTURA_DA_GRINALDA * escalaDaGrinalda(largura);
  if (window.scrollY > 0) return true; // já desceu: a faixa saiu do ecrã, fica como estava
  for (const y of [menu + 8, menu + altura * 0.5, menu + altura - 2]) {
    for (let x = 12; x < largura - 12; x += 36) {
      const el = document.elementFromPoint(x, y);
      // O menu (o selector da localização desce uns píxeis) não conta.
      if (el?.closest("header")) continue;
      if (pontoOcupado(x, y)) return false;
    }
  }
  return true;
}

function Grinalda({ epoca, onde, caminho }: { epoca: EpocaFestiva; onde: OndeVaiAGrinalda; caminho: string }) {
  const [largura, setLargura] = useState(0);
  const [faixaLivre, setFaixaLivre] = useState<boolean | null>(null);
  useEffect(() => {
    const medir = () => setLargura(document.documentElement.clientWidth);
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, []);
  useEffect(() => {
    if (onde !== "sob-o-menu") return;
    setFaixaLivre(null);
    const tempos = [60, 400, 1200].map((ms) => window.setTimeout(() => setFaixaLivre(faixaSobOMenuLivre()), ms));
    return () => tempos.forEach((t) => window.clearTimeout(t));
  }, [onde, caminho, largura]);
  if (!largura) return null;
  if (onde === "sob-o-menu" && faixaLivre === null) return null;
  if (onde === "fio-no-topo" || !faixaLivre) {
    const n = Math.ceil(largura / PASSO) + 1;
    return (
      <div className="festa-grinalda festa-fio" style={{ top: 0, height: ALTURA_DO_FIO }} aria-hidden>
        <svg width={largura} height={ALTURA_DO_FIO} viewBox={`0 0 ${largura} ${ALTURA_DO_FIO}`}>
          <Definicoes />
          {Array.from({ length: n }, (_, i) =>
            epoca === "natal" ? <FioDeNatal key={i} i={i} /> : <FioDeAnoNovo key={i} i={i} />,
          )}
        </svg>
      </div>
    );
  }
  const topo = "var(--altura-do-menu)";
  const k = escalaDaGrinalda(largura);
  const larguraNoDesenho = largura / k;
  const n = Math.ceil(larguraNoDesenho / PASSO) + 1;
  // A grinalda centrada: os dois lados acabam iguais.
  const desvio = Math.round((larguraNoDesenho - n * PASSO) / 2);
  const altura = Math.round(ALTURA_DA_GRINALDA * k);
  return (
    <div className="festa-grinalda" style={{ top: topo, height: altura }} aria-hidden>
      <svg width={largura} height={altura} viewBox={`0 0 ${larguraNoDesenho} ${ALTURA_DA_GRINALDA}`}>
        <Definicoes />
        <g transform={`translate(${desvio} 0)`}>
          {Array.from({ length: n + 1 }, (_, i) =>
            epoca === "natal" ? <SwagDeNatal key={i} i={i} /> : <SwagDeAnoNovo key={i} i={i} />,
          )}
        </g>
      </svg>
    </div>
  );
}

/* ── A árvore (e, na passagem de ano, o «Feliz 2027») ─────────────────── */

const LARGURA_DA_ARVORE = 120;
const ALTURA_DA_ARVORE = 160;

function Bola({ x, y, r, cor }: { x: number; y: number; r: number; cor: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={cor} />
      <circle cx={x - r * 0.35} cy={y - r * 0.35} r={r * 0.28} fill="#fff" opacity=".7" />
    </g>
  );
}

function Presente({ x, y, w, h, cor, fita }: { x: number; y: number; w: number; h: number; cor: string; fita: string }) {
  const cx = x + w / 2;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="2" fill={cor} />
      <rect x={x} y={y} width={w} height={h * 0.28} rx="2" fill="#000" opacity=".08" />
      <rect x={cx - 2} y={y} width="4" height={h} fill={fita} />
      <rect x={x} y={y + h * 0.36} width={w} height="3.4" fill={fita} />
      <path d={`M${cx} ${y} c -6 -7 -11 -2 -6 1 Z M${cx} ${y} c 6 -7 11 -2 6 1 Z`} fill={fita} />
    </g>
  );
}

function Arvore() {
  const luzes: Array<[number, number, boolean]> = [
    [44, 60, false], [53, 63, true], [64, 62, false], [74, 58, true],
    [34, 88, true], [46, 94, false], [60, 95, true], [74, 92, false], [86, 86, true],
    [24, 120, false], [38, 127, true], [54, 130, false], [70, 129, true], [86, 124, false], [98, 117, true],
  ];
  return (
    <svg width="100%" height="100%" viewBox={`0 0 ${LARGURA_DA_ARVORE} ${ALTURA_DA_ARVORE}`}>
      <Definicoes />
      <defs>
        <linearGradient id="festa-copa" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#178A6E" />
          <stop offset=".55" stopColor="#0E6653" />
          <stop offset="1" stopColor="#09463A" />
        </linearGradient>
      </defs>
      {/* Uma sombra azul-clara no chão. */}
      <ellipse cx="62" cy="155" rx="54" ry="4.5" fill="#7FCFDD" opacity=".28" />
      <rect x="54" y="126" width="12" height="16" rx="2" fill="#6B4A32" />
      {/* As três camadas da copa, de baixo para cima. */}
      <path d="M60 68 L16 126 Q60 136 104 126 Z" fill="url(#festa-copa)" />
      <path d="M60 44 L27 94 Q60 102 93 94 Z" fill="url(#festa-copa)" />
      <path d="M60 22 L37 63 Q60 69 83 63 Z" fill="url(#festa-copa)" />
      {/* O fio das luzes, em ouro. */}
      <g stroke="#E2BC5A" strokeWidth="1" fill="none" opacity=".85">
        <path d="M40 59 Q60 66 80 56" />
        <path d="M30 86 Q60 98 90 83" />
        <path d="M20 117 Q60 133 102 114" />
      </g>
      {luzes.map(([x, y, b], i) => (
        <g key={i} className={b ? "festa-luz b" : "festa-luz"}>
          <circle cx={x} cy={y} r="3.6" fill="url(#festa-brilho)" />
          <circle cx={x} cy={y} r="1.2" fill="#FFF1C2" />
        </g>
      ))}
      <Bola x={51} y={53} r={3.8} cor="url(#festa-bola-azul)" />
      <Bola x={70} y={50} r={3.4} cor="url(#festa-bola-prata)" />
      <Bola x={40} y={80} r={4.2} cor="url(#festa-bola-prata)" />
      <Bola x={64} y={84} r={4.4} cor="url(#festa-bola-azul)" />
      <Bola x={82} y={78} r={3.8} cor="url(#festa-bola-marca)" />
      <Bola x={30} y={112} r={4.6} cor="url(#festa-bola-marca)" />
      <Bola x={52} y={116} r={4.8} cor="url(#festa-bola-prata)" />
      <Bola x={76} y={113} r={4.8} cor="url(#festa-bola-azul)" />
      <Bola x={94} y={106} r={4} cor="url(#festa-bola-prata)" />
      {/* A estrela, dourada, com um brilho que respira. */}
      <g className="festa-estrela">
        <circle cx="60" cy="15" r="13" fill="url(#festa-brilho)" />
        <path
          d="M60 4 L63.2 11.6 L71.4 12.3 L65.2 17.7 L67.1 25.7 L60 21.4 L52.9 25.7 L54.8 17.7 L48.6 12.3 L56.8 11.6 Z"
          fill="url(#festa-ouro)"
          stroke="#B8860B"
          strokeWidth=".6"
        />
      </g>
      {/* Os presentes, azuis e prata. */}
      <Presente x={24} y={134} w={24} h={20} cor="#C9D4DF" fita="#007A8C" />
      <Presente x={70} y={130} w={26} h={24} cor="#00B4CC" fita="#F1F5F9" />
      <Presente x={95} y={140} w={20} h={14} cor="#007A8C" fita="#CBD5E1" />
    </svg>
  );
}

function FelizAnoNovo() {
  return (
    <svg width="100%" height="100%" viewBox={`0 0 ${LARGURA_DA_ARVORE} ${ALTURA_DA_ARVORE}`}>
      <Definicoes />
      <defs>
        <linearGradient id="festa-ouro-texto" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F3D57A" />
          <stop offset=".6" stopColor="#D4AF37" />
          <stop offset="1" stopColor="#A9821F" />
        </linearGradient>
      </defs>
      <Brilho x={16} y={52} r={7} />
      <Brilho x={104} y={44} r={5} b />
      <Brilho x={106} y={142} r={6} />
      <Brilho x={12} y={140} r={4} b />
      <path d="M30 46 c 8 -6 14 4 22 -2 s 14 4 20 -2" stroke="#00B4CC" strokeWidth="1.8" fill="none" strokeLinecap="round" opacity=".8" />
      <path d="M34 146 c 7 -5 12 3 18 -2 s 12 3 18 -2" stroke="#C0C9D4" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <rect x="22" y="88" width="3" height="7" rx="1" fill="#00B4CC" transform="rotate(25 23 91)" />
      <rect x="98" y="66" width="3" height="7" rx="1" fill="#D4AF37" transform="rotate(-30 99 69)" />
      <rect x="30" y="146" width="3" height="7" rx="1" fill="#B8C2CE" transform="rotate(40 31 149)" />
      <text
        x="60"
        y="80"
        textAnchor="middle"
        fontFamily="var(--font-poppins), sans-serif"
        fontWeight="600"
        fontSize="22"
        fill="#64748B"
      >
        Feliz
      </text>
      <text
        x="60"
        y="124"
        textAnchor="middle"
        fontFamily="var(--font-poppins), sans-serif"
        fontWeight="800"
        fontSize="40"
        fill="url(#festa-ouro-texto)"
      >
        {ANO_QUE_CHEGA}
      </text>
    </svg>
  );
}

type Lugar = { top: number; left: number; w: number; h: number };

const OCUPADOS = new Set(["A", "BUTTON", "INPUT", "SELECT", "TEXTAREA", "LABEL", "IMG", "SVG", "VIDEO", "CANVAS", "IFRAME", "PICTURE"]);
const TRANSPARENTE = /^(transparent|rgba\(0, 0, 0, 0\))$/;

/** Há alguma coisa da página neste ponto do ecrã (texto, botão, imagem, um cartão)? */
function pontoOcupado(x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) return true;
  // A decoração é `pointer-events: none`: o elementFromPoint vê o que está por baixo dela.
  const el = document.elementFromPoint(x, y);
  if (!el || el === document.documentElement || el === document.body) return false;
  if (el.closest("a,button,input,select,textarea,label,img,svg,video,canvas,iframe,picture,[role=button]")) return true;
  if (OCUPADOS.has(el.tagName.toUpperCase())) return true;
  // Um cartão ou uma pílula (fundo ou borda à vista) que não é a largura da página.
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  const temCaixa = !TRANSPARENTE.test(cs.backgroundColor) || parseFloat(cs.borderTopWidth) > 0 || cs.backgroundImage !== "none";
  if (temCaixa && r.width < window.innerWidth * 0.6) return true;
  // O texto do próprio elemento, linha a linha.
  for (const n of Array.from(el.childNodes)) {
    if (n.nodeType !== Node.TEXT_NODE || !n.textContent?.trim()) continue;
    const intervalo = document.createRange();
    intervalo.selectNodeContents(n);
    for (const q of Array.from(intervalo.getClientRects())) {
      // A caixa da linha tem por cima o espaço das maiúsculas e dos acentos (≈ 20 %): aí ainda não há letra.
      if (x >= q.left - 4 && x <= q.right + 4 && y >= q.top + q.height * 0.2 && y <= q.bottom + 2) return true;
    }
  }
  return false;
}

/** O retângulo (no ecrã) está livre: 4 × 4 pontos, todos sem nada da página. */
function retanguloLivre(esq: number, topo: number, w: number, h: number): boolean {
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      if (pontoOcupado(esq + 3 + ((w - 6) * i) / 3, topo + 3 + ((h - 6) * j) / 3)) return false;
    }
  }
  return true;
}

/**
 * Onde pôr a árvore, ao lado do primeiro <h1> da página — no espaço livre à
 * direita da primeira linha; se não couber (no telemóvel o título enche a
 * largura), por cima dela, encostada à direita. Só se o sítio estiver mesmo
 * vazio: nunca por cima de texto, de um botão ou de um cartão.
 */
function medirLugar(): Lugar | null {
  const h1 = document.querySelector("main h1");
  if (!(h1 instanceof HTMLElement)) return null;
  const caixa = h1.getBoundingClientRect();
  if (caixa.width === 0 || caixa.top > window.innerHeight) return null;
  const intervalo = document.createRange();
  intervalo.selectNodeContents(h1);
  const linhas = Array.from(intervalo.getClientRects()).filter((r) => r.width > 1 && r.height > 1);
  if (linhas.length === 0) return null;
  const primeira = linhas[0];
  const naPrimeira = linhas.filter((r) => Math.abs(r.top - primeira.top) < primeira.height / 2);
  const fimDaLinha = Math.max(...naPrimeira.map((r) => r.right));
  const topoDaLinha = Math.min(...naPrimeira.map((r) => r.top));
  const fundoDaLinha = Math.max(...naPrimeira.map((r) => r.bottom));
  // Até onde vai a coluna do título (o pai do <h1>), sem sair do ecrã.
  const coluna = (h1.parentElement ?? h1).getBoundingClientRect();
  const direita = Math.min(Math.max(caixa.right, coluna.right), document.documentElement.clientWidth - 8);
  const menu = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--altura-do-menu")) || 0;
  const telemovel = window.innerWidth < 640;
  // Por cima, só até às bolas da grinalda que fica por baixo do menu.
  const tecto = menu + ALTURA_DA_GRINALDA * escalaDaGrinalda(window.innerWidth) * 0.62;
  const alturaMax = telemovel ? 92 : 150;
  const alturaMin = telemovel ? 46 : 70;
  const proporcao = LARGURA_DA_ARVORE / ALTURA_DA_ARVORE;
  const noDocumento = (esq: number, topo: number, w: number, h: number): Lugar => ({
    top: Math.round(topo + window.scrollY),
    left: Math.round(esq + window.scrollX),
    w,
    h,
  });

  // 1. Ao lado da primeira linha, com o fundo alinhado com ela.
  const folga = telemovel ? 6 : 14;
  const larguraLivre = direita - fimDaLinha - folga;
  let h = Math.floor(Math.min(alturaMax, fundoDaLinha - tecto, larguraLivre / proporcao));
  for (; h >= alturaMin; h -= 8) {
    const w = Math.round(h * proporcao);
    const esq = fimDaLinha + folga + (larguraLivre - w) / 2;
    const topo = fundoDaLinha - h;
    if (retanguloLivre(esq, topo, w, h)) return noDocumento(esq, topo, w, h);
  }

  // 2. Por cima da primeira linha, encostada à direita da coluna.
  h = Math.floor(Math.min(alturaMax, topoDaLinha - tecto));
  for (; h >= alturaMin; h -= 8) {
    const w = Math.round(h * proporcao);
    const esq = direita - w - 4;
    const topo = topoDaLinha - h;
    if (retanguloLivre(esq, topo, w, h)) return noDocumento(esq, topo, w, h);
  }
  return null;
}

function ArvoreAoLadoDoTitulo({ epoca, caminho }: { epoca: EpocaFestiva; caminho: string }) {
  const [lugar, setLugar] = useState<Lugar | null>(null);
  useEffect(() => {
    let vivo = true;
    const medir = () => {
      if (vivo) setLugar(medirLugar());
    };
    setLugar(null);
    const tempos = [60, 400, 1200].map((ms) => window.setTimeout(medir, ms));
    void document.fonts?.ready.then(medir);
    const h1 = document.querySelector("main h1");
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(medir) : null;
    if (h1 && ro) ro.observe(h1);
    window.addEventListener("resize", medir);
    return () => {
      vivo = false;
      tempos.forEach((t) => window.clearTimeout(t));
      ro?.disconnect();
      window.removeEventListener("resize", medir);
    };
  }, [caminho]);
  if (!lugar) return null;
  return (
    <div
      className="festa-arvore"
      style={{ top: lugar.top, left: lugar.left, width: lugar.w, height: lugar.h }}
      aria-hidden
    >
      {epoca === "natal" ? <Arvore /> : <FelizAnoNovo />}
    </div>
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
  // Tudo pendurado no <body>: as posições contam-se a partir do topo do documento.
  return createPortal(
    <>
      <style dangerouslySetInnerHTML={{ __html: ESTILO }} />
      <Grinalda epoca={epoca} onde={grinalda} caminho={caminho} />
      <Queda epoca={epoca} />
      {temArvore(caminho) ? <ArvoreAoLadoDoTitulo epoca={epoca} caminho={caminho} /> : null}
    </>,
    document.body,
  );
}
