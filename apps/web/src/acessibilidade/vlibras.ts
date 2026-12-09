/**
 * VLibras: tradução do conteúdo da página para a Língua Brasileira de Sinais (Libras) por um avatar 3D.
 * É a ferramenta pública do governo federal (https://vlibras.gov.br), recomendada pelo eMAG.
 *
 * Privacidade: o VLibras é de terceiros e envia o texto que a pessoa pede para traduzir aos servidores
 * do governo (*.vlibras.gov.br). Por isso ele NÃO é carregado com a página: o script só é baixado quando
 * a pessoa clica em "Libras" na barra de acessibilidade. A CSP da API libera apenas esses domínios.
 */
export const VLIBRAS_URL = 'https://vlibras.gov.br/app';

interface WidgetGlobal {
  open?: (auto?: boolean) => void;
}

declare global {
  interface Window {
    VLibras?: { Widget: new (rootPath: string) => unknown };
    VLibrasWidget?: WidgetGlobal;
  }
}

let carregando: Promise<void> | null = null;

function esperarBotao(tentativas = 40): Promise<void> {
  // O widget monta o próprio botão logo depois de iniciar (setTimeout interno); espera ele existir
  return new Promise((resolve, reject) => {
    const ver = (resta: number) => {
      if (window.VLibrasWidget?.open) resolve();
      else if (resta <= 0) reject(new Error('VLibras não iniciou'));
      else setTimeout(() => ver(resta - 1), 50);
    };
    ver(tentativas);
  });
}

/** Baixa o VLibras (uma vez só) e abre o avatar. Rejeita se o servidor do governo não responder. */
export function abrirVLibras(): Promise<void> {
  if (!carregando) {
    carregando = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = `${VLIBRAS_URL}/vlibras-plugin.js`;
      script.async = true;
      script.onload = () => {
        try {
          if (!window.VLibras) throw new Error('VLibras indisponível');
          new window.VLibras.Widget(VLIBRAS_URL);
          resolve();
        } catch (erro) {
          reject(erro instanceof Error ? erro : new Error(String(erro)));
        }
      };
      script.onerror = () => {
        script.remove();
        reject(new Error('Falha ao baixar o VLibras'));
      };
      document.body.appendChild(script);
    }).then(() => esperarBotao());
    // Se falhar (sem internet, servidor fora do ar), a próxima tentativa baixa de novo
    carregando.catch(() => {
      carregando = null;
    });
  }
  return carregando.then(() => window.VLibrasWidget?.open?.(false));
}

/** Só para testes. */
export function _reiniciarVLibras() {
  carregando = null;
}
