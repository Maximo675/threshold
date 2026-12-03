import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { criarApp } from '../app.js';
import { carregarConfig } from '../config.js';
import { criarEstadoDemo } from '../demo/estado.js';
import { criarLogger } from '../logger.js';
import { instrucaoDeIdioma, traduzirTexto } from './idioma.js';

const config = carregarConfig({ NODE_ENV: 'test', PSEUDONIMO_SEGREDO: 'd'.repeat(40), LOG_LEVEL: 'silent', LIMITE_REQUISICOES_POR_MINUTO: '1000' });
const novaApi = () => request(criarApp(config, criarLogger('silent'), { provedor: null, estado: criarEstadoDemo(() => new Date(2026, 10, 14, 10)) }));

describe('respostas em inglês (Accept-Language: en)', () => {
  it('sem pedir inglês, tudo continua em português', async () => {
    const { body } = await novaApi().get('/api/dossie').expect(200);
    expect(body.etapas[1].titulo).toBe('Escolha do orientador');
    expect(body.tema).toBe('Acessibilidade em plataformas de ensino');
  });

  it('traduz dados da demonstração, datas e erros, sem mexer em ids e estados', async () => {
    const api = novaApi();
    const { body, headers } = await api.get('/api/dossie').set('Accept-Language', 'en-US,en;q=0.9').expect(200);
    expect(headers.vary).toMatch(/Accept-Language/i);
    expect(body.etapas[1].titulo).toBe('Choosing an advisor');
    expect(body.etapas[1].estado).toBe('atual');
    expect(body.etapas[1].descricao).toBe('To do: request advising from a professor by 11/23');
    expect(body.etapas[1].checklist[0]).toMatchObject({ id: 'e2-1', texto: 'Read the profiles of at least two advisors' });
    expect(body.prazos[2].titulo).toBe('Official thesis deadline');
    expect(body.aluna.nome).toBe('Ana Souza');

    const erro = await api.patch('/api/dossie/checklist/e1-1').set('Accept-Language', 'en').send({ feito: false }).expect(409);
    expect(erro.body.erro).toBe('You can only check items of the stage in progress.');

    const { body: orientadores } = await api.get('/api/orientadores').set('Accept-Language', 'en').expect(200);
    expect(orientadores.orientadores[0].areas).toContain('Digital accessibility');
    expect(orientadores.orientadores[0].afinidade).toBe('alta');
  });

  it('traduz textos montados com nomes e números e avisa a IA do idioma', () => {
    expect(traduzirTexto('Prof. Ricardo Almeida aceitou o seu pedido de orientação. A etapa 3 foi liberada.')).toBe(
      'Prof. Ricardo Almeida accepted your advising request. Stage 3 was unlocked.',
    );
    expect(traduzirTexto('Etapa 3 aprovada. A etapa 4 (Desenvolvimento) foi liberada.')).toBe('Stage 3 approved. Stage 4 (Development) was unlocked.');
    expect(traduzirTexto('Texto livre que ninguém traduziu')).toBe('Texto livre que ninguém traduziu');
    expect(instrucaoDeIdioma('en')).toMatch(/inglês/);
    expect(instrucaoDeIdioma('pt')).toBe('');
  });
});
