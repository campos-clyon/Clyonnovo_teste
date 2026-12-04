/*
 * OS TELEFONES DA CÂMARA DE LISBOA, NUM SÍTIO SÓ — d60 (Site), 04-12-2026.
 *
 * A recolha de monos da Câmara pede-se no Na Minha Rua LX, pelo 800 910 211
 * (linha verde, chamada gratuita) ou pelo 218 170 552 (linha fixa, que NÃO é
 * gratuita). Estavam escritos à mão em cinco ficheiros, e o 218 podia aparecer
 * ao lado de «gratuita». «Chamada gratuita» só vai junto ao 800; o 218 diz-se
 * sempre sem esse selo. O teste da orquestra (regra d60-camara) chumba o número
 * escrito à mão noutro ficheiro e «gratuit…» ao lado do 218.
 *
 * Sem imports, de propósito.
 */

/** A linha verde da Câmara. */
export const CAMARA_LX_LINHA_VERDE = "800 910 211";

/** A linha fixa da Câmara (não é gratuita). */
export const CAMARA_LX_LINHA_FIXA = "218 170 552";

/** «800 910 211 (chamada gratuita)» — o selo só aqui, junto ao 800. */
export const CAMARA_LX_LINHA_VERDE_GRATUITA = `${CAMARA_LX_LINHA_VERDE} (chamada gratuita)`;

/** «218 170 552 (dias úteis das 8h às 20h, sábado das 10h às 18h)» — o horário, sem «gratuita». */
export const CAMARA_LX_LINHA_FIXA_COM_HORARIO = `${CAMARA_LX_LINHA_FIXA} (dias úteis das 8h às 20h, sábado das 10h às 18h)`;

/** «800 910 211 (free call)» — para as páginas em inglês. */
export const CAMARA_LX_LINHA_VERDE_EN = `${CAMARA_LX_LINHA_VERDE} (free call)`;
