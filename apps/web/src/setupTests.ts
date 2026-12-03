import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { definirIdioma } from './i18n/idioma';

afterEach(() => {
  cleanup();
  definirIdioma('pt'); // cada teste começa em português
});
