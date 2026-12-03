import type { NextFunction, Request, Response } from 'express';
import { EXATOS, PADROES } from './en.js';

/**
 * Idioma da resposta: o navegador manda Accept-Language (pt-BR ou en), escolhido no seletor PT | EN.
 * Em inglês, toda resposta JSON passa por traduzirResposta antes de sair.
 */
export type Idioma = 'pt' | 'en';

export const idiomaDe = (req: Request): Idioma => (/^\s*en\b/i.test(req.get('accept-language') ?? '') ? 'en' : 'pt');

/** Campos que nunca são traduzidos: ids, estados (enums), texto livre de pessoas e da IA, referências. */
const INTOCAVEIS = new Set([
  'id', 'estado', 'situacao', 'tipo', 'afinidade', 'agente', 'nomeAgente', 'codigo', 'papel', 'orientadorId', 'protocolo',
  'referencia', 'corrigida', 'original', 'enviadoAIA', 'protegido', 'regra', 'fonte', 'identificador', 'quando', 'data',
  'geradoEm', 'desde', 'entregaOficial', 'provedor', 'nome', 'lembreteEm', 'perguntaParaVoce', 'explicacao',
]);

export function traduzirTexto(texto: string): string {
  const exato = EXATOS[texto];
  if (exato) return exato;
  for (const [padrao, montar] of PADROES) {
    const m = padrao.exec(texto);
    if (m) return montar(...m.slice(1));
  }
  return texto;
}

export function traduzirResposta(valor: unknown, chave?: string): unknown {
  if (chave && INTOCAVEIS.has(chave)) return valor;
  if (typeof valor === 'string') return traduzirTexto(valor);
  if (Array.isArray(valor)) return valor.map((v) => traduzirResposta(v));
  if (valor && typeof valor === 'object') {
    return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, traduzirResposta(v, k)]));
  }
  return valor;
}

/** Middleware: guarda o idioma em res.locals.idioma e traduz res.json quando é inglês. */
export function middlewareIdioma(req: Request, res: Response, next: NextFunction) {
  const idioma = idiomaDe(req);
  res.locals.idioma = idioma;
  res.vary('Accept-Language');
  if (idioma === 'en') {
    const json = res.json.bind(res);
    res.json = (corpo?: unknown) => json(traduzirResposta(corpo));
  }
  next();
}

/** Linha acrescentada às instruções da IA quando a plataforma está em inglês. */
export const instrucaoDeIdioma = (idioma: Idioma) =>
  idioma === 'en'
    ? '\n\nIDIOMA: o aluno está usando a plataforma em inglês. Escreva TODA a resposta (e todos os textos do JSON, se for JSON) em inglês claro e simples. Mantenha em português apenas o que a NBR 6023 exige dentro de referências (ex.: "Disponível em", "Acesso em", [S. l.]) e os ids das regras.'
    : '';
