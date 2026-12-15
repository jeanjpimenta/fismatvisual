export type SuiteLocale = 'pt-BR' | 'en';

const SUITE_LOCALE_KEY = 'fismatvisual_suite_locale_v1';

export function detectSuiteLocale(): SuiteLocale {
  const saved = localStorage.getItem(SUITE_LOCALE_KEY);
  if (saved === 'en' || saved === 'pt-BR') return saved;
  const sys = (typeof navigator !== 'undefined' ? navigator.language : 'pt-BR').toLowerCase();
  return sys.startsWith('en') ? 'en' : 'pt-BR';
}

export function saveSuiteLocale(loc: SuiteLocale) {
  localStorage.setItem(SUITE_LOCALE_KEY, loc);
}

export const SUITE_DICT: Record<SuiteLocale, Record<string, string>> = {
  'pt-BR': {
    support: 'APOIAR & FEEDBACK',
    updateBadge: 'ATUALIZAR',
    updateAvailable: 'está disponível.',
    whatsNew: 'NOVIDADES',
    updateRestart: 'ATUALIZAR E REINICIAR',
    downloading: 'BAIXANDO...',
    updating: 'ATUALIZANDO...',
    statusBadge: 'STATUS',
    manifestUrlLabel: 'URL DO MANIFESTO (GITHUB RELEASES)',
    saveSync: 'SALVAR E SINCRONIZAR',
    installer: 'INSTALADOR',
    sort: 'ORDENAR',
    sortName: 'Nome (A-Z)',
    sortStatus: 'Instalados primeiro',
    searchPlaceholder: 'Buscar módulos de Física e Matemática',
    byBrand: 'POR FISMAT VISUAL',
    tabAll: 'TODAS',
    tabPhysics: 'FÍSICA',
    tabMath: 'MATEMÁTICA',
    lastUpdate: 'Última atualização',
    open: 'ABRIR',
    install: 'INSTALAR',
    comingSoon: 'EM BREVE',
    updateTo: 'ATUALIZAR PARA',
    moreOpen: 'Abrir aplicativo',
    moreReinstall: 'Reinstalar / Atualizar',
    moreNotes: 'Ver novidades da versão',
    verified: 'VERIFICADO',
    viaGithub: 'VIA GITHUB RELEASES',
    syncedMsg: 'Catálogo sincronizado com sucesso via GitHub Releases.',
    inDev: 'Em desenvolvimento',
  },
  en: {
    support: 'SUPPORT & FEEDBACK',
    updateBadge: 'UPDATE',
    updateAvailable: 'is available.',
    whatsNew: "WHAT'S NEW",
    updateRestart: 'UPDATE & RESTART',
    downloading: 'DOWNLOADING...',
    updating: 'UPDATING...',
    statusBadge: 'STATUS',
    manifestUrlLabel: 'MANIFEST URL (GITHUB RELEASES)',
    saveSync: 'SAVE & SYNC',
    installer: 'INSTALLER',
    sort: 'SORT',
    sortName: 'Name (A-Z)',
    sortStatus: 'Installed first',
    searchPlaceholder: 'Search Physics & Math modules',
    byBrand: 'BY FISMAT VISUAL',
    tabAll: 'ALL',
    tabPhysics: 'PHYSICS',
    tabMath: 'MATHEMATICS',
    lastUpdate: 'Last updated',
    open: 'OPEN',
    install: 'INSTALL',
    comingSoon: 'COMING SOON',
    updateTo: 'UPDATE TO',
    moreOpen: 'Open application',
    moreReinstall: 'Reinstall / Update',
    moreNotes: 'View release notes',
    verified: 'VERIFIED',
    viaGithub: 'VIA GITHUB RELEASES',
    syncedMsg: 'Catalog synced successfully via GitHub Releases.',
    inDev: 'In development',
  },
};
