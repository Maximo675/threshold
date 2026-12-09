import { useCallback, useSyncExternalStore } from 'react';

/**
 * Preferências de acessibilidade da barra do topo: tamanho do texto (A- / A+) e alto contraste.
 *
 * - Tamanho do texto: muda o font-size da raiz (<html>). Como todos os tamanhos de fonte do CSS
 *   estão em rem, o texto inteiro cresce junto e o layout se reorganiza (WCAG 1.4.4, redimensionar texto).
 *   Os passos vão de 100% a 200%, o máximo que a WCAG pede sem perder conteúdo.
 * - Alto contraste: liga o atributo data-contraste="alto" no <html>, que troca as cores em styles/acessibilidade.css
 *   (texto branco sobre preto, destaques em amarelo, links sublinhados e sem texturas de fundo).
 *
 * As duas ficam guardadas neste navegador (localStorage), como o idioma e os efeitos de luz.
 * Só guardam números e "ligado/desligado": nenhum dado pessoal.
 */
export const ESCALAS = [100, 115, 130, 150, 175, 200] as const;
export type Escala = (typeof ESCALAS)[number];

const CHAVE_ESCALA = 'threshold:texto';
const CHAVE_CONTRASTE = 'threshold:contraste';

export interface PreferenciasAcessibilidade {
  escala: Escala;
  altoContraste: boolean;
}

function ler(): PreferenciasAcessibilidade {
  try {
    const salva = Number(localStorage.getItem(CHAVE_ESCALA));
    const escala = (ESCALAS as readonly number[]).includes(salva) ? (salva as Escala) : 100;
    return { escala, altoContraste: localStorage.getItem(CHAVE_CONTRASTE) === 'ligado' };
  } catch {
    return { escala: 100, altoContraste: false }; // navegação privada sem storage: fica no padrão
  }
}

let atual: PreferenciasAcessibilidade = ler();
const ouvintes = new Set<() => void>();

function aplicarNoDocumento() {
  if (typeof document === 'undefined') return;
  const raiz = document.documentElement;
  // 100% = o tamanho que a própria pessoa escolheu no navegador; A+ multiplica a partir dele
  if (atual.escala === 100) {
    raiz.style.removeProperty('font-size');
    delete raiz.dataset.textoAmpliado;
  } else {
    raiz.style.fontSize = `${atual.escala}%`;
    raiz.dataset.textoAmpliado = ''; // o cabeçalho passa a quebrar em duas linhas (components.css)
  }
  if (atual.altoContraste) raiz.dataset.contraste = 'alto';
  else delete raiz.dataset.contraste;
}
aplicarNoDocumento();

function salvar() {
  try {
    localStorage.setItem(CHAVE_ESCALA, String(atual.escala));
    localStorage.setItem(CHAVE_CONTRASTE, atual.altoContraste ? 'ligado' : 'desligado');
  } catch {
    /* sem storage: vale só nesta visita */
  }
}

function mudar(novo: Partial<PreferenciasAcessibilidade>) {
  atual = { ...atual, ...novo };
  salvar();
  aplicarNoDocumento();
  ouvintes.forEach((avisar) => avisar());
}

/** Um passo maior (passo = +1) ou menor (passo = -1), parando nas pontas. */
export function mudarEscala(passo: 1 | -1) {
  const i = ESCALAS.indexOf(atual.escala) + passo;
  if (i >= 0 && i < ESCALAS.length) mudar({ escala: ESCALAS[i] });
}

export function definirAltoContraste(ligado: boolean) {
  if (ligado !== atual.altoContraste) mudar({ altoContraste: ligado });
}

function assinar(avisar: () => void) {
  ouvintes.add(avisar);
  return () => {
    ouvintes.delete(avisar);
  };
}

export function useAcessibilidade() {
  const prefs = useSyncExternalStore(assinar, () => atual, () => atual);
  const aumentar = useCallback(() => mudarEscala(1), []);
  const diminuir = useCallback(() => mudarEscala(-1), []);
  const alternarContraste = useCallback(() => definirAltoContraste(!atual.altoContraste), []);
  return {
    ...prefs,
    podeAumentar: prefs.escala < ESCALAS[ESCALAS.length - 1],
    podeDiminuir: prefs.escala > ESCALAS[0],
    aumentar,
    diminuir,
    alternarContraste,
  };
}

/** Só para testes: volta ao padrão e relê o storage. */
export function _reiniciarAcessibilidade() {
  atual = ler();
  aplicarNoDocumento();
}
