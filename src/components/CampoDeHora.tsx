"use client";

import { mascaraDaHora } from "@/lib/hora-escrita";

/**
 * O CAMPO DE UMA HORA — d204 (03-12-2026, o #717). Um só, para o backoffice e
 * o painel do parceiro: o teclado de números do telemóvel chega («1215»), e a
 * máscara põe o «:» sozinho; «12h15», «12.15» e «12,15» também se lêem
 * (`hora-escrita.ts`). Não é um `type="time"`: esse abre um relógio diferente
 * em cada telemóvel, e às vezes nenhum.
 */
export default function CampoDeHora({
  valor,
  muda,
  className,
  placeholder = "12:15",
  ...resto
}: {
  valor: string;
  muda: (v: string) => void;
  className?: string;
  placeholder?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "inputMode" | "type" | "placeholder" | "className">) {
  return (
    <input
      {...resto}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      maxLength={5}
      value={valor}
      onChange={(e) => muda(mascaraDaHora(e.target.value))}
      placeholder={placeholder}
      className={className}
    />
  );
}
