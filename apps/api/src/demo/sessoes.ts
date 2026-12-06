import { randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import { criarEstadoDemo, type EstadoDemo } from './estado.js';

/**
 * Uma demonstração por visitante.
 *
 * Quem abre o link público (ou escaneia o QR code) ganha um cookie com um código aleatório e a sua própria
 * cópia da demonstração: marcar etapas, pedir orientação ou aprovar como orientador não muda a tela de mais ninguém.
 *
 * - O cookie não identifica a pessoa: é um código aleatório, sem nome nem dado pessoal (LGPD).
 * - HttpOnly (o JavaScript da página não lê), SameSite=Lax e Secure quando a conexão é HTTPS.
 * - Cada cópia some depois de `ttlMs` sem uso; e há um teto de cópias na memória (as mais antigas saem primeiro).
 */
export const COOKIE_DEMO = 'threshold_demo';
const FORMATO = /^[a-f0-9]{32}$/;

export interface OpcoesSessoes {
  /** Tempo sem uso até a cópia ser descartada. Padrão: 6 horas. */
  ttlMs?: number;
  /** Máximo de cópias na memória ao mesmo tempo. Padrão: 2000. */
  maximo?: number;
  /** Relógio (os testes trocam). */
  agora?: () => number;
  /** Fábrica do estado (os testes trocam para fixar a data). */
  criarEstado?: () => EstadoDemo;
}

function lerCookie(req: Request, nome: string): string | undefined {
  const cabecalho = req.headers.cookie;
  if (!cabecalho) return undefined;
  for (const parte of cabecalho.split(';')) {
    const [k, ...v] = parte.trim().split('=');
    if (k === nome) return v.join('=');
  }
  return undefined;
}

export function criarSessoesDemo(opcoes: OpcoesSessoes = {}) {
  const ttlMs = opcoes.ttlMs ?? 6 * 60 * 60 * 1000;
  const maximo = opcoes.maximo ?? 2000;
  const agora = opcoes.agora ?? Date.now;
  const criarEstado = opcoes.criarEstado ?? (() => criarEstadoDemo());
  // Map mantém a ordem de inserção: reinserir no uso deixa as menos usadas no começo
  const sessoes = new Map<string, { estado: EstadoDemo; ultimoUso: number }>();

  function limpar() {
    const limite = agora() - ttlMs;
    for (const [id, s] of sessoes) if (s.ultimoUso < limite) sessoes.delete(id);
    while (sessoes.size >= maximo) sessoes.delete(sessoes.keys().next().value!);
  }

  /** Estado da demonstração de quem fez a requisição (cria uma cópia nova se for a primeira visita). */
  function estadoDe(req: Request, res: Response): EstadoDemo {
    if (res.locals.estadoDemo) return res.locals.estadoDemo as EstadoDemo;
    const id = lerCookie(req, COOKIE_DEMO);
    let sessao = id && FORMATO.test(id) ? sessoes.get(id) : undefined;
    let codigo = id;
    if (!sessao) {
      limpar();
      codigo = randomBytes(16).toString('hex');
      sessao = { estado: criarEstado(), ultimoUso: agora() };
    }
    sessoes.delete(codigo!);
    sessao.ultimoUso = agora();
    sessoes.set(codigo!, sessao);
    // Renova o cookie a cada uso (expira junto com a cópia)
    res.cookie(COOKIE_DEMO, codigo, { httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/', maxAge: ttlMs });
    res.locals.estadoDemo = sessao.estado;
    return sessao.estado;
  }

  return { estadoDe, total: () => sessoes.size };
}
