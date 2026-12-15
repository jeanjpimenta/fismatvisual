import { useEffect, useMemo, useRef, useState } from 'react';
import { getVersion } from '@tauri-apps/api/app';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { open } from '@tauri-apps/plugin-shell';
import {
  ArrowUpRight,
  Atom,
  Box,
  Check,
  Compass,
  Heart,
  LayoutGrid,
  List,
  Moon,
  MoreHorizontal,
  Orbit,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  Waves,
  X,
} from 'lucide-react';
import {
  detectSuiteLocale,
  saveSuiteLocale,
  SUITE_DICT,
  type SuiteLocale,
} from './i18n';

interface InstalledAppInfo {
  id: string;
  installed: boolean;
  exe_path: string | null;
  version: string | null;
}

interface DownloadProgress {
  id: string;
  downloaded: number;
  total: number;
}

interface SuiteSelfInfo {
  latestVersion: string;
  installerUrl: string;
  installerFile: string;
  msiUrl?: string;
  msiFile?: string;
  exeUrl?: string;
  exeFile?: string;
  debUrl?: string;
  debFile?: string;
  appImageUrl?: string;
  appImageFile?: string;
}

type AppCategory = 'fisica' | 'matematica';

interface SuiteAppEntry {
  id: string;
  category: AppCategory;
  name: string;
  subtitle: string;
  description: string;
  latestVersion: string;
  updatedAt: string;
  accentColor: string;
  installerUrl: string;
  installerFile: string;
  msiUrl?: string;
  msiFile?: string;
  exeUrl?: string;
  exeFile?: string;
  debUrl?: string;
  debFile?: string;
  appImageUrl?: string;
  appImageFile?: string;
  changelog: string;
  comingSoon?: boolean;
}

interface CacheInfo {
  cache_dir: string;
  file_count: number;
  total_bytes: number;
}

const GITHUB_REPO_URL = 'https://github.com/jeanjpimenta/fismatvisual';
const DEFAULT_MANIFEST_URL = `${GITHUB_REPO_URL}/releases/latest/download/suite-manifest.json`;

const THEME_KEY = 'fismatvisual_suite_theme_v1';
const MANIFEST_KEY = 'fismatvisual_suite_manifest_v1';
const DOWNLOAD_DIR_KEY = 'fismatvisual_suite_download_dir_v1';
const SORT_KEY = 'fismatvisual_suite_sort_v1';
const CARD_ORDER_KEY = 'fismatvisual_suite_card_order_v1';
const FMT_KEY = 'fismatvisual_suite_installer_fmt_v1';
const TAB_KEY = 'fismatvisual_suite_active_tab_v1';
const AUTOCHECK_MIN_KEY = 'fismatvisual_suite_autocheck_min_v1';

const DEFAULT_APPS: SuiteAppEntry[] = [
  {
    id: 'fismat-mecanica',
    category: 'fisica',
    name: 'FisMat Mecânica & Órbitas',
    subtitle: 'Gravitação, pêndulos e espaço de fase',
    description:
      'Simule órbitas keplerianas, pêndulos duplos caóticos, colisões elásticas e retratos de fase em tempo real.',
    latestVersion: '0.1.0',
    updatedAt: '15 de dez. de 2026',
    accentColor: '#D97706',
    installerUrl: `${GITHUB_REPO_URL}/releases/latest/download/FisMat-Mecanica_0.1.0_x64_en-US.msi`,
    installerFile: 'FisMat-Mecanica_0.1.0_x64_en-US.msi',
    changelog: 'Módulo planejado: mecânica clássica e dinâmica orbital interativa.',
    comingSoon: true,
  },
  {
    id: 'fismat-ondas',
    category: 'fisica',
    name: 'FisMat Ondas & Cordas',
    subtitle: 'Modos vibracionais e interferência',
    description:
      'Explore cordas vibrantes, harmônicos, interferência de ondas, efeito Doppler e pacotes de ondas quânticas.',
    latestVersion: '0.1.0',
    updatedAt: '15 de dez. de 2026',
    accentColor: '#0D9488',
    installerUrl: `${GITHUB_REPO_URL}/releases/latest/download/FisMat-Ondas_0.1.0_x64_en-US.msi`,
    installerFile: 'FisMat-Ondas_0.1.0_x64_en-US.msi',
    changelog: 'Módulo planejado: fenômenos ondulatórios e física quântica visual.',
    comingSoon: true,
  },
  {
    id: 'fismat-eletro',
    category: 'fisica',
    name: 'FisMat Eletromagnetismo',
    subtitle: 'Campos 3D, fluxo e força de Lorentz',
    description:
      'Visualize linhas de campo elétrico e magnético em 3D, equipotenciais e trajetórias de partículas carregadas.',
    latestVersion: '0.1.0',
    updatedAt: '15 de dez. de 2026',
    accentColor: '#0284C7',
    installerUrl: `${GITHUB_REPO_URL}/releases/latest/download/FisMat-Eletro_0.1.0_x64_en-US.msi`,
    installerFile: 'FisMat-Eletro_0.1.0_x64_en-US.msi',
    changelog: 'Módulo planejado: eletrostática, magnetostática e equações de Maxwell.',
    comingSoon: true,
  },
  {
    id: 'fismat-funcoes',
    category: 'matematica',
    name: 'FisMat Explorador de Funções',
    subtitle: 'Superfícies 3D z = f(x, y) e curvas de nível',
    description:
      'Explore superfícies 3D interativas, ponto móvel P, parâmetros animados (a, b, c), curvas de nível e expressões personalizadas.',
    latestVersion: '0.1.0',
    updatedAt: '15 de dez. de 2026',
    accentColor: '#3730A3',
    installerUrl: `${GITHUB_REPO_URL}/releases/latest/download/FisMat.Funcoes_0.1.0_x64_en-US.msi`,
    installerFile: 'FisMat.Funcoes_0.1.0_x64_en-US.msi',
    changelog: 'v0.1.0: Lançamento inicial em PT-BR com Three.js, 10 presets, parser matemático, curvas de nível e modo apresentação.',
    comingSoon: false,
  },
  {
    id: 'fismat-hiperespaco',
    category: 'matematica',
    name: 'FisMat Hiperespaço 4D',
    subtitle: 'Tesseratos, politopos 4D e projeções',
    description:
      'Rotacione tesseratos e células 4D em tempo real, explore seções transversais e projeções estereográficas.',
    latestVersion: '0.1.0',
    updatedAt: '15 de dez. de 2026',
    accentColor: '#3730A3',
    installerUrl: `${GITHUB_REPO_URL}/releases/latest/download/FisMat-Hiperespaco_0.1.0_x64_en-US.msi`,
    installerFile: 'FisMat-Hiperespaco_0.1.0_x64_en-US.msi',
    changelog: 'Módulo planejado: laboratório interativo de 4ª dimensão e politopos regulares.',
    comingSoon: true,
  },
  {
    id: 'fismat-variedades',
    category: 'matematica',
    name: 'FisMat Variedades & Topologia',
    subtitle: 'Calabi-Yau, superfícies e nós',
    description:
      'Inspecione seções de variedades de Calabi-Yau, garrafas de Klein, fitas de Möbius e nós tóricos.',
    latestVersion: '0.1.0',
    updatedAt: '15 de dez. de 2026',
    accentColor: '#7C3AED',
    installerUrl: `${GITHUB_REPO_URL}/releases/latest/download/FisMat-Variedades_0.1.0_x64_en-US.msi`,
    installerFile: 'FisMat-Variedades_0.1.0_x64_en-US.msi',
    changelog: 'Módulo planejado: geometria diferencial e topologia interativa.',
    comingSoon: true,
  },
  {
    id: 'fismat-fractais',
    category: 'matematica',
    name: 'FisMat Fractais & Cálculo',
    subtitle: 'Atratores, campos vetoriais e caos',
    description:
      'Explore atratores de Lorenz, conjuntos de Mandelbrot/Julia, gradiente, rotacional e superfícies paramétricas.',
    latestVersion: '0.1.0',
    updatedAt: '15 de dez. de 2026',
    accentColor: '#059669',
    installerUrl: `${GITHUB_REPO_URL}/releases/latest/download/FisMat-Fractais_0.1.0_x64_en-US.msi`,
    installerFile: 'FisMat-Fractais_0.1.0_x64_en-US.msi',
    changelog: 'Módulo planejado: sistemas dinâmicos, fractais e cálculo multivariável.',
    comingSoon: true,
  },
];

function renderAppGlyph(id: string, color: string) {
  switch (id) {
    case 'fismat-mecanica':
      return <Orbit size={22} color={color} />;
    case 'fismat-ondas':
      return <Waves size={22} color={color} />;
    case 'fismat-eletro':
      return <Atom size={22} color={color} />;
    case 'fismat-hiperespaco':
      return <Box size={22} color={color} />;
    case 'fismat-variedades':
      return <Compass size={22} color={color} />;
    case 'fismat-fractais':
      return <Sparkles size={22} color={color} />;
    default:
      return <Box size={22} color={color} />;
  }
}

function formatMb(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1);
}

function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map(Number);
  const pb = b.replace(/^v/i, '').split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [locale, setLocale] = useState<SuiteLocale>(() => detectSuiteLocale());
  const t = (key: string) => SUITE_DICT[locale][key] ?? SUITE_DICT['pt-BR'][key] ?? key;

  const [activeTab, setActiveTab] = useState<'all' | AppCategory>(() => {
    const saved = localStorage.getItem(TAB_KEY);
    if (saved === 'fisica' || saved === 'matematica') return saved;
    return 'all';
  });

  const [suiteVersion, setSuiteVersion] = useState('1.0.0');
  const [suiteRemote, setSuiteRemote] = useState<SuiteSelfInfo | null>(null);
  const [apps, setApps] = useState<SuiteAppEntry[]>(DEFAULT_APPS);
  const [installedMap, setInstalledMap] = useState<Record<string, InstalledAppInfo>>({});
  const [progressMap, setProgressMap] = useState<Record<string, DownloadProgress>>({});
  const [manifestUrl, setManifestUrl] = useState<string>(
    () => localStorage.getItem(MANIFEST_KEY) || DEFAULT_MANIFEST_URL
  );
  const [downloadDir, setDownloadDir] = useState<string>(
    () => localStorage.getItem(DOWNLOAD_DIR_KEY) || ''
  );
  const [autoCheckMin, setAutoCheckMin] = useState<number>(() => {
    const raw = Number(localStorage.getItem(AUTOCHECK_MIN_KEY));
    return Number.isFinite(raw) && raw >= 0 ? raw : 15;
  });
  const [cacheInfo, setCacheInfo] = useState<CacheInfo | null>(null);
  const [settingsTab, setSettingsTab] = useState<'general' | 'updates' | 'storage' | 'about'>('general');
  const [search, setSearch] = useState('');
  const isLinux = typeof navigator !== 'undefined' && /linux/i.test(navigator.userAgent);

  const [cardOrder, setCardOrder] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(CARD_ORDER_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const [sortBy, setSortBy] = useState<'name' | 'status' | 'custom'>(() => {
    const saved = localStorage.getItem(SORT_KEY);
    if (saved === 'custom') return 'custom';
    if (saved === 'status') return 'status';
    return 'name';
  });

  const [installerFormat, setInstallerFormat] = useState<'msi' | 'exe' | 'deb' | 'appimage'>(() => {
    const saved = localStorage.getItem(FMT_KEY);
    if (isLinux) return saved === 'appimage' ? 'appimage' : 'deb';
    return saved === 'exe' ? 'exe' : 'msi';
  });

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showConfig, setShowConfig] = useState(false);
  const [donateOpen, setDonateOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [bannerText, setBannerText] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [lastChecked, setLastChecked] = useState('agora');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const handleSelectTab = (tab: 'all' | AppCategory) => {
    setActiveTab(tab);
    localStorage.setItem(TAB_KEY, tab);
  };

  const scanInstalled = async () => {
    try {
      const list = await invoke<InstalledAppInfo[]>('check_installed_apps');
      const map: Record<string, InstalledAppInfo> = {};
      for (const item of list) map[item.id] = item;
      setInstalledMap(map);
    } catch {
      // ignore in browser preview
    }
  };

  const refreshCacheInfo = async (dirOverride?: string) => {
    try {
      const info = await invoke<CacheInfo>('get_installer_cache_info', {
        downloadDir: (dirOverride ?? downloadDir).trim() || null,
      });
      setCacheInfo(info);
    } catch {
      // ignore
    }
  };

  const checkUpdates = async (silent = false) => {
    setSyncing(true);
    try {
      let rawText = '';
      try {
        rawText = await invoke<string>('fetch_manifest', { url: manifestUrl });
      } catch {
        const res = await fetch(manifestUrl);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        rawText = await res.text();
      }
      const data = JSON.parse(rawText);
      if (data.suite) setSuiteRemote(data.suite);
      if (Array.isArray(data.apps) && data.apps.length > 0) {
        setApps(data.apps);
      }
      setLastChecked(
        new Date().toLocaleTimeString(locale === 'pt-BR' ? 'pt-BR' : 'en-US', {
          hour: '2-digit',
          minute: '2-digit',
        })
      );
      if (!silent) {
        setBannerText(t('syncedMsg'));
      }
    } catch (e) {
      if (!silent) {
        setBannerText(
          locale === 'pt-BR'
            ? `Catálogo local ativo (manifesto remoto ainda não publicado: ${String(e)})`
            : `Local catalog active (remote manifest not yet published: ${String(e)})`
        );
      }
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    getVersion().then(setSuiteVersion).catch(() => {});
    void scanInstalled();
    void checkUpdates(true);
    void refreshCacheInfo();

    const unlistenPromise = listen<DownloadProgress>('download-progress', (ev) => {
      setProgressMap((prev) => ({ ...prev, [ev.payload.id]: ev.payload }));
    });
    return () => {
      void unlistenPromise.then((u) => u());
    };
  }, []);

  useEffect(() => {
    if (autoCheckMin <= 0) return;
    const ms = autoCheckMin * 60 * 1000;
    const timer = setInterval(() => {
      void scanInstalled();
      void checkUpdates(true);
    }, ms);
    return () => clearInterval(timer);
  }, [autoCheckMin, manifestUrl]);

  const resolvePackage = (item: {
    installerUrl: string;
    installerFile: string;
    msiUrl?: string;
    msiFile?: string;
    exeUrl?: string;
    exeFile?: string;
    debUrl?: string;
    debFile?: string;
    appImageUrl?: string;
    appImageFile?: string;
  }) => {
    if (installerFormat === 'exe' && item.exeUrl && item.exeFile) {
      return { url: item.exeUrl, fileName: item.exeFile };
    }
    if (installerFormat === 'deb' && item.debUrl && item.debFile) {
      return { url: item.debUrl, fileName: item.debFile };
    }
    if (installerFormat === 'appimage' && item.appImageUrl && item.appImageFile) {
      return { url: item.appImageUrl, fileName: item.appImageFile };
    }
    if (item.msiUrl && item.msiFile) {
      return { url: item.msiUrl, fileName: item.msiFile };
    }
    return { url: item.installerUrl, fileName: item.installerFile };
  };

  const handleInstallOrUpdate = async (app: SuiteAppEntry, silent = true) => {
    if (app.comingSoon) return;
    const pkg = resolvePackage(app);
    setBusyId(app.id);
    try {
      const msg = await invoke<string>('download_and_run_installer', {
        id: app.id,
        url: pkg.url,
        fileName: pkg.fileName,
        silent,
        selfUpdate: false,
        downloadDir: downloadDir.trim() || null,
      });
      setBannerText(msg);
      await scanInstalled();
    } catch (e) {
      setBannerText(`Erro ao instalar ${app.name}: ${String(e)}`);
    } finally {
      setBusyId(null);
      setProgressMap((p) => {
        const next = { ...p };
        delete next[app.id];
        return next;
      });
    }
  };

  const handleSelfUpdate = async () => {
    if (!suiteRemote) return;
    const pkg = resolvePackage(suiteRemote);
    setBusyId('suite-self');
    try {
      await invoke<string>('download_and_run_installer', {
        id: 'suite-self',
        url: pkg.url,
        fileName: pkg.fileName,
        silent: true,
        selfUpdate: true,
        downloadDir: downloadDir.trim() || null,
      });
    } catch (e) {
      setBannerText(`Erro ao atualizar FisMat Visual Suite: ${String(e)}`);
      setBusyId(null);
    }
  };

  const handleOpenApp = async (app: SuiteAppEntry) => {
    const info = installedMap[app.id];
    if (!info?.exe_path) return;
    try {
      await invoke('launch_app', { exePath: info.exe_path });
    } catch (e) {
      setBannerText(String(e));
    }
  };

  const hasSuiteUpdate =
    suiteRemote && compareSemver(suiteRemote.latestVersion, suiteVersion) > 0;

  const counts = useMemo(() => {
    let fisica = 0;
    let matematica = 0;
    for (const a of apps) {
      if (a.category === 'fisica') fisica++;
      else matematica++;
    }
    return { all: apps.length, fisica, matematica };
  }, [apps]);

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = apps.filter((a) => {
      if (activeTab !== 'all' && a.category !== activeTab) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.subtitle.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'custom' && cardOrder.length > 0) {
        const idxA = cardOrder.indexOf(a.id);
        const idxB = cardOrder.indexOf(b.id);
        const posA = idxA === -1 ? 999 : idxA;
        const posB = idxB === -1 ? 999 : idxB;
        if (posA !== posB) return posA - posB;
      }
      if (sortBy === 'status') {
        const ia = installedMap[a.id]?.installed ? 0 : a.comingSoon ? 2 : 1;
        const ib = installedMap[b.id]?.installed ? 0 : b.comingSoon ? 2 : 1;
        if (ia !== ib) return ia - ib;
      }
      return a.name.localeCompare(b.name);
    });
  }, [apps, activeTab, search, sortBy, installedMap, cardOrder]);

  const handleCardDrop = (fromId: string, targetId: string) => {
    if (!fromId || fromId === targetId) return;
    const baseOrder = filteredApps.map((a) => a.id);
    for (const a of apps) {
      if (!baseOrder.includes(a.id)) baseOrder.push(a.id);
    }
    const fromIdx = baseOrder.indexOf(fromId);
    const toIdx = baseOrder.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const nextOrder = [...baseOrder];
    const [moved] = nextOrder.splice(fromIdx, 1);
    nextOrder.splice(toIdx, 0, moved);
    setCardOrder(nextOrder);
    setSortBy('custom');
    localStorage.setItem(CARD_ORDER_KEY, JSON.stringify(nextOrder));
    localStorage.setItem(SORT_KEY, 'custom');
  };

  const pointerDragRef = useRef<{ id: string; startX: number; startY: number; active: boolean } | null>(null);
  const dragOverRef = useRef<string | null>(null);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const pd = pointerDragRef.current;
      if (!pd) return;
      if (!pd.active) {
        if (Math.hypot(e.clientX - pd.startX, e.clientY - pd.startY) < 6) return;
        pd.active = true;
        setDragId(pd.id);
      }
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-app-id]');
      const targetId = el?.getAttribute('data-app-id') || null;
      dragOverRef.current = targetId;
      setDragOverId(targetId);
    };
    const onPointerUp = () => {
      const pd = pointerDragRef.current;
      if (pd?.active && dragOverRef.current && dragOverRef.current !== pd.id) {
        handleCardDrop(pd.id, dragOverRef.current);
      }
      pointerDragRef.current = null;
      dragOverRef.current = null;
      setDragId(null);
      setDragOverId(null);
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  });

  const suiteProg = progressMap['suite-self'];

  return (
    <div className="ac-shell">
      <header className="ac-topbar">
        <div className="ac-topbar-inner">
          <div className="ac-brand">
            <img src="/logo.png" alt="FisMat Visual" className="ac-brand-logo" />
            <span className="ac-brand-name">FISMAT VISUAL</span>
            <span className="ac-brand-sep">|</span>
            <span className="ac-brand-sub">FISMAT VISUAL APP SUITE · V{suiteVersion}</span>
          </div>

          <div className="ac-topbar-right">
            {hasSuiteUpdate && suiteRemote && (
              <button
                type="button"
                className="ac-btn-dark"
                style={{ padding: '4px 10px', fontSize: 10 }}
                onClick={handleSelfUpdate}
                disabled={busyId === 'suite-self'}
              >
                {busyId === 'suite-self'
                  ? t('downloading')
                  : `${locale === 'pt-BR' ? 'ATUALIZAR SUITE' : 'UPDATE SUITE'} v${suiteRemote.latestVersion}`}
              </button>
            )}
            <button
              type="button"
              className="ac-donate-btn"
              onClick={() => setDonateOpen(true)}
            >
              <Heart size={12} /> {t('support')}
            </button>
            <button
              type="button"
              className="ac-icon-btn"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              title={locale === 'pt-BR' ? 'Alternar tema Claro / Escuro' : 'Toggle Light / Dark theme'}
            >
              {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
            </button>
            <button
              type="button"
              className={`ac-icon-btn ${showConfig ? 'active' : ''}`}
              onClick={() => setShowConfig((v) => !v)}
              title={locale === 'pt-BR' ? 'Configurações da Suíte' : 'Suite Settings'}
            >
              <Settings size={14} />
            </button>
          </div>
        </div>
      </header>

      <div className="ac-container">
        {hasSuiteUpdate && suiteRemote && (
          <div className="ac-banner" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div className="ac-banner-left">
                <span className="ac-banner-pill">{t('updateBadge')}</span>
                <span>
                  FisMat Visual App Suite {suiteRemote.latestVersion} {t('updateAvailable')}
                </span>
              </div>
              <div className="ac-banner-right">
                <button
                  type="button"
                  className="ac-link-upper"
                  onClick={() => open(`${GITHUB_REPO_URL}/releases`)}
                >
                  {t('whatsNew')} <ArrowUpRight size={12} />
                </button>
                <button
                  type="button"
                  className="ac-btn-dark"
                  onClick={handleSelfUpdate}
                  disabled={busyId === 'suite-self'}
                >
                  {busyId === 'suite-self' ? t('downloading') : t('updateRestart')}
                </button>
              </div>
            </div>

            {busyId === 'suite-self' && (
              <div className="ac-progress-wrap">
                <div className="ac-progress-text">
                  <span>
                    {suiteProg ? `${formatMb(suiteProg.downloaded)} MB` : '0.0 MB'}
                    {suiteProg && suiteProg.total > 0 ? ` / ${formatMb(suiteProg.total)} MB` : ''}
                  </span>
                  <span>
                    {suiteProg && suiteProg.total > 0
                      ? `${Math.min(100, Math.round((suiteProg.downloaded / suiteProg.total) * 100))}%`
                      : '...'}
                  </span>
                </div>
                <div className="ac-progress-track">
                  <div
                    className="ac-progress-bar"
                    style={{
                      width: `${
                        suiteProg && suiteProg.total > 0
                          ? Math.min(100, Math.round((suiteProg.downloaded / suiteProg.total) * 100))
                          : 20
                      }%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {bannerText && (
          <div className="ac-banner info">
            <div className="ac-banner-left">
              <span className="ac-banner-pill">{t('statusBadge')}</span>
              <span>{bannerText}</span>
            </div>
            <button type="button" className="ac-banner-close" onClick={() => setBannerText(null)}>
              <X size={14} />
            </button>
          </div>
        )}

        {/* Toolbar */}
        <div className="ac-toolbar">
          <div className="ac-toolbar-left">
            <span className="ac-field-label">{t('installer')}</span>
            <select
              className="ac-select"
              value={installerFormat}
              onChange={(e) => {
                const fmt = e.target.value as 'msi' | 'exe' | 'deb' | 'appimage';
                setInstallerFormat(fmt);
                localStorage.setItem(FMT_KEY, fmt);
              }}
            >
              {!isLinux ? (
                <>
                  <option value="msi">Windows (.msi)</option>
                  <option value="exe">Windows (.exe)</option>
                </>
              ) : (
                <>
                  <option value="deb">Linux (.deb)</option>
                  <option value="appimage">Linux (.AppImage)</option>
                </>
              )}
            </select>

            <span className="ac-field-label">{t('sort')}</span>
            <select
              className="ac-select"
              value={sortBy}
              onChange={(e) => {
                const next = e.target.value as 'name' | 'status' | 'custom';
                setSortBy(next);
                localStorage.setItem(SORT_KEY, next);
              }}
            >
              <option value="name">{t('sortName')}</option>
              <option value="status">{t('sortStatus')}</option>
              <option value="custom">
                {locale === 'pt-BR' ? 'Personalizada (Arrastar)' : 'Custom (Drag)'}
              </option>
            </select>
          </div>

          <div className="ac-toolbar-right">
            <input
              type="text"
              className="ac-input"
              placeholder={t('searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="ac-view-toggle">
              <button
                type="button"
                className={viewMode === 'grid' ? 'active' : ''}
                onClick={() => setViewMode('grid')}
                title="Grid"
              >
                <LayoutGrid size={14} />
              </button>
              <button
                type="button"
                className={viewMode === 'list' ? 'active' : ''}
                onClick={() => setViewMode('list')}
                title="Lista"
              >
                <List size={14} />
              </button>
            </div>
            <button
              type="button"
              className="ac-icon-btn"
              onClick={() => {
                void scanInstalled();
                void checkUpdates(false);
              }}
              title={locale === 'pt-BR' ? 'Sincronizar via GitHub' : 'Sync via GitHub'}
            >
              <RefreshCw size={14} className={syncing ? 'ac-spin' : ''} />
            </button>
          </div>
        </div>

        {/* Abas: Todas / Física / Matemática */}
        <nav className="ac-tabs-bar" aria-label="Categorias">
          <button
            type="button"
            className={`ac-tab-btn ${activeTab === 'all' ? 'active' : ''}`}
            onClick={() => handleSelectTab('all')}
          >
            <span>{t('tabAll')}</span>
            <span className="ac-tab-count">{counts.all}</span>
          </button>
          <button
            type="button"
            className={`ac-tab-btn ${activeTab === 'fisica' ? 'active' : ''}`}
            onClick={() => handleSelectTab('fisica')}
          >
            <Atom size={13} />
            <span>{t('tabPhysics')}</span>
            <span className="ac-tab-count">{counts.fisica}</span>
          </button>
          <button
            type="button"
            className={`ac-tab-btn ${activeTab === 'matematica' ? 'active' : ''}`}
            onClick={() => handleSelectTab('matematica')}
          >
            <Box size={13} />
            <span>{t('tabMath')}</span>
            <span className="ac-tab-count">{counts.matematica}</span>
          </button>
        </nav>

        {/* Apps Grid / List */}
        <main className="ac-main">
          <div className={viewMode === 'grid' ? 'ac-grid' : 'ac-list'}>
            {filteredApps.map((app) => {
              const info = installedMap[app.id];
              const isInstalled = Boolean(info?.installed);
              const currentVer = info?.version || null;
              const hasUpdate =
                isInstalled &&
                currentVer !== null &&
                compareSemver(app.latestVersion, currentVer) > 0;
              const prog = progressMap[app.id];
              const isBusy = busyId === app.id;

              return (
                <article
                  key={app.id}
                  data-app-id={app.id}
                  className={`ac-card ${dragId === app.id ? 'dragging' : ''} ${dragOverId === app.id ? 'drag-over' : ''}`}
                >
                  <div
                    className={`ac-card-head ${isInstalled ? 'installed' : ''}`}
                    onPointerDown={(e) => {
                      if ((e.target as HTMLElement).closest('button')) return;
                      pointerDragRef.current = {
                        id: app.id,
                        startX: e.clientX,
                        startY: e.clientY,
                        active: false,
                      };
                    }}
                  >
                    <div className="ac-card-icon">
                      {renderAppGlyph(app.id, app.accentColor)}
                    </div>
                    <div className="ac-card-title-wrap">
                      <div className="ac-card-title">{app.name}</div>
                      <div className="ac-card-sub">{app.subtitle}</div>
                    </div>
                  </div>

                  <div className="ac-card-body">
                    <div className="ac-card-author-row">
                      <span className="ac-card-author">{t('byBrand')}</span>
                      <span className="ac-cat-badge">
                        {app.category === 'fisica' ? t('tabPhysics') : t('tabMath')}
                      </span>
                    </div>
                    <p className="ac-card-desc">{app.description}</p>

                    {isBusy && (
                      <div className="ac-progress-wrap">
                        <div className="ac-progress-text">
                          <span>
                            {prog ? `${formatMb(prog.downloaded)} MB` : '0.0 MB'}
                            {prog && prog.total > 0 ? ` / ${formatMb(prog.total)} MB` : ''}
                          </span>
                          <span>
                            {prog && prog.total > 0
                              ? `${Math.min(100, Math.round((prog.downloaded / prog.total) * 100))}%`
                              : '...'}
                          </span>
                        </div>
                        <div className="ac-progress-track">
                          <div
                            className="ac-progress-bar"
                            style={{
                              width: `${
                                prog && prog.total > 0
                                  ? Math.min(100, Math.round((prog.downloaded / prog.total) * 100))
                                  : 25
                              }%`,
                            }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="ac-card-meta">
                      <span className="ac-version-pill">
                        {isInstalled ? `v${currentVer || app.latestVersion}` : `v${app.latestVersion}`}
                      </span>
                      <span className="ac-meta-right">
                        {isInstalled ? (
                          <>
                            <Check size={12} /> {t('verified')}
                          </>
                        ) : app.comingSoon ? (
                          t('inDev')
                        ) : (
                          t('viaGithub')
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="ac-card-actions">
                    {isInstalled && !hasUpdate ? (
                      <button
                        type="button"
                        className="ac-action-main primary"
                        onClick={() => void handleOpenApp(app)}
                      >
                        {t('open')}
                      </button>
                    ) : hasUpdate ? (
                      <button
                        type="button"
                        className="ac-action-main primary"
                        disabled={isBusy}
                        onClick={() => void handleInstallOrUpdate(app, true)}
                      >
                        {isBusy ? t('updating') : `${t('updateTo')} v${app.latestVersion}`}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className={`ac-action-main ${app.comingSoon ? '' : 'primary'}`}
                        disabled={Boolean(app.comingSoon) || isBusy}
                        onClick={() => void handleInstallOrUpdate(app, true)}
                      >
                        {isBusy
                          ? t('downloading')
                          : app.comingSoon
                            ? t('comingSoon')
                            : t('install')}
                      </button>
                    )}

                    <button
                      type="button"
                      className="ac-action-more"
                      onClick={() => setOpenMenuId((prev) => (prev === app.id ? null : app.id))}
                    >
                      <MoreHorizontal size={15} />
                    </button>

                    {openMenuId === app.id && (
                      <div className="ac-dropdown">
                        {isInstalled && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              void handleOpenApp(app);
                            }}
                          >
                            {t('moreOpen')}
                          </button>
                        )}
                        {!app.comingSoon && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              void handleInstallOrUpdate(app, false);
                            }}
                          >
                            {t('moreReinstall')}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            setBannerText(`${app.name}: ${app.changelog}`);
                          }}
                        >
                          {t('moreNotes')}
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </main>
      </div>

      <footer className="ac-footer">
        <div className="ac-footer-inner">
          <span>FisMat Visual App Suite · fismatvisual.com.br</span>
          <span>
            {t('lastUpdate')}: {lastChecked}
          </span>
        </div>
      </footer>

      {/* Settings Modal */}
      {showConfig && (
        <div className="ac-modal-backdrop" onClick={() => setShowConfig(false)}>
          <div className="ac-modal ac-settings-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ac-modal-head">
              <div className="ac-modal-tabs">
                <button
                  type="button"
                  className={settingsTab === 'general' ? 'active' : ''}
                  onClick={() => setSettingsTab('general')}
                >
                  {locale === 'pt-BR' ? 'GERAL & APARÊNCIA' : 'GENERAL & APPEARANCE'}
                </button>
                <button
                  type="button"
                  className={settingsTab === 'updates' ? 'active' : ''}
                  onClick={() => setSettingsTab('updates')}
                >
                  {locale === 'pt-BR' ? 'ATUALIZAÇÕES' : 'UPDATES'}
                </button>
                <button
                  type="button"
                  className={settingsTab === 'storage' ? 'active' : ''}
                  onClick={() => {
                    setSettingsTab('storage');
                    void refreshCacheInfo();
                  }}
                >
                  {locale === 'pt-BR' ? 'DOWNLOADS & CACHE' : 'DOWNLOADS & CACHE'}
                </button>
                <button
                  type="button"
                  className={settingsTab === 'about' ? 'active' : ''}
                  onClick={() => setSettingsTab('about')}
                >
                  {locale === 'pt-BR' ? 'SOBRE' : 'ABOUT'}
                </button>
              </div>
              <button type="button" className="ac-banner-close" onClick={() => setShowConfig(false)}>
                <X size={14} />
              </button>
            </div>

            <div className="ac-modal-body">
              {settingsTab === 'general' && (
                <div className="ac-settings-grid">
                  <label className="ac-settings-field">
                    <span>{locale === 'pt-BR' ? 'Idioma da interface' : 'Interface language'}</span>
                    <select
                      className="ac-select"
                      value={locale}
                      onChange={(e) => {
                        const next = e.target.value as SuiteLocale;
                        setLocale(next);
                        saveSuiteLocale(next);
                      }}
                    >
                      <option value="pt-BR">Português (Brasil)</option>
                      <option value="en">English (US)</option>
                    </select>
                  </label>

                  <label className="ac-settings-field">
                    <span>{locale === 'pt-BR' ? 'Tema visual' : 'Visual theme'}</span>
                    <select
                      className="ac-select"
                      value={theme}
                      onChange={(e) => setTheme(e.target.value as 'light' | 'dark')}
                    >
                      <option value="light">
                        {locale === 'pt-BR' ? 'Claro Confortável (Papel)' : 'Soft Light (Paper)'}
                      </option>
                      <option value="dark">
                        {locale === 'pt-BR' ? 'Escuro (Calystria Space)' : 'Dark (Calystria Space)'}
                      </option>
                    </select>
                  </label>
                </div>
              )}

              {settingsTab === 'updates' && (
                <div className="ac-settings-stack">
                  <label className="ac-settings-field">
                    <span>{t('manifestUrlLabel')}</span>
                    <input
                      type="text"
                      className="ac-input"
                      value={manifestUrl}
                      onChange={(e) => setManifestUrl(e.target.value)}
                    />
                  </label>
                  <label className="ac-settings-field">
                    <span>
                      {locale === 'pt-BR'
                        ? 'Verificar atualizações automaticamente (minutos, 0 = manual)'
                        : 'Auto-check for updates (minutes, 0 = manual)'}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={1440}
                      className="ac-input"
                      value={autoCheckMin}
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        setAutoCheckMin(val);
                        localStorage.setItem(AUTOCHECK_MIN_KEY, String(val));
                      }}
                    />
                  </label>
                  <div className="ac-settings-row">
                    <button
                      type="button"
                      className="ac-btn-dark"
                      onClick={() => {
                        localStorage.setItem(MANIFEST_KEY, manifestUrl.trim());
                        void checkUpdates(false);
                      }}
                    >
                      {t('saveSync')}
                    </button>
                  </div>
                </div>
              )}

              {settingsTab === 'storage' && (
                <div className="ac-settings-stack">
                  <label className="ac-settings-field">
                    <span>{locale === 'pt-BR' ? 'Pasta de cache de downloads' : 'Download cache folder'}</span>
                    <input
                      type="text"
                      className="ac-input"
                      placeholder={locale === 'pt-BR' ? 'Padrão do sistema (%TEMP%)' : 'System default'}
                      value={downloadDir}
                      onChange={(e) => {
                        setDownloadDir(e.target.value);
                        localStorage.setItem(DOWNLOAD_DIR_KEY, e.target.value);
                      }}
                    />
                  </label>
                  <div className="ac-settings-cache-box">
                    <div>
                      <strong>{locale === 'pt-BR' ? 'Cache de instaladores' : 'Installer cache'}</strong>
                      <div className="ac-donate-desc">
                        {cacheInfo
                          ? `${cacheInfo.file_count} arquivo(s) · ${formatMb(cacheInfo.total_bytes)} MB em ${cacheInfo.cache_dir}`
                          : '...'}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="ac-btn-dark"
                      onClick={async () => {
                        try {
                          const freed = await invoke<number>('clear_installer_cache', {
                            downloadDir: downloadDir.trim() || null,
                          });
                          await refreshCacheInfo();
                          setBannerText(
                            locale === 'pt-BR'
                              ? `Cache limpo (${formatMb(freed)} MB liberados).`
                              : `Cache cleared (${formatMb(freed)} MB freed).`
                          );
                        } catch (e) {
                          setBannerText(String(e));
                        }
                      }}
                    >
                      {locale === 'pt-BR' ? 'Limpar Cache' : 'Clear Cache'}
                    </button>
                  </div>
                </div>
              )}

              {settingsTab === 'about' && (
                <div className="ac-settings-stack">
                  <div className="ac-settings-cache-box">
                    <div>
                      <strong>FisMat Visual App Suite v{suiteVersion}</strong>
                      <div className="ac-donate-desc">
                        fismatvisual.com.br · {isLinux ? 'Linux' : 'Windows'} · GNU GPL v3.0
                      </div>
                    </div>
                    <button
                      type="button"
                      className="ac-btn-dark"
                      onClick={() => open(`${GITHUB_REPO_URL}/releases`)}
                    >
                      GitHub Releases
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Support Modal */}
      {donateOpen && (
        <div className="ac-modal-backdrop" onClick={() => setDonateOpen(false)}>
          <div className="ac-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ac-modal-head">
              <strong style={{ fontSize: 12, letterSpacing: '0.06em' }}>
                FISMAT VISUAL APP SUITE · {t('support')}
              </strong>
              <button type="button" className="ac-banner-close" onClick={() => setDonateOpen(false)}>
                <X size={14} />
              </button>
            </div>
            <div className="ac-modal-body ac-settings-stack">
              <div className="ac-settings-cache-box">
                <div>
                  <strong>GitHub Issues & Sugestões</strong>
                  <div className="ac-donate-desc">
                    {locale === 'pt-BR'
                      ? 'Sugira novas visualizações de Física e Matemática ou reporte bugs no repositório.'
                      : 'Suggest new Physics & Math visualizations or report bugs on GitHub.'}
                  </div>
                </div>
                <button
                  type="button"
                  className="ac-btn-dark"
                  onClick={() => open(`${GITHUB_REPO_URL}/issues/new`)}
                >
                  GITHUB
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
