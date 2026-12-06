import { Router, type Request, type RequestHandler, type Response } from 'express';
import { z } from 'zod';
import { ErroDemo, type EstadoDemo } from './estado.js';

/**
 * Rotas do dossiê, dos orientadores e do painel do orientador (montadas em /api).
 *
 * Demonstração sem login: qualquer pessoa na máquina pode agir como aluna ou como orientador.
 * Com login, cada rota passa a conferir o perfil de quem chama (está em SECURITY.md › Pendências).
 * Mesmo assim, as defesas de sempre valem aqui: validação de tudo que entra (zod), limites de tamanho,
 * respostas de erro sem detalhes internos e nenhum texto livre no log.
 */

const Id = z.string().regex(/^[a-z0-9-]{1,40}$/);
/** Texto livre do orientador: sem caracteres de controle, de 3 a 600 caracteres. */
const Texto = z
  .string()
  .transform((t) => t.replace(/[^\P{Cc}\n\r\t]/gu, '').trim()) // tira caracteres de controle, menos quebra de linha e tab
  .pipe(z.string().min(3).max(600));

const validar = <T extends z.ZodType>(esquema: T, valor: unknown): z.infer<T> => {
  const r = esquema.safeParse(valor);
  if (!r.success) throw new ErroDemo(400, 'Dados inválidos. Confira os campos e tente de novo.');
  return r.data;
};

/** Converte ErroDemo em resposta JSON com a mensagem para a pessoa; o resto segue para o tratador geral. */
const rota =
  (acao: (req: Request, res: Response) => unknown): RequestHandler =>
  (req, res, next) => {
    try {
      res.json(acao(req, res));
    } catch (erro) {
      if (erro instanceof ErroDemo) res.status(erro.status).json({ erro: erro.message });
      else next(erro);
    }
  };

/**
 * `estado` pode ser um estado único (testes e uso local) ou uma função que devolve o estado de quem chamou
 * (link público: uma demonstração por visitante, veja sessoes.ts).
 */
export function criarRotasDemo(estado: EstadoDemo | ((req: Request, res: Response) => EstadoDemo)): Router {
  const e = (req: Request, res: Response): EstadoDemo => (typeof estado === 'function' ? estado(req, res) : estado);
  const r = Router();

  // ---------- Aluna ----------
  r.get('/dossie', rota((req, res) => e(req, res).dossie()));

  r.patch(
    '/dossie/checklist/:id',
    rota((req, res) => {
      const id = validar(Id, req.params.id);
      const { feito } = validar(z.object({ feito: z.boolean() }), req.body);
      return e(req, res).alternarItem(id, feito);
    }),
  );

  r.post(
    '/dossie/pedido',
    rota((req, res) => e(req, res).pedirOrientacao(validar(z.object({ orientadorId: Id }), req.body).orientadorId)),
  );
  r.delete('/dossie/pedido', rota((req, res) => e(req, res).cancelarPedido()));
  r.post('/dossie/revisao', rota((req, res) => e(req, res).enviarParaRevisao()));

  r.get('/orientadores', rota((req, res) => ({ orientadores: e(req, res).orientadores() })));

  // ---------- Orientador ----------
  r.get('/painel/:id', rota((req, res) => e(req, res).painel(validar(Id, req.params.id))));

  r.post(
    '/painel/:id/pedidos/:pedidoId',
    rota((req, res) => {
      const id = validar(Id, req.params.id);
      const pedidoId = validar(z.coerce.number().int().positive(), req.params.pedidoId);
      const { aceitar } = validar(z.object({ aceitar: z.boolean() }), req.body);
      return e(req, res).responderPedido(id, pedidoId, aceitar);
    }),
  );

  r.post(
    '/painel/:id/devolutivas',
    rota((req, res) => e(req, res).enviarDevolutiva(validar(Id, req.params.id), validar(z.object({ texto: Texto }), req.body).texto)),
  );

  r.post(
    '/painel/:id/revisao',
    rota((req, res) => {
      const id = validar(Id, req.params.id);
      const corpo = validar(z.object({ decisao: z.enum(['aprovar', 'devolver']), texto: Texto.optional() }), req.body);
      return e(req, res).revisarEtapa(id, corpo.decisao, corpo.texto);
    }),
  );

  r.post(
    '/painel/:id/lembretes',
    rota((req, res) => e(req, res).enviarLembrete(validar(Id, req.params.id), validar(z.object({ orientandoId: Id }), req.body).orientandoId)),
  );

  // ---------- Demonstração ----------
  r.post('/demo/reiniciar', rota((req, res) => e(req, res).reiniciar()));

  return r;
}
