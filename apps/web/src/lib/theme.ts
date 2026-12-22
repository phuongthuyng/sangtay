import { useCallback, useEffect, useState } from 'react';

const KEY = 'sangtay.theme';
type Theme = 'light' | 'dark';

const initial = (): Theme =>
  (localStorage.getItem(KEY) as Theme | null) ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

/** Light/Dark mode — tương ứng 2 mode của collection "Color" trong Figma */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(initial);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem(KEY, theme);
  }, [theme]);
  const toggle = useCallback(() => setTheme((t) => (t === 'dark' ? 'light' : 'dark')), []);
  return { theme, toggle };
}

document.documentElement.classList.toggle('dark', initial() === 'dark');
