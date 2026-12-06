import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { criarApp } from '../app.js';
import { carregarConfig } from '../config.js';
import { criarLogger } from '../logger.js';
import { COOKIE_DEMO, criarSessoesDemo } from './sessoes.js';
import { criarEstadoDemo } from './estado.js';
import type { Request, Response } from 'express';

const config = carregarConfig({ NODE_ENV: 'test', PSEUDONIMO_SEGREDO: 'd'.repeat(40), LOG_LEVEL: 'silent', LIMITE_REQUISICOES_POR_MINUTO: '1000' });
// Sem `estado` nas dependências = uma demonstração por visitante (como no link público)
const novaApi = () => request(criarApp(config, criarLogger('silent'), { provedor: null }));

const cookieDe = (res: request.Response) => {
  const lista = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
  const c = lista.find((x) => x.startsWith(`${COOKIE_DEMO}=`));
  return c?.split(';')[0];
};
const itensFeitos = (corpo: { etapas: { checklist: { feito: boolean }[] }[] }) =>
  corpo.etapas.flatMap((e) => e.checklist).filter((i) => i.feito).length;

describe('uma demonstração por visitante', () => {
  it('cada visitante tem o seu próprio progresso', async () => {
    const api = novaApi();
    const visitanteA = await api.get('/api/dossie').expect(200);
    const cookieA = cookieDe(visitanteA)!;
    expect(cookieA).toMatch(new RegExp(`^${COOKIE_DEMO}=[a-f0-9]{32}$`));
    const antes = itensFeitos(visitanteA.body);

    // A marca um item da etapa atual
    const etapaAtual = visitanteA.body.etapas.find((e: { estado: string }) => e.estado === 'atual');
    const item = etapaAtual.checklist.find((i: { feito: boolean }) => !i.feito);
    await api.patch(`/api/dossie/checklist/${item.id}`).set('Cookie', cookieA).send({ feito: true }).expect(200);

    // A vê o item marcado; B (sem cookie) começa do zero e ganha outro código
    const deNovoA = await api.get('/api/dossie').set('Cookie', cookieA).expect(200);
    expect(itensFeitos(deNovoA.body)).toBe(antes + 1);
    const visitanteB = await api.get('/api/dossie').expect(200);
    expect(itensFeitos(visitanteB.body)).toBe(antes);
    expect(cookieDe(visitanteB)).not.toBe(cookieA);
  });

  it('o cookie é anônimo, HttpOnly e SameSite=Lax; código inválido vira uma demonstração nova', async () => {
    const api = novaApi();
    const res = await api.get('/api/dossie').set('Cookie', `${COOKIE_DEMO}=nao-e-um-codigo`).expect(200);
    const bruto = ([] as string[]).concat(res.headers['set-cookie'] ?? []).find((x) => x.startsWith(COOKIE_DEMO))!;
    expect(bruto).toMatch(/HttpOnly/i);
    expect(bruto).toMatch(/SameSite=Lax/i);
    expect(cookieDe(res)).not.toBe(`${COOKIE_DEMO}=nao-e-um-codigo`);
  });

  it('reiniciar a demonstração só afeta quem clicou', async () => {
    const api = novaApi();
    const a = cookieDe(await api.get('/api/dossie'))!;
    const b = cookieDe(await api.get('/api/dossie'))!;
    const dossieB = await api.get('/api/dossie').set('Cookie', b);
    const etapa = dossieB.body.etapas.find((e: { estado: string }) => e.estado === 'atual');
    const item = etapa.checklist.find((i: { feito: boolean }) => !i.feito);
    await api.patch(`/api/dossie/checklist/${item.id}`).set('Cookie', b).send({ feito: true }).expect(200);
    await api.post('/api/demo/reiniciar').set('Cookie', a).expect(200);
    const depois = await api.get('/api/dossie').set('Cookie', b);
    expect(itensFeitos(depois.body)).toBe(itensFeitos(dossieB.body) + 1);
  });

  it('descarta cópias sem uso depois do prazo e respeita o teto de cópias', () => {
    let relogio = 0;
    const sessoes = criarSessoesDemo({ ttlMs: 1000, maximo: 3, agora: () => relogio, criarEstado: () => criarEstadoDemo() });
    const falso = (cookie?: string) => {
      const cookies: Record<string, string> = {};
      const res = { locals: {}, cookie: (k: string, v: string) => (cookies[k] = v) } as unknown as Response;
      const req = { headers: cookie ? { cookie: `${COOKIE_DEMO}=${cookie}` } : {}, secure: false } as unknown as Request;
      sessoes.estadoDe(req, res);
      return cookies[COOKIE_DEMO];
    };
    const c1 = falso();
    falso();
    falso();
    expect(sessoes.total()).toBe(3);
    falso(); // passa do teto: a mais antiga sai
    expect(sessoes.total()).toBe(3);
    relogio = 5000; // todas expiraram
    expect(falso(c1)).not.toBe(c1);
    expect(sessoes.total()).toBe(1);
  });
});
