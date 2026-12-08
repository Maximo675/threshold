import { useEffect, useRef, useState } from 'react';
import Navbar from 'react-bootstrap/Navbar';
import { Link, NavLink, useLocation } from 'react-router';
import { alunaFicticia } from '../data/ficticio';
import { useEfeitos } from '../hooks/useEfeitos';
import { useIdioma } from '../i18n/idioma';
import { Logo } from './Logo';
import { SeletorIdioma } from './SeletorIdioma';

export type Perfil = 'aluno' | 'orientador';

const ABAS: Record<Perfil, { para: string; rotulo: string }[]> = {
  aluno: [
    { para: '/dossie', rotulo: 'Dossiê' },
    { para: '/recorte', rotulo: 'Recorte' },
    { para: '/referencias', rotulo: 'Referências' },
    { para: '/lantern', rotulo: 'Lantern' },
    { para: '/orientadores', rotulo: 'Orientadores' },
    { para: '/fortaleza', rotulo: 'Fortaleza' },
  ],
  orientador: [
    { para: '/painel', rotulo: 'Painel' },
    { para: '/fortaleza', rotulo: 'Fortaleza' },
  ],
};

const CHAVE_PERFIL = 'threshold:perfil';

/**
 * Sem login na demonstração, o perfil vem da tela: /painel é do orientador, as outras são da aluna.
 * A Fortaleza serve aos dois, então fica com o último perfil usado (guardado só nesta aba do navegador).
 */
function perfilDaRota(pathname: string): Perfil {
  const naFortaleza = pathname.startsWith('/fortaleza');
  let perfil: Perfil = pathname.startsWith('/painel') ? 'orientador' : 'aluno';
  try {
    if (naFortaleza) perfil = sessionStorage.getItem(CHAVE_PERFIL) === 'orientador' ? 'orientador' : 'aluno';
    else sessionStorage.setItem(CHAVE_PERFIL, perfil);
  } catch {
    /* sem storage: vale o perfil da rota */
  }
  return perfil;
}

interface Usuario {
  nome: string;
  detalhe: string;
}

const ORIENTADOR_PADRAO: Usuario = { nome: 'Prof. Ricardo Almeida', detalhe: 'Orientador · demonstração' };

/**
 * Cabeçalho do app (componente "Cabeçalho" no Figma), feito com a Navbar do Bootstrap (React-Bootstrap).
 * No computador, as abas ficam numa linha. No celular e no tablet (abaixo de 992 px), as abas continuam
 * sempre visíveis, numa faixa que rola para o lado e fica presa no topo; só a pessoa, os efeitos e o idioma
 * vão para o menu com botão (☰). Assim as salas da plataforma ficam fáceis de achar no celular.
 * A aba ativa recebe aria-current="page" (o NavLink do React Router cuida disso e da classe .active).
 */
export function Cabecalho({ usuario }: { usuario?: Usuario }) {
  const { pathname } = useLocation();
  const perfil = perfilDaRota(pathname);
  const [efeitos, alternarEfeitos] = useEfeitos();
  const { t } = useIdioma();
  // Estado do menu recolhido (celular): controlado aqui para o botão anunciar aria-expanded ao leitor de tela
  const [menuAberto, setMenuAberto] = useState(false);
  // No celular, a faixa de abas rola para o lado: traz a aba da tela atual para a vista
  const faixa = useRef<HTMLElement>(null);
  useEffect(() => {
    // (scrollLeft, e não scrollIntoView, para não mexer na rolagem vertical da página)
    const nav = faixa.current;
    const ativa = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (nav && ativa) nav.scrollLeft = Math.max(0, ativa.offsetLeft - (nav.clientWidth - ativa.offsetWidth) / 2);
  }, [pathname]);
  const pessoa = usuario ?? (perfil === 'orientador' ? ORIENTADOR_PADRAO : alunaFicticia);
  const iniciais = pessoa.nome
    .replace(/^Profa?\.\s*/, '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase())
    .join('');

  return (
    // role="banner": o elemento já é <header>, mas sem isso a Navbar o marcaria como "navigation",
    // e o menu de verdade é o <nav> logo abaixo
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
    <Navbar as="header" role="banner" expand="lg" className="cabecalho" expanded={menuAberto} onToggle={setMenuAberto}>
      <Logo />
      <Navbar.Toggle aria-controls="menu-principal" aria-expanded={menuAberto} label={t('Abrir ou fechar o menu')} />
      <nav className="cabecalho__nav" aria-label={t('Principal')} ref={faixa}>
        <ul className="navbar-nav">
          {ABAS[perfil].map((aba) => (
            <li key={aba.para} className="nav-item">
              <NavLink to={aba.para} className="nav-link cabecalho__link">
                {t(aba.rotulo)}
              </NavLink>
            </li>
          ))}
          {/* Só no celular: atalho para a outra visão (no computador ele fica junto da pessoa, à direita) */}
          <li className="nav-item d-lg-none">
            <NavLink to={perfil === 'aluno' ? '/painel' : '/dossie'} className="nav-link cabecalho__link cabecalho__link--troca">
              {perfil === 'aluno' ? t('Visão do orientador') : t('Visão da aluna')}
            </NavLink>
          </li>
        </ul>
      </nav>
      <Navbar.Collapse id="menu-principal" className="cabecalho__menu">
      <div className="cabecalho__direita">
      <div className="usuario">
        <span className="usuario__avatar" aria-hidden="true">
          {iniciais}
        </span>
        <span className="usuario__texto">
          <strong>{pessoa.nome}</strong>
          <span className="muted">{t(pessoa.detalhe)}</span>
          <span className="usuario__acoes">
            <Link to={perfil === 'aluno' ? '/painel' : '/dossie'} className="usuario__acao">
              {perfil === 'aluno' ? t('Ver como orientador') : t('Ver como aluna')}
            </Link>
            {/* Heurística 10 (ajuda e documentação): o briefing promete "você pode voltar a ele quando quiser" */}
            <Link to="/" className="usuario__acao">
              {t('Como usar')}
            </Link>
            <button type="button" className="usuario__acao" aria-pressed={efeitos} onClick={alternarEfeitos}>
              {t('Efeitos de luz')}
            </button>
          </span>
        </span>
      </div>
      <SeletorIdioma />
      </div>
      </Navbar.Collapse>
    </Navbar>
  );
}
