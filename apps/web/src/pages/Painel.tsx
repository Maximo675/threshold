import { useCallback, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import {
  enviarDevolutiva,
  enviarLembrete,
  mensagemDeErro,
  obterPainel,
  responderPedido,
  revisarEtapa,
  type Painel as DadosPainel,
} from '../api/threshold';
import { Botao } from '../components/Botao';
import { Cabecalho } from '../components/Cabecalho';
import { Carimbo } from '../components/Carimbo';
import { Confirmacao } from '../components/Confirmacao';
import { Desclassificar } from '../components/Desclassificar';
import { EstadoDaTela } from '../components/EstadoDaTela';
import { useRecurso } from '../hooks/useRecurso';
import { localeAtual, useIdioma } from '../i18n/idioma';

const PADRAO = 'ricardo-almeida';
const LIMITE = 600;

const SITUACAO: Record<DadosPainel['orientandos'][number]['situacao'], { tom: 'aprovado' | 'andamento' | 'alerta'; texto: string }> = {
  'em-dia': { tom: 'aprovado', texto: 'Em dia' },
  atrasado: { tom: 'alerta', texto: 'Atrasado' },
  'aguardando-revisao': { tom: 'andamento', texto: 'Aguarda você' },
};

const dataHora = (iso: string) =>
  new Date(iso).toLocaleString(localeAtual(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const hojeIso = () => new Date().toISOString().slice(0, 10);

/**
 * Tela — Painel do orientador. Nasceu das respostas dos professores: eles querem gastar menos tempo
 * explicando etapas e cobrando entregas. Aqui o professor aceita pedidos, vê quem está atrasado, pede
 * um lembrete à Hotline e manda a devolutiva, que aparece na hora no dossiê da aluna.
 */
export function Painel() {
  const { id = PADRAO } = useParams();
  const buscar = useCallback(() => obterPainel(id), [id]);
  const { dados, erro, recarregar, definir } = useRecurso(buscar, 4000);
  const [ocupado, setOcupado] = useState(false);
  const [recusar, setRecusar] = useState<{ id: number; nome: string } | null>(null);
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);
  const [texto, setTexto] = useState('');
  const { t } = useIdioma();

  async function agir(acao: () => Promise<DadosPainel>, confirmacao: string) {
    setOcupado(true);
    setAviso(null);
    try {
      definir(await acao());
      setAviso({ tipo: 'ok', texto: confirmacao });
      return true;
    } catch (e) {
      setAviso({ tipo: 'erro', texto: mensagemDeErro(e) });
      return false;
    } finally {
      setOcupado(false);
    }
  }

  if (!dados || dados.orientador.id !== id) {
    return (
      <div className="page" data-setor="07">
        <div className="page__inner">
          <Cabecalho />
          <EstadoDaTela titulo="Painel do orientador" erro={erro} aoTentarDeNovo={recarregar} />
        </div>
      </div>
    );
  }

  const { orientador, resumo, pedidos, orientandos, devolutivas } = dados;
  const ana = orientandos.find((o) => o.interativo);
  const mensagem = texto.trim();

  async function aoEnviarDevolutiva(e: FormEvent) {
    e.preventDefault();
    if (mensagem.length < 3) return;
    if (await agir(() => enviarDevolutiva(id, mensagem), t('Devolutiva enviada. Ela já aparece no dossiê da aluna.'))) setTexto('');
  }

  async function aoRevisar(decisao: 'aprovar' | 'devolver') {
    const ok = await agir(
      () => revisarEtapa(id, decisao, mensagem.length >= 3 ? mensagem : undefined),
      decisao === 'aprovar' ? t('Etapa aprovada. A próxima etapa foi liberada para a aluna.') : t('Etapa devolvida para ajustes, com a sua devolutiva.'),
    );
    if (ok) setTexto('');
  }

  return (
    <div className="page" data-setor="07">
      <div className="page__inner">
        <Cabecalho usuario={{ nome: orientador.nome, detalhe: t('Orientador · {curso}', { curso: orientador.curso }) }} />

        <section className="stack" aria-labelledby="titulo-painel">
          <p className="label label--lantern">{t('Painel do orientador · arquivo de orientandos')}</p>
          <h1 id="titulo-painel" className="display display--l">
            <Desclassificar atraso={150}>{t('Seus orientandos')}</Desclassificar>
          </h1>
          <nav aria-label={t('Professor da demonstração')}>
            {/* Abas em pílula do Bootstrap (nav-pills) */}
            <ul className="nav nav-pills seletor">
              {dados.professores.map((p) => (
                <li key={p.id} className="nav-item">
                  <Link to={`/painel/${p.id}`} className={`nav-link${p.id === id ? ' active' : ''}`} aria-current={p.id === id ? 'page' : undefined}>
                    {p.nome}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </section>

        <dl className="numeros" aria-label={t('Resumo')}>
          <div className="numero">
            <dt>{t('Orientandos')}</dt>
            <dd>{resumo.orientandos}</dd>
          </div>
          <div className="numero">
            <dt>{t('Vagas abertas')}</dt>
            <dd>
              {resumo.vagasAbertas}
              <span className="numero__de"> {t('de {total}', { total: orientador.vagas.total })}</span>
            </dd>
          </div>
          <div className={`numero${resumo.pedidosPendentes + resumo.aguardandoRevisao > 0 ? ' numero--lantern' : ''}`}>
            <dt>{t('Aguardam você')}</dt>
            <dd>{resumo.pedidosPendentes + resumo.aguardandoRevisao}</dd>
          </div>
          <div className={`numero${resumo.atrasados > 0 ? ' numero--alerta' : ''}`}>
            <dt>{t('Atrasados')}</dt>
            <dd>{resumo.atrasados}</dd>
          </div>
        </dl>

        {/* Região viva: confirma cada ação sem tirar o foco de onde a pessoa está */}
        <output className="saida-acao">
          {aviso && <span className={aviso.tipo === 'erro' ? 'erro' : 'aviso aviso--ok'}>{aviso.texto}</span>}
        </output>

        <div className="row g-4 align-items-start">
          <main className="col-lg-8 coluna-principal">
            {pedidos.length > 0 && (
              <section className="stack" aria-labelledby="titulo-pedidos">
                <h2 id="titulo-pedidos" className="label label--lantern">
                  {t('Pedidos de orientação')}
                </h2>
                {pedidos.map((p) => (
                  <article key={p.id} className="card card--lantern" aria-label={t('Pedido de {nome}', { nome: p.aluna.nome })}>
                    <div className="ficha__topo">
                      <div className="stack" style={{ gap: 4 }}>
                        <h3 style={{ fontSize: '1.25rem' }}>{p.aluna.nome}</h3>
                        <p className="muted" style={{ margin: 0 }}>
                          {t(p.aluna.detalhe)} · {t('pediu em {quando}', { quando: dataHora(p.quando) })}
                        </p>
                      </div>
                      <Carimbo tom="andamento" atraso={300}>{p.afinidade === 'alta' ? 'Afinidade alta' : 'Afinidade média'}</Carimbo>
                    </div>
                    <p style={{ margin: 0 }}>
                      <span className="muted">{t('Tema:')} </span>
                      {p.tema}
                    </p>
                    <p className="soft" style={{ margin: 0, fontSize: '0.9375rem' }}>
                      {t('Em comum com as suas áreas:')} <strong>{p.areaEmComum}</strong>.
                    </p>
                    <div className="linha">
                      <Botao disabled={ocupado} onClick={() => void agir(() => responderPedido(id, p.id, true), t('Você aceitou orientar {nome}. A etapa 3 dela foi liberada.', { nome: p.aluna.nome }))}>
                        {t('Aceitar orientação')}
                      </Botao>
                      <Botao variante="secundario" disabled={ocupado} onClick={() => setRecusar({ id: p.id, nome: p.aluna.nome })}>
                        {t('Não posso neste semestre')}
                      </Botao>
                    </div>
                  </article>
                ))}
              </section>
            )}

            <section className="stack" aria-labelledby="titulo-orientandos">
              <h2 id="titulo-orientandos" className="label">
                {t('Orientandos')}
              </h2>
              <ul className="orientandos">
                {orientandos.map((o) => {
                  const lembradoHoje = o.lembreteEm?.slice(0, 10) === hojeIso();
                  return (
                    <li key={o.id} className={`orientando orientando--${o.situacao}`}>
                      <div className="orientando__principal">
                        <span className="orientando__nome">{o.nome}</span>
                        <span className="orientando__tema">{o.tema}</span>
                        <span className="orientando__etapa">
                          {t('Etapa {numero}: {titulo}', { numero: o.etapa, titulo: o.tituloEtapa })}
                          {o.checklist && ` · ${t('checklist {feitos} de {total}', { feitos: o.checklist.feitos, total: o.checklist.total })}`}
                        </span>
                        <span className="muted" style={{ fontSize: '0.875rem' }}>
                          {o.detalhe}
                        </span>
                      </div>
                      <div className="orientando__lado">
                        <Carimbo tom={SITUACAO[o.situacao].tom} atraso={400}>
                          {SITUACAO[o.situacao].texto}
                        </Carimbo>
                        {/* Lembrete só faz sentido para quem está atrasado (e para a aluna da demonstração).
                            O nome acessível começa pelo texto visível e acrescenta de quem é o lembrete. */}
                        {(o.situacao === 'atrasado' || o.interativo) && (
                          <button
                            type="button"
                            className="alternar-som"
                            disabled={ocupado || lembradoHoje}
                            aria-label={t(lembradoHoje ? 'Hotline avisada hoje para {nome}' : 'Pedir lembrete à Hotline para {nome}', { nome: o.nome })}
                            onClick={() => void agir(() => enviarLembrete(id, o.id), t('A Hotline vai lembrar {nome} do prazo.', { nome: o.nome }))}
                          >
                            {lembradoHoje ? t('Hotline avisada hoje') : t('Pedir lembrete à Hotline')}
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="muted" style={{ margin: 0, fontSize: '0.875rem' }}>
                {t('Sem ranking e sem nota de aluno: o painel mostra só etapa, prazo e o que depende de você.')}
              </p>
            </section>
          </main>

          <aside className="col-lg-4 coluna-lateral" aria-label={t('Devolutiva')}>
            {ana ? (
              <section className="card" aria-labelledby="titulo-devolutiva">
                <p className="label label--lantern">{t('Devolutiva')} · {ana.nome}</p>
                <h2 id="titulo-devolutiva" style={{ fontSize: '1.125rem' }}>
                  {ana.situacao === 'aguardando-revisao' ? t('Revisar a etapa {numero}: {titulo}', { numero: ana.etapa, titulo: ana.tituloEtapa }) : t('Escrever para a aluna')}
                </h2>
                <form className="formulario-conversa" onSubmit={aoEnviarDevolutiva}>
                  <label htmlFor="devolutiva" className="form-label formulario-conversa__rotulo">
                    {t('Sua devolutiva')}
                  </label>
                  <textarea
                    id="devolutiva"
                    className="form-control"
                    rows={4}
                    maxLength={LIMITE}
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    placeholder={t('O que está bom e o que ajustar')}
                    aria-describedby="dica-devolutiva"
                  />
                  <span id="dica-devolutiva" className="muted" style={{ fontSize: '0.8125rem' }}>
                    {t('Aparece na hora no dossiê da aluna')} · {texto.length}/{LIMITE}
                  </span>
                  {ana.situacao === 'aguardando-revisao' ? (
                    <div className="linha">
                      <Botao disabled={ocupado} onClick={() => void aoRevisar('aprovar')}>
                        {t('Aprovar a etapa')}
                      </Botao>
                      <Botao variante="secundario" disabled={ocupado || mensagem.length < 3} onClick={() => void aoRevisar('devolver')}>
                        {t('Devolver para ajustes')}
                      </Botao>
                    </div>
                  ) : (
                    <div>
                      <Botao type="submit" disabled={ocupado || mensagem.length < 3}>
                        {t('Enviar devolutiva')}
                      </Botao>
                    </div>
                  )}
                  {ana.situacao === 'aguardando-revisao' && (
                    <span className="muted" style={{ fontSize: '0.8125rem' }}>
                      {t('Para devolver, escreva o que precisa ser ajustado. Para aprovar, o texto é opcional.')}
                    </span>
                  )}
                </form>
                {devolutivas.length > 0 && (
                  <>
                    <h3 className="label">{t('Enviadas')}</h3>
                    <ul className="devolutivas">
                      {devolutivas.map((d) => (
                        <li key={d.id} className={`devolutiva devolutiva--${d.tipo}`}>
                          <span className="devolutiva__topo">
                            {d.tipo === 'lembrete' ? t('Lembrete da Hotline') : t('Devolutiva')} · {t('etapa {numero}', { numero: d.etapa })} · {dataHora(d.quando)}
                          </span>
                          <span className="devolutiva__texto">{d.texto}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </section>
            ) : (
              <section className="card card--tracejado" aria-labelledby="titulo-como-testar">
                <h2 id="titulo-como-testar" style={{ fontSize: '1.125rem' }}>
                  {t('Como ver o painel em ação')}
                </h2>
                <ol className="passos">
                  <li>{t('Troque para a visão da aluna e abra a aba Orientadores.')}</li>
                  <li>{t('Clique em "Solicitar orientação" na ficha de {nome}.', { nome: orientador.nome })}</li>
                  <li>{t('Volte aqui: o pedido aparece no topo, pronto para aceitar.')}</li>
                </ol>
                <Botao para={`/orientadores/${orientador.id}`} variante="secundario" largo>
                  {t('Ir para a ficha, como aluna')}
                </Botao>
              </section>
            )}
          </aside>
        </div>

        <footer className="rodape">{t('PROTÓTIPO · DADOS FICTÍCIOS · ALUNOS E PROFESSORES INVENTADOS')}</footer>

        <Confirmacao
          aberta={recusar !== null}
          titulo="Recusar o pedido?"
          confirmar="Recusar o pedido"
          cancelar="Voltar"
          aoFechar={() => setRecusar(null)}
          aoConfirmar={() => {
            const pedido = recusar;
            setRecusar(null);
            if (pedido) void agir(() => responderPedido(id, pedido.id, false), t('Pedido recusado. A aluna foi avisada e pode escolher outro professor.'));
          }}
        >
          <p className="m-0">
            {t('{nome} vai ver no dossiê que você não pode orientar neste semestre e volta a escolher um orientador. Não dá para desfazer.', { nome: recusar?.nome ?? '' })}
          </p>
        </Confirmacao>
      </div>
    </div>
  );
}
