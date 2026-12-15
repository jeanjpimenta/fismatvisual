import ptBR from './pt-BR.json';
import enUS from './en-US.json';

export type LocaleCode = 'pt-BR' | 'en-US';
export type TranslationDict = typeof ptBR;

export const LOCALES: Record<LocaleCode, { label: string; dict: TranslationDict }> = {
  'pt-BR': { label: 'Português (BR)', dict: ptBR },
  'en-US': { label: 'English (US)', dict: enUS },
};

const LOCALE_STORAGE_KEY = 'fismat_funcoes_locale_v1';

export function getInitialLocale(): LocaleCode {
  const saved = localStorage.getItem(LOCALE_STORAGE_KEY);
  if (saved === 'pt-BR' || saved === 'en-US') return saved;
  return 'pt-BR';
}

export function saveLocale(code: LocaleCode): void {
  localStorage.setItem(LOCALE_STORAGE_KEY, code);
}
