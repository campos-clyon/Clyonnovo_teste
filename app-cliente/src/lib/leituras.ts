import { Directory, File, Paths } from "expo-file-system";
import { Platform } from "react-native";
import { criarLeituras, type DiscoDasLeituras } from "../../../src/lib/leituras-guardadas";

/**
 * AS LEITURAS DA APP, GUARDADAS NO TELEMÓVEL — d153 (29-11-2026).
 *
 * Uma só camada para os ecrãs: a conta (os dados e a faturação do Perfil), a
 * carteira e cada pedido aberto aparecem logo com a última resposta do site e
 * actualizam-se por trás; depois de gravar, a releitura chega a todos os
 * ecrãs ao mesmo tempo (o Perfil e o nome e o telefone do novo pedido). As
 * regras estão em `src/lib/leituras-guardadas.ts` (puro, com testes); aqui só
 * se diz onde ficam os ficheiros: a pasta `leituras` dentro da app (o Android
 * não a deixa ler a mais ninguém, e o `allowBackup` está desligado). APAGA-SE
 * AO SAIR ou ao trocar de conta (`apagarTudoDaConta`, em `guardado.ts`).
 * Tokens e palavras-passe nunca vêm para aqui: vivem no cofre (`sessao.ts`).
 *
 * A lista dos pedidos tem o seu próprio ficheiro (`guardado.ts`, `pedidos.json`).
 */

export const CHAVES = {
  conta: "conta",
  carteira: "carteira",
  pedido: (id: number) => `pedido-${id}`,
} as const;

/** O que se traz do telemóvel ao abrir a app, enquanto o logotipo está no ecrã. */
export const CHAVES_DO_ARRANQUE = [CHAVES.conta, CHAVES.carteira] as const;

function pasta(): Directory | null {
  if (Platform.OS === "web") return null;
  try {
    return new Directory(Paths.document, "leituras");
  } catch {
    return null;
  }
}

const disco: DiscoDasLeituras | null =
  Platform.OS === "web"
    ? null
    : {
        async ler(nome) {
          const p = pasta();
          if (!p || !p.exists) return null;
          const f = new File(p, nome);
          return f.exists ? await f.text() : null;
        },
        escrever(nome, texto) {
          const p = pasta();
          if (!p) return;
          if (!p.exists) p.create({ intermediates: true, idempotent: true });
          const f = new File(p, nome);
          if (!f.exists) f.create();
          f.write(texto);
        },
        apagarTudo() {
          const p = pasta();
          if (p?.exists) p.delete();
        },
      };

export const leituras = criarLeituras({ disco });
