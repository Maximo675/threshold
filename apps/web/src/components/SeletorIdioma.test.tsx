import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { Dossie } from '../pages/Dossie';
import { dossieBase, simularApi } from '../test/apiFalsa';
import { Cabecalho } from './Cabecalho';

describe('SeletorIdioma', () => {
  it('troca o cabeçalho inteiro para inglês e volta para português', async () => {
    render(
      <MemoryRouter initialEntries={['/dossie']}>
        <Cabecalho />
      </MemoryRouter>,
    );
    const grupo = screen.getByRole('group', { name: 'Idioma' });
    const ingles = within(grupo).getByRole('button', { name: 'English' });
    expect(ingles).toHaveAttribute('lang', 'en');
    expect(ingles).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('link', { name: 'Dossiê' })).toBeInTheDocument();

    await userEvent.click(ingles);

    expect(ingles).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('group', { name: 'Language' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Dossier' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Advisors' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');

    await userEvent.click(screen.getByRole('button', { name: 'Português' }));
    expect(screen.getByRole('link', { name: 'Orientadores' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('pt-BR');
  });

  it('pede os dados de novo ao servidor no idioma escolhido', async () => {
    const idiomas: string[] = [];
    const chamadas = simularApi({ 'GET /api/dossie': { corpo: dossieBase() } });
    const fetchOriginal = globalThis.fetch;
    globalThis.fetch = (async (url: string, init?: RequestInit) => {
      idiomas.push(new Headers(init?.headers).get('accept-language') ?? '');
      return fetchOriginal(url, init);
    }) as typeof fetch;

    render(
      <MemoryRouter initialEntries={['/dossie']}>
        <Dossie />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: 'Prazos' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'English' }));

    expect(await screen.findByRole('heading', { name: 'Deadlines' })).toBeInTheDocument();
    expect(screen.getByText('Reset the demo')).toBeInTheDocument();
    // A 1ª busca foi em português; depois da troca, o Dossiê buscou de novo pedindo inglês
    expect(idiomas[0]).toBe('pt-BR');
    expect(idiomas).toContain('en');
    expect(chamadas.filter((c) => c.chave === 'GET /api/dossie').length).toBeGreaterThanOrEqual(2);
  });
});
