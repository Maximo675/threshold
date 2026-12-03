import { useIdioma, type Idioma } from '../i18n/idioma';

const OPCOES: { valor: Idioma; sigla: string; nome: string; lang: string }[] = [
  { valor: 'pt', sigla: 'PT', nome: 'Português', lang: 'pt-BR' },
  { valor: 'en', sigla: 'EN', nome: 'English', lang: 'en' },
];

/**
 * Troca o idioma da plataforma inteira (telas, dados da demonstração, erros e respostas da IA).
 *
 * É um par de botões alternáveis (aria-pressed) num fieldset com legenda, com o `btn-group` do Bootstrap.
 * Cada botão tem o nome do idioma escrito NO PRÓPRIO idioma e marcado com `lang`,
 * para o leitor de tela pronunciar "English" em inglês mesmo com a página em português (WCAG 3.1.2).
 */
export function SeletorIdioma() {
  const { idioma, definirIdioma, t } = useIdioma();
  return (
    <fieldset className="btn-group seletor-idioma">
      <legend className="visually-hidden">{t('Idioma')}</legend>
      {OPCOES.map((o) => (
        <button
          key={o.valor}
          type="button"
          lang={o.lang}
          className={`btn btn-sm ${idioma === o.valor ? 'btn-lantern' : 'btn-arquivo'} seletor-idioma__botao`}
          aria-pressed={idioma === o.valor}
          onClick={() => definirIdioma(o.valor)}
        >
          <span aria-hidden="true">{o.sigla}</span>
          <span className="visually-hidden">{o.nome}</span>
        </button>
      ))}
    </fieldset>
  );
}
