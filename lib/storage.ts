import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

const HISTORY_KEY = 'wh';

export async function getCachedHistory(): Promise<Record<string, number>> {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

export async function setCachedHistory(hist: Record<string, number>): Promise<void> {
  try { await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(hist)); } catch {}
}

// Fetches last 7 days from Supabase and merges into cache
export async function syncFromSupabase(userId: string): Promise<Record<string, number> | null> {
  try {
    const since = new Date();
    since.setDate(since.getDate() - 6);
    const { data } = await supabase
      .from('water_logs')
      .select('date, ml')
      .eq('user_id', userId)
      .gte('date', since.toISOString().split('T')[0]);
    if (!data) return null;
    const hist: Record<string, number> = {};
    data.forEach(row => { hist[row.date] = row.ml; });
    return hist;
  } catch { return null; }
}

// Fire-and-forget upsert — call after updating local cache
export function syncToSupabase(userId: string, date: string, ml: number): void {
  supabase
    .from('water_logs')
    .upsert({ date, ml, user_id: userId }, { onConflict: 'date,user_id' })
    .then(() => {})
    .catch(() => {});
}
