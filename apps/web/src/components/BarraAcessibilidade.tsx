import { useState, type MouseEvent } from 'react';
import { ESCALAS, useAcessibilidade } from '../acessibilidade/preferencias';
import { abrirVLibras } from '../acessibilidade/vlibras';
import { useIdioma } from '../i18n/idioma';

/**
 * Barra de acessibilidade, a primeira coisa da página (padrão do eMAG, o Modelo de Acessibilidade em Governo Eletrônico):
 *
 * 1. "Pular para o conteúdo": primeiro link da página; leva o foco direto ao <main>, sem passar pelo cabeçalho (WCAG 2.4.1).
 * 2. A- / A+: diminui ou aumenta o texto da plataforma inteira, de 100% a 200% (WCAG 1.4.4).
 * 3. Alto contraste: branco sobre preto, destaques em amarelo, sem texturas (WCAG 1.4.3 e 1.4.6).
 * 4. Libras: abre o VLibras, avatar que traduz o texto para a Língua Brasileira de Sinais. Só é baixado neste clique.
 *
 * Fica fora do cabeçalho de propósito: assim não disputa espaço com as abas em nenhuma largura de tela,
 * nem com o texto ampliado. Nos limites (100% e 200%) os botões usam aria-disabled em vez de disabled,
 * para o foco do teclado não se perder quando o botão deixa de funcionar.
 As mudanças são anunciadas ao leitor de tela numa região aria-live.
 */
export function BarraAcessibilidade() {
  const { t } = useIdioma();
  const { escala, altoContraste, podeAumentar, podeDiminuir, aumentar, diminuir, alternarContraste } = useAcessibilidade();
  const [aviso, setAviso] = useState('');
  const [libras, setLibras] = useState<'parado' | 'carregando' | 'erro'>('parado');

  const pularParaConteudo = (e: MouseEvent<HTMLAnchorElement>) => {
    const principal = document.querySelector<HTMLElement>('main');
    if (!principal) return;
    e.preventDefault();
    principal.id ||= 'conteudo';
    if (!principal.hasAttribute('tabindex')) principal.setAttribute('tabindex', '-1');
    principal.focus();
    principal.scrollIntoView?.({ block: 'start' });
  };

  const mudarTexto = (passo: 1 | -1) => {
    const proxima = ESCALAS[ESCALAS.indexOf(escala) + passo];
    if (proxima === undefined) return;
    if (passo === 1) aumentar();
    else diminuir();
    setAviso(t('Texto em {escala}%', { escala: proxima }));
  };

  const abrirLibras = () => {
    setLibras('carregando');
    setAviso(t('Abrindo o VLibras…'));
    abrirVLibras().then(
      () => {
        setLibras('parado');
        setAviso(t('VLibras aberto. Selecione um texto para ver a tradução em Libras.'));
      },
      () => {
        setLibras('erro');
        setAviso(t('Não foi possível abrir o VLibras agora. Confira a internet e tente de novo.'));
      },
    );
  };

  return (
    <div className="barra-acessibilidade">
      <a href="#conteudo" className="barra-acessibilidade__pular" onClick={pularParaConteudo}>
        {t('Pular para o conteúdo')}
      </a>
      <fieldset className="barra-acessibilidade__controles">
        <legend className="visually-hidden">{t('Acessibilidade')}</legend>
        <fieldset className="barra-acessibilidade__texto">
          <legend className="visually-hidden">{t('Tamanho do texto')}</legend>
          <button
            type="button"
            className="barra-acessibilidade__botao"
            onClick={() => mudarTexto(-1)}
            aria-disabled={!podeDiminuir}
          >
            {/* nome acessível começa pelo texto visível "A-" (WCAG 2.5.3, rótulo no nome) */}
            A-{' '}
            <span className="visually-hidden">{t('diminuir o texto')}</span>
          </button>
          <span className="barra-acessibilidade__escala" aria-hidden="true">
            {escala}%
          </span>
          <button
            type="button"
            className="barra-acessibilidade__botao"
            onClick={() => mudarTexto(1)}
            aria-disabled={!podeAumentar}
          >
            {/* nome acessível começa pelo texto visível "A+" (WCAG 2.5.3, rótulo no nome) */}
            A+{' '}
            <span className="visually-hidden">{t('aumentar o texto')}</span>
          </button>
        </fieldset>
        <button type="button" className="barra-acessibilidade__botao" aria-pressed={altoContraste} onClick={alternarContraste}>
          <span className="barra-acessibilidade__icone" aria-hidden="true">
            ◐
          </span>
          {t('Alto contraste')}
        </button>
        <button
          type="button"
          className="barra-acessibilidade__botao"
          onClick={() => libras !== 'carregando' && abrirLibras()}
          aria-disabled={libras === 'carregando'}
          aria-describedby="dica-libras"
        >
          {libras === 'carregando' ? t('Abrindo…') : t('Libras')}
        </button>
        <span id="dica-libras" className="visually-hidden">
          {t('Abre o VLibras, tradutor para a Língua Brasileira de Sinais do governo federal.')}
        </span>
      </fieldset>
      {/* <output> tem o papel "status": o leitor de tela lê o aviso sem tirar o foco do botão */}
      {/* Os avisos vão para o leitor de tela; o de erro do VLibras também aparece na tela, para ninguém ficar sem resposta */}
      <output className={libras === 'erro' ? 'barra-acessibilidade__aviso' : 'visually-hidden'}>{aviso}</output>
    </div>
  );
}
