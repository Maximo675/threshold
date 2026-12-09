import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { _reiniciarAcessibilidade } from '../acessibilidade/preferencias';
import { _reiniciarVLibras } from '../acessibilidade/vlibras';
import { BarraAcessibilidade } from './BarraAcessibilidade';

function montar() {
  return render(
    <>
      <BarraAcessibilidade />
      <header>
        <a href="/dossie">Dossiê</a>
      </header>
      <main>
        <h1>Conteúdo da sala</h1>
      </main>
    </>,
  );
}

beforeEach(() => {
  localStorage.clear();
  _reiniciarAcessibilidade();
  _reiniciarVLibras();
});

afterEach(() => {
  document.querySelectorAll('script[src*="vlibras"]').forEach((s) => s.remove());
  delete window.VLibras;
  delete window.VLibrasWidget;
});

describe('BarraAcessibilidade', () => {
  it('o primeiro Tab cai no "Pular para o conteúdo", que leva o foco ao <main>', async () => {
    montar();
    await userEvent.tab();
    const pular = screen.getByRole('link', { name: 'Pular para o conteúdo' });
    expect(pular).toHaveFocus();

    await userEvent.click(pular);

    const principal = screen.getByRole('main');
    expect(principal).toHaveFocus();
    expect(principal).toHaveAttribute('id', 'conteudo');
    expect(principal).toHaveAttribute('tabindex', '-1');
  });

  it('A+ e A- mudam o texto da página inteira, param nos limites e anunciam o tamanho', async () => {
    montar();
    const grupo = screen.getByRole('group', { name: 'Tamanho do texto' });
    const menor = within(grupo).getByRole('button', { name: 'A- diminuir o texto' });
    const maior = within(grupo).getByRole('button', { name: 'A+ aumentar o texto' });
    expect(menor).toHaveAttribute('aria-disabled', 'true');

    await userEvent.click(maior);
    expect(document.documentElement.style.fontSize).toBe('115%');
    expect(screen.getByRole('status')).toHaveTextContent('Texto em 115%');
    expect(localStorage.getItem('threshold:texto')).toBe('115');

    for (let i = 0; i < 10; i++) await userEvent.click(maior);
    expect(document.documentElement.style.fontSize).toBe('200%');
    expect(maior).toHaveAttribute('aria-disabled', 'true');
    expect(maior).toHaveFocus(); // aria-disabled, e não disabled: o foco não se perde

    for (let i = 0; i < 10; i++) await userEvent.click(menor);
    expect(document.documentElement.style.fontSize).toBe('');
  });

  it('lembra o tamanho escolhido na próxima visita', () => {
    localStorage.setItem('threshold:texto', '150');
    _reiniciarAcessibilidade();
    montar();
    expect(document.documentElement.style.fontSize).toBe('150%');
    expect(screen.getByText('150%')).toBeInTheDocument();
  });

  it('liga e desliga o alto contraste no documento inteiro', async () => {
    montar();
    const contraste = screen.getByRole('button', { name: 'Alto contraste' });
    expect(contraste).toHaveAttribute('aria-pressed', 'false');

    await userEvent.click(contraste);
    expect(contraste).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.dataset.contraste).toBe('alto');
    expect(localStorage.getItem('threshold:contraste')).toBe('ligado');

    await userEvent.click(contraste);
    expect(document.documentElement.dataset.contraste).toBeUndefined();
  });

  it('não baixa o VLibras com a página: só no clique em "Libras", e então abre o avatar', async () => {
    montar();
    expect(document.querySelector('script[src*="vlibras"]')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Libras' }));
    const script = document.querySelector<HTMLScriptElement>('script[src*="vlibras"]');
    expect(script?.src).toBe('https://vlibras.gov.br/app/vlibras-plugin.js');

    // simula o script do governo: cria o Widget, que monta o botão e expõe open()
    const abrir = vi.fn();
    const Widget = vi.fn(function () {
      window.VLibrasWidget = { open: abrir };
    });
    window.VLibras = { Widget: Widget as unknown as new (rootPath: string) => unknown };
    await act(async () => {
      script!.onload?.(new Event('load'));
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(Widget).toHaveBeenCalledWith('https://vlibras.gov.br/app');
    expect(abrir).toHaveBeenCalledOnce();
    expect(screen.getByRole('status')).toHaveTextContent('VLibras aberto');
  });

  it('avisa quando o VLibras não carrega e deixa tentar de novo', async () => {
    montar();
    await userEvent.click(screen.getByRole('button', { name: 'Libras' }));
    const script = document.querySelector<HTMLScriptElement>('script[src*="vlibras"]');
    await act(async () => {
      script!.onerror?.(new Event('error'));
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(screen.getByRole('status')).toHaveTextContent('Não foi possível abrir o VLibras');
    expect(screen.getByRole('status')).not.toHaveClass('visually-hidden'); // o erro também aparece na tela
    expect(document.querySelector('script[src*="vlibras"]')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Libras' }));
    expect(document.querySelector('script[src*="vlibras"]')).not.toBeNull();
  });
});
