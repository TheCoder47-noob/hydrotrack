import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface Theme {
  bg: string;
  card: string;
  cardAlt: string;
  border: string;
  text: string;
  textSub: string;
  accent: string;
  blue: string;
  green: string;
  isDark: boolean;
}

export const dark: Theme = {
  bg:       '#1A2340',
  card:     '#1E2D47',
  cardAlt:  '#263554',
  border:   '#2E4166',
  text:     '#FFFFFF',
  textSub:  '#90A4AE',
  accent:   '#45B7D1',
  blue:     '#1A73E8',
  green:    '#00C853',
  isDark:   true,
};

export const light: Theme = {
  bg:       '#F0F6FF',
  card:     '#FFFFFF',
  cardAlt:  '#E8EFF8',
  border:   '#C8D8EC',
  text:     '#0F1D38',
  textSub:  '#607D8B',
  accent:   '#1A73E8',
  blue:     '#1A73E8',
  green:    '#00A846',
  isDark:   false,
};

interface ThemeCtx { theme: Theme; toggleTheme: () => void; }

const ThemeContext = createContext<ThemeCtx>({ theme: dark, toggleTheme: () => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem('theme').then(v => {
      if (v === 'light') setIsDark(false);
    }).catch(() => {});
  }, []);

  function toggleTheme() {
    const next = !isDark;
    setIsDark(next);
    AsyncStorage.setItem('theme', next ? 'dark' : 'light').catch(() => {});
  }

  return (
    <ThemeContext.Provider value={{ theme: isDark ? dark : light, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() { return useContext(ThemeContext); }
