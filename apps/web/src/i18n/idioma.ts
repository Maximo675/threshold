import { useCallback, useSyncExternalStore } from 'react';
import { EN } from './en';

/**
 * Idioma da interface: português (padrão) ou inglês.
 *
 * O texto em português é a própria chave: `t('Prazos')` devolve "Prazos" em português e "Deadlines" em inglês.
 * Assim o código continua legível em português e um texto sem tradução cai no português em vez de sumir.
 * O teste i18n.test.ts confere se todo texto passado a t() tem tradução em en.ts.
 *
 * O idioma escolhido fica guardado neste navegador (localStorage) e vai para a API no cabeçalho
 * Accept-Language, para o servidor responder dados, erros e respostas da IA no mesmo idioma.
 */
export type Idioma = 'pt' | 'en';
export type Variaveis = Record<string, string | number>;

const CHAVE = 'threshold:idioma';

function lerSalvo(): Idioma {
  try {
    return localStorage.getItem(CHAVE) === 'en' ? 'en' : 'pt';
  } catch {
    return 'pt'; // navegação privada sem storage: fica no padrão
  }
}

let atual: Idioma = lerSalvo();
const ouvintes = new Set<() => void>();

function aplicarNoDocumento() {
  // WCAG 3.1.1: o leitor de tela precisa saber o idioma da página para pronunciar certo
  if (typeof document !== 'undefined') document.documentElement.lang = atual === 'en' ? 'en' : 'pt-BR';
}
aplicarNoDocumento();

export const idiomaAtual = (): Idioma => atual;

export function definirIdioma(novo: Idioma) {
  if (novo === atual) return;
  atual = novo;
  try {
    localStorage.setItem(CHAVE, novo);
  } catch {
    /* sem storage: vale só nesta visita */
  }
  aplicarNoDocumento();
  ouvintes.forEach((avisar) => avisar());
}

function assinar(avisar: () => void) {
  ouvintes.add(avisar);
  return () => {
    ouvintes.delete(avisar);
  };
}

/** Traduz um texto em português (com {variáveis}) para o idioma pedido. */
export function traduzir(pt: string, vars?: Variaveis, idioma: Idioma = atual): string {
  const texto = idioma === 'en' ? (EN[pt] ?? pt) : pt;
  return vars ? texto.replace(/\{(\w+)\}/g, (marca, nome: string) => (nome in vars ? String(vars[nome]) : marca)) : texto;
}

/** Para código fora de componentes (mensagens de erro do cliente da API, por exemplo). */
export const t = (pt: string, vars?: Variaveis) => traduzir(pt, vars);

/**
 * Hook dos componentes: devolve o idioma e um `t` ligado a ele.
 * Quem usa o hook é desenhado de novo quando o idioma muda.
 */
export function useIdioma() {
  const idioma = useSyncExternalStore(assinar, idiomaAtual, idiomaAtual);
  // estável enquanto o idioma não muda: pode entrar em dependências de useEffect/useCallback
  const t = useCallback((pt: string, vars?: Variaveis) => traduzir(pt, vars, idioma), [idioma]);
  return { idioma, definirIdioma, t };
}

/** Cabeçalho que vai em toda chamada à API. */
export const cabecalhoIdioma = (): Record<string, string> => ({ 'accept-language': atual === 'en' ? 'en' : 'pt-BR' });

/** Locale para datas e números (Intl). */
export const localeAtual = (idioma: Idioma = atual) => (idioma === 'en' ? 'en-US' : 'pt-BR');
