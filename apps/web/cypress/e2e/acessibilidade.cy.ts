/**
 * Barra de acessibilidade (pedido das famílias na revisão final): pular para o conteúdo, A-/A+, alto contraste e Libras.
 * Cada combinação passa pela checagem automática do axe-core (WCAG A e AA) e confere que nada sai da tela.
 */
const WCAG_AA = { runOnly: { type: 'tag' as const, values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } };

function semRolagemLateral() {
  cy.window().then((win) => {
    expect(win.document.documentElement.scrollWidth, 'largura da página').to.be.at.most(win.innerWidth);
  });
}

describe('Barra de acessibilidade', () => {
  beforeEach(() => {
    cy.request('POST', '/api/demo/reiniciar');
  });

  it('o primeiro Tab cai no "Pular para o conteúdo", que leva o foco ao conteúdo principal', () => {
    cy.visit('/dossie');
    // espera o dossiê chegar da API: enquanto carrega, a tela mostra outro <main> ("Acessando o arquivo…"),
    // que é trocado quando os dados chegam, e o foco que estava nele voltaria para o <body>
    cy.get('#titulo-dossie').should('be.visible');
    cy.contains('a', 'Pular para o conteúdo').focus().should('have.focus').click();
    cy.focused().should('match', 'main');
  });

  for (const [largura, altura] of [
    [1320, 900],
    [390, 844],
  ] as const) {
    it(`texto em 200% e alto contraste na largura de ${largura} px, sem violações e sem sair da tela`, () => {
      cy.viewport(largura, altura);
      cy.visit('/dossie');
      for (let i = 0; i < 5; i++) cy.contains('button', 'A+').click();
      cy.get('html').should('have.attr', 'style').and('contain', 'font-size: 200%');
      cy.contains('button', 'A+').should('have.attr', 'aria-disabled', 'true');
      cy.contains('button', 'Alto contraste').click().should('have.attr', 'aria-pressed', 'true');
      cy.get('html').should('have.attr', 'data-contraste', 'alto');
      cy.wait(1800);
      semRolagemLateral();
      cy.injectAxe();
      cy.checkA11y(undefined, WCAG_AA);
      cy.reload(); // as escolhas ficam guardadas neste navegador
      cy.get('html').should('have.attr', 'data-contraste', 'alto');
      cy.contains('200%');
    });
  }

  it('o botão Libras só então pede o VLibras ao servidor do governo', () => {
    // sem internet de verdade no teste: responde com um VLibras falso que só cria o widget
    cy.intercept('GET', 'https://vlibras.gov.br/app/vlibras-plugin.js', {
      headers: { 'content-type': 'application/javascript' },
      body: 'window.VLibras={Widget:function(){window.VLibrasWidget={open:function(){window.__librasAberto=true}}}};',
    }).as('vlibras');
    cy.visit('/dossie');
    cy.get('script[src*="vlibras"]').should('not.exist');
    cy.contains('button', 'Libras').click();
    cy.wait('@vlibras');
    cy.window().its('__librasAberto').should('eq', true);
    cy.get('output').should('contain.text', 'VLibras aberto');
  });
});
