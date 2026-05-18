import { useState, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import { getCachedHistory, setCachedHistory, syncFromSupabase } from '../../lib/storage';
import { useTheme } from '../../context/ThemeContext';
import { Theme } from '../../context/ThemeContext';

const GOAL_ML   = 2000;
const MAX_BAR_H = 100;
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function last7Days() {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return { key: d.toISOString().split('T')[0], label: DAY_NAMES[d.getDay()], isToday: i === 6 };
  });
}

function calcStreak(history: Record<string, number>): number {
  let streak = 0;
  const d = new Date();
  for (let i = 0; i < 365; i++) {
    const key = d.toISOString().split('T')[0];
    if ((history[key] ?? 0) >= GOAL_ML) { streak++; d.setDate(d.getDate() - 1); }
    else break;
  }
  return streak;
}

export default function HistoryScreen() {
  const { theme } = useTheme();
  const s = makeStyles(theme);
  const [history, setHistory] = useState<Record<string, number>>({});

  const load = useCallback(() => {
    getCachedHistory().then(setHistory);
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return;
      syncFromSupabase(user.id).then(fresh => {
        if (!fresh) return;
        setCachedHistory(fresh);
        setHistory(fresh);
      });
    });
  }, []);

  useFocusEffect(load);

  const days    = last7Days();
  const maxH    = Math.max(...days.map(d => history[d.key] ?? 0), GOAL_ML);
  const weekAvg = Math.round(days.reduce((s, d) => s + (history[d.key] ?? 0), 0) / 7);
  const bestDay = days.reduce((best, d) => (history[d.key] ?? 0) > (history[best.key] ?? 0) ? d : best, days[0]);
  const streak  = calcStreak(history);
  const daysMetGoal = days.filter(d => (history[d.key] ?? 0) >= GOAL_ML).length;

  return (
    <View style={s.root}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <Text style={s.heading}>📊 History</Text>
        <Text style={s.sub}>Last 7 days</Text>

        {/* Bar chart */}
        <View style={s.chart}>
          {days.map(day => {
            const ml   = history[day.key] ?? 0;
            const barH = maxH > 0 ? (ml / maxH) * MAX_BAR_H : 0;
            const met  = ml >= GOAL_ML;
            return (
              <View key={day.key} style={s.barCol}>
                <Text style={s.barVal}>{ml > 0 ? `${(ml / 1000).toFixed(1)}L` : ''}</Text>
                <View style={s.barTrack}>
                  <View style={[s.barFill, { height: barH },
                    met && s.barFillMet, day.isToday && s.barFillToday]} />
                </View>
                <Text style={[s.barDay, day.isToday && s.barDayToday]}>{day.label}</Text>
              </View>
            );
          })}
        </View>

        {/* Stats grid */}
        <View style={s.statsGrid}>
          <View style={s.statCard}>
            <Text style={s.statVal}>{(weekAvg / 1000).toFixed(1)}L</Text>
            <Text style={s.statLabel}>Daily average</Text>
          </View>
          <View style={s.statCard}>
            <Text style={s.statVal}>{streak}</Text>
            <Text style={s.statLabel}>Day streak 🔥</Text>
          </View>
          <View style={s.statCard}>
            <Text style={s.statVal}>{daysMetGoal}/7</Text>
            <Text style={s.statLabel}>Goals met</Text>
          </View>
          <View style={s.statCard}>
            <Text style={s.statVal}>{history[bestDay.key] ? `${((history[bestDay.key]) / 1000).toFixed(1)}L` : '—'}</Text>
            <Text style={s.statLabel}>Best day</Text>
          </View>
        </View>

        {/* Legend */}
        <View style={s.legend}>
          <View style={s.legendRow}>
            <View style={[s.legendDot, { backgroundColor: theme.blue }]} />
            <Text style={s.legendText}>Today</Text>
          </View>
          <View style={s.legendRow}>
            <View style={[s.legendDot, { backgroundColor: theme.green }]} />
            <Text style={s.legendText}>Goal met</Text>
          </View>
          <View style={s.legendRow}>
            <View style={[s.legendDot, { backgroundColor: theme.cardAlt }]} />
            <Text style={s.legendText}>Below goal</Text>
          </View>
        </View>

        <View style={{ height: 16 }} />
      </ScrollView>
    </View>
  );
}

function makeStyles(t: Theme) {
  return StyleSheet.create({
    root:   { flex: 1, backgroundColor: t.bg },
    scroll: { paddingHorizontal: 20, paddingTop: 56 },
    heading: { fontSize: 26, fontWeight: '800', color: t.text, marginBottom: 4 },
    sub:     { fontSize: 13, color: t.textSub, marginBottom: 24 },
    chart: {
      flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end',
      backgroundColor: t.card, borderRadius: 20, padding: 16, paddingBottom: 12, marginBottom: 20,
    },
    barCol:       { alignItems: 'center', flex: 1 },
    barVal:       { fontSize: 9, color: t.textSub, marginBottom: 4, height: 13 },
    barTrack:     { width: 22, height: MAX_BAR_H, backgroundColor: t.cardAlt, borderRadius: 11, justifyContent: 'flex-end', overflow: 'hidden' },
    barFill:      { width: '100%', backgroundColor: t.border, borderRadius: 11 },
    barFillMet:   { backgroundColor: t.green },
    barFillToday: { backgroundColor: t.blue },
    barDay:       { fontSize: 11, color: t.textSub, marginTop: 6, fontWeight: '600' },
    barDayToday:  { color: t.accent },
    statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 20 },
    statCard:  { flex: 1, minWidth: '44%', backgroundColor: t.card, borderRadius: 16, padding: 16, alignItems: 'center' },
    statVal:   { fontSize: 28, fontWeight: '900', color: t.text, marginBottom: 4 },
    statLabel: { fontSize: 12, color: t.textSub, fontWeight: '600' },
    legend:    { flexDirection: 'row', gap: 16, justifyContent: 'center' },
    legendRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    legendDot: { width: 10, height: 10, borderRadius: 5 },
    legendText: { fontSize: 12, color: t.textSub },
  });
}
