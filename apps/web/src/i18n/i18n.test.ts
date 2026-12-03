/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { EN } from './en';
import { cabecalhoIdioma, definirIdioma, idiomaAtual, traduzir } from './idioma';

// O Vitest roda dentro de apps/web
const RAIZ = join(process.cwd(), 'src');

function arquivos(pasta: string): string[] {
  return readdirSync(pasta).flatMap((nome: string) => {
    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) return nome === 'test' ? [] : arquivos(caminho);
    return /\.(ts|tsx)$/.test(nome) && !/\.test\.tsx?$/.test(nome) && !caminho.includes(`${join('src', 'i18n')}`) ? [caminho] : [];
  });
}

/** Lê uma string JS entre aspas simples ou duplas a partir de `i`. Devolve o texto e onde terminou. */
function lerString(fonte: string, i: number): [string, number] {
  const aspa = fonte[i];
  let texto = '';
  let j = i + 1;
  while (j < fonte.length && fonte[j] !== aspa) {
    if (fonte[j] === '\\') {
      texto += fonte[j + 1];
      j += 2;
    } else texto += fonte[j++];
  }
  return [texto, j + 1];
}

/** Strings literais dentro do 1º argumento de cada chamada t( … ) e traduzirAgora( … ). */
function chavesDeChamadas(fonte: string): string[] {
  const chaves: string[] = [];
  const re = /(?<![\w.])(?:t|traduzirAgora)\(/g;
  for (let m = re.exec(fonte); m; m = re.exec(fonte)) {
    let i = m.index + m[0].length;
    let profundidade = 0;
    while (i < fonte.length) {
      const c = fonte[i];
      if (c === "'" || c === '"') {
        const [texto, fim] = lerString(fonte, i);
        chaves.push(texto);
        i = fim;
        continue;
      }
      if (c === '`') break; // template literal: não é chave
      if (c === '(' || c === '{' || c === '[') profundidade++;
      if (c === ')' || c === '}' || c === ']') {
        if (profundidade === 0) break;
        profundidade--;
      }
      if (c === ',' && profundidade === 0) break;
      i++;
    }
  }
  return chaves;
}

/** Textos passados em português para componentes que traduzem por dentro (Carimbo, Confirmacao, Tarja...). */
function chavesIndiretas(fonte: string): string[] {
  const chaves: string[] = [];
  const padroes = [
    /<Carimbo[^>]*>\s*([^<{\s][^<]*?)\s*<\/Carimbo>/g,
    /\s(?:titulo|confirmar|cancelar|rotulo)="([^"]+)"/g,
    /\b(?:texto|rotulo|papel|descricao|pergunta|dica|camada|comoTestamos|titulo):\s*'((?:[^'\\]|\\.)+)'/g,
    /\? '(Afinidade (?:alta|média))' : '(Afinidade (?:alta|média))'/g,
    /\? '(Aprovado)' : '(Falhou)'/g,
  ];
  for (const re of padroes) for (const m of fonte.matchAll(re)) chaves.push(...m.slice(1).filter(Boolean));
  // Listas de constantes com textos (salas, pilares, abertura, sugestões, títulos das abas do navegador)
  for (const m of fonte.matchAll(/const (?:SALAS|PILARES|LINHAS|SUGESTOES|TITULOS)\b[^=]*=\s*([\s\S]*?)\n(?:\]|\});?/g)) {
    for (const s of m[1].matchAll(/'((?:[^'\\]|\\.)+)'/g)) chaves.push(s[1]);
  }
  return chaves;
}

const ignorar = (k: string) => k.trim() === '' || k.startsWith('/') || /^[\d.]+$/.test(k) || /^(?:[\w-]+)$/.test(k) && k === k.toLowerCase() && !(k in EN);

describe('dicionário inglês', () => {
  it('tem tradução para todo texto passado a t() e aos componentes que traduzem', () => {
    const faltando = new Set<string>();
    const vistas = new Set<string>();
    for (const arquivo of arquivos(RAIZ)) {
      const fonte = readFileSync(arquivo, 'utf8');
      for (const k of [...chavesDeChamadas(fonte), ...chavesIndiretas(fonte)]) {
        if (ignorar(k)) continue;
        vistas.add(k);
        if (!(k in EN)) faltando.add(`${k}  ←  ${arquivo.replace(RAIZ, 'src')}`);
      }
    }
    expect([...faltando]).toEqual([]);
    expect(vistas.size).toBeGreaterThan(350); // o varredor está mesmo achando os textos
  });

  it('mantém as mesmas {variáveis} nas duas línguas', () => {
    const errados = Object.entries(EN).filter(([pt, en]) => {
      const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
      return vars(pt) !== vars(en);
    });
    expect(errados).toEqual([]);
  });
});

describe('troca de idioma', () => {
  afterEach(() => definirIdioma('pt'));

  it('começa em português e troca tudo para inglês', () => {
    expect(idiomaAtual()).toBe('pt');
    expect(traduzir('Prazos')).toBe('Prazos');
    definirIdioma('en');
    expect(traduzir('Prazos')).toBe('Deadlines');
    expect(traduzir('Etapa {numero}:', { numero: 3 })).toBe('Stage 3:');
    expect(document.documentElement.lang).toBe('en');
    expect(cabecalhoIdioma()).toEqual({ 'accept-language': 'en' });
  });

  it('cai no português quando falta tradução e guarda a escolha no navegador', () => {
    definirIdioma('en');
    expect(traduzir('Texto que ninguém traduziu')).toBe('Texto que ninguém traduziu');
    expect(localStorage.getItem('threshold:idioma')).toBe('en');
    definirIdioma('pt');
    expect(document.documentElement.lang).toBe('pt-BR');
  });
});
