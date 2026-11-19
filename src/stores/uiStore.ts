import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemePreference = 'system' | 'light' | 'dark';

interface UiState {
  sidebarCollapsed: boolean;
  theme: ThemePreference;
  /** Title of the current page, used for document.title when the timer is idle. */
  pageTitle: string;
}

interface UiActions {
  toggleSidebar: () => void;
  setTheme: (theme: ThemePreference) => void;
  setPageTitle: (title: string) => void;
}

export const THEME_STORAGE_KEY = 'clockwise-ui';

export const useUiStore = create<UiState & UiActions>()(
  persist(
    (set) => ({
      // Below 1280px (e.g. an iPad Pro in portrait) the full sidebar leaves the page
      // narrower than a smaller tablet's, so it starts collapsed there.
      sidebarCollapsed: typeof window !== 'undefined' && window.innerWidth < 1280,
      theme: 'system',
      pageTitle: '',

      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setTheme: (theme) => set({ theme }),
      setPageTitle: (pageTitle) => set({ pageTitle }),
    }),
    {
      name: THEME_STORAGE_KEY,
      version: 1,
      // v0 always stored 'light' as the default; let those users follow the system.
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<UiState>;
        if (version === 0 && state.theme === 'light') state.theme = 'system';
        return state as UiState & UiActions;
      },
      partialize: (state) => ({ sidebarCollapsed: state.sidebarCollapsed, theme: state.theme }),
    }
  )
);

const systemDark = () => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;

export function resolveTheme(pref: ThemePreference): 'light' | 'dark' {
  // Anything else (e.g. a hand-edited localStorage value) is treated as 'system'.
  if (pref === 'light' || pref === 'dark') return pref;
  return systemDark() ? 'dark' : 'light';
}

/** Apply the theme to <html> and keep the browser chrome colour in sync. */
export function applyTheme(pref: ThemePreference): void {
  const theme = resolveTheme(pref);
  document.documentElement.setAttribute('data-theme', theme);
  document.documentElement.style.colorScheme = theme;
  const bg = theme === 'dark' ? '#0a0a0a' : '#ffffff';
  document
    .querySelectorAll('meta[name="theme-color"]')
    .forEach((m) => m.setAttribute('content', bg));
  // Mirrors public/theme-init.js. iOS reads this when the app launches.
  document
    .querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')
    ?.setAttribute('content', theme === 'dark' ? 'black' : 'default');
}
