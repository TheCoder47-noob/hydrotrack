import { useState, useEffect, useRef } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, StatusBar,
  ScrollView, Animated, Dimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';

const { width: SW, height: SH } = Dimensions.get('window');

const GOAL_ML = 2000;
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MAX_BAR_H = 90;

const DRINK_TYPES = [
  { key: 'water',  label: 'Water',  emoji: '💧', ratio: 1.00 },
  { key: 'tea',    label: 'Tea',    emoji: '🍵', ratio: 0.99 },
  { key: 'coffee', label: 'Coffee', emoji: '☕', ratio: 0.98 },
  { key: 'milk',   label: 'Milk',   emoji: '🥛', ratio: 0.87 },
  { key: 'soda',   label: 'Soda',   emoji: '🥤', ratio: 0.89 },
];

const DRINK_SIZES = [
  { key: 'small',  label: 'Small',   sub: '150ml', ml: 150  },
  { key: 'cup',    label: 'Cup',     sub: '250ml', ml: 250  },
  { key: 'big',    label: 'Big Cup', sub: '400ml', ml: 400  },
  { key: 'bottle', label: 'Bottle',  sub: '500ml', ml: 500  },
  { key: 'large',  label: 'Large',   sub: '750ml', ml: 750  },
];

const MESSAGES = [
  "See you again soon! 👋",
  "Keep going, you're crushing it! 💪",
  "Your body is loving this! ✨",
  "One step closer to your goal! 🎯",
  "That's the spirit! Keep flowing! 🌊",
  "Champion hydration right there! 🏆",
  "Your skin is glowing already! 💫",
  "Unstoppable! Come back for more! 🚀",
  "You're almost there, don't stop! 🔥",
  "Hydration hero in the making! 🦸",
];

const CONFETTI_COLORS = ['#FF6B6B','#4ECDC4','#45B7D1','#FFA07A','#FFD700','#FF69B4','#A8E6CF','#C3B1E1'];

function todayKey() {
  return new Date().toISOString().split('T')[0];
}

function last7Days() {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return {
      key: d.toISOString().split('T')[0],
      label: DAY_NAMES[d.getDay()],
      isToday: i === 6,
    };
  });
}

export default function HomeScreen() {
  const [totalMl, setTotalMl]       = useState(0);
  const [history, setHistory]       = useState<Record<string, number>>({});
  const [drinkType, setDrinkType]   = useState('water');
  const [drinkSize, setDrinkSize]   = useState('cup');
  const [message, setMessage]       = useState('');
  const [particles, setParticles]   = useState<Particle[]>([]);

  const msgOpacity   = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    AsyncStorage.getItem('wh').then(raw => {
      if (!raw) return;
      const hist: Record<string, number> = JSON.parse(raw);
      setHistory(hist);
      const ml = hist[todayKey()] ?? 0;
      setTotalMl(ml);
      progressAnim.setValue(ml / GOAL_ML);
    }).catch(() => {});
  }, []);

  async function persist(ml: number, hist: Record<string, number>) {
    setTotalMl(ml);
    setHistory(hist);
    try { await AsyncStorage.setItem('wh', JSON.stringify(hist)); } catch {}
  }

  function handleAdd() {
    const type = DRINK_TYPES.find(d => d.key === drinkType)!;
    const size = DRINK_SIZES.find(d => d.key === drinkSize)!;
    const add  = Math.round(size.ml * type.ratio);
    const next = Math.min(totalMl + add, GOAL_ML);
    const hist = { ...history, [todayKey()]: next };

    persist(next, hist);

    Animated.timing(progressAnim, {
      toValue: next / GOAL_ML,
      duration: 400,
      useNativeDriver: false,
    }).start();

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    launchConfetti();

    const msg = MESSAGES[Math.floor(Math.random() * MESSAGES.length)];
    setMessage(msg);
    msgOpacity.setValue(0);
    Animated.sequence([
      Animated.timing(msgOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.delay(2200),
      Animated.timing(msgOpacity, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]).start();
  }

  function handleReset() {
    const hist = { ...history, [todayKey()]: 0 };
    persist(0, hist);
    Animated.timing(progressAnim, { toValue: 0, duration: 300, useNativeDriver: false }).start();
  }

  function launchConfetti() {
    const ps: Particle[] = Array.from({ length: 40 }, (_, i) => {
      const tx = new Animated.Value(0);
      const ty = new Animated.Value(0);
      const op = new Animated.Value(1);
      const rot = new Animated.Value(0);

      const angle = (Math.random() * Math.PI) + Math.PI; // mostly upward spread
      const speed = 120 + Math.random() * 280;
      const finalX = Math.cos(angle) * speed;
      const finalY = -(Math.abs(Math.sin(angle)) * speed + 80);

      Animated.parallel([
        Animated.timing(tx,  { toValue: finalX,  duration: 900,  useNativeDriver: true }),
        Animated.timing(ty,  { toValue: finalY + 180, duration: 1100, useNativeDriver: true }),
        Animated.sequence([
          Animated.delay(350),
          Animated.timing(op, { toValue: 0, duration: 600, useNativeDriver: true }),
        ]),
        Animated.timing(rot, { toValue: 1, duration: 1000, useNativeDriver: true }),
      ]).start();

      return {
        id: i,
        tx, ty, op, rot,
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        size: 6 + Math.random() * 8,
        ox: (Math.random() - 0.5) * 120,
      };
    });

    setParticles(ps);
    setTimeout(() => setParticles([]), 1400);
  }

  const type = DRINK_TYPES.find(d => d.key === drinkType)!;
  const size = DRINK_SIZES.find(d => d.key === drinkSize)!;
  const addMl = Math.round(size.ml * type.ratio);
  const days  = last7Days();
  const maxH  = Math.max(...days.map(d => history[d.key] ?? 0), GOAL_ML);
  const progress = Math.min(totalMl / GOAL_ML, 1);

  const barColor = progressAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ['#45B7D1', '#1A73E8', '#00C853'],
  });

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" />

      {/* Confetti overlay */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {particles.map(p => (
          <Animated.View
            key={p.id}
            style={{
              position: 'absolute',
              left: SW / 2 + p.ox,
              top: SH * 0.62,
              width: p.size,
              height: p.size * 1.6,
              borderRadius: 2,
              backgroundColor: p.color,
              opacity: p.op,
              transform: [
                { translateX: p.tx },
                { translateY: p.ty },
                { rotate: p.rot.interpolate({ inputRange: [0,1], outputRange: ['0deg','720deg'] }) },
              ],
            }}
          />
        ))}
      </View>

      <ScrollView
        contentContainerStyle={s.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={s.header}>
          <Text style={s.title}>💧 HydroTrack</Text>
          <Text style={s.date}>{new Date().toDateString()}</Text>
        </View>

        {/* Counter */}
        <View style={s.counterBox}>
          <Text style={s.bigNum}>{totalMl}</Text>
          <Text style={s.unitLabel}>ml  ·  {Math.round(progress * 100)}%</Text>
          <Text style={s.goalLabel}>Goal: {GOAL_ML} ml</Text>
        </View>

        {/* Animated progress bar */}
        <View style={s.progressTrack}>
          <Animated.View
            style={[
              s.progressFill,
              {
                width: progressAnim.interpolate({ inputRange: [0,1], outputRange: ['0%','100%'] }),
                backgroundColor: barColor,
              },
            ]}
          />
        </View>
        <Text style={s.progressText}>
          {progress >= 1 ? '🎉 Daily goal smashed!' : `${GOAL_ML - totalMl} ml left`}
        </Text>

        {/* Motivational message */}
        <Animated.View style={[s.msgBox, { opacity: msgOpacity }]}>
          <Text style={s.msgText}>{message}</Text>
        </Animated.View>

        {/* Drink type */}
        <Text style={s.sectionTitle}>What are you drinking?</Text>
        <View style={s.typeRow}>
          {DRINK_TYPES.map(d => (
            <TouchableOpacity
              key={d.key}
              style={[s.typeBtn, drinkType === d.key && s.typeBtnOn]}
              onPress={() => setDrinkType(d.key)}
              activeOpacity={0.75}
            >
              <Text style={s.typeEmoji}>{d.emoji}</Text>
              <Text style={[s.typeText, drinkType === d.key && s.typeTextOn]}>{d.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Drink size */}
        <Text style={s.sectionTitle}>How much?</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.sizeScroll}>
          {DRINK_SIZES.map(sz => (
            <TouchableOpacity
              key={sz.key}
              style={[s.sizeBtn, drinkSize === sz.key && s.sizeBtnOn]}
              onPress={() => setDrinkSize(sz.key)}
              activeOpacity={0.75}
            >
              <Text style={[s.sizeName, drinkSize === sz.key && s.sizeNameOn]}>{sz.label}</Text>
              <Text style={[s.sizeSub,  drinkSize === sz.key && s.sizeSubOn]}>{sz.sub}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Add button */}
        <TouchableOpacity
          style={[s.addBtn, totalMl >= GOAL_ML && s.addBtnDone]}
          onPress={handleAdd}
          disabled={totalMl >= GOAL_ML}
          activeOpacity={0.85}
        >
          <Text style={s.addBtnText}>
            {totalMl >= GOAL_ML ? '🎉 Goal Reached!' : `+ Add ${addMl} ml  ${type.emoji}`}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={s.resetBtn} onPress={handleReset}>
          <Text style={s.resetText}>Reset today</Text>
        </TouchableOpacity>

        {/* 7-day chart */}
        <Text style={s.sectionTitle}>Last 7 Days</Text>
        <View style={s.chart}>
          {days.map(day => {
            const ml = history[day.key] ?? 0;
            const barH = maxH > 0 ? (ml / maxH) * MAX_BAR_H : 0;
            const met  = ml >= GOAL_ML;
            return (
              <View key={day.key} style={s.barCol}>
                <Text style={s.barVal}>{ml > 0 ? `${(ml/1000).toFixed(1)}L` : ''}</Text>
                <View style={s.barTrack}>
                  <View
                    style={[
                      s.barFill,
                      { height: barH },
                      met       && s.barFillMet,
                      day.isToday && s.barFillToday,
                    ]}
                  />
                </View>
                <Text style={[s.barDay, day.isToday && s.barDayToday]}>{day.label}</Text>
              </View>
            );
          })}
        </View>

        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  );
}

interface Particle {
  id: number;
  tx: Animated.Value;
  ty: Animated.Value;
  op: Animated.Value;
  rot: Animated.Value;
  color: string;
  size: number;
  ox: number;
}

const BLUE   = '#1A73E8';
const WHITE  = '#FFFFFF';
const GRAY   = '#90A4AE';
const DARK   = '#1A2340';

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: DARK,
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 56,
  },

  // Header
  header: { alignItems: 'center', marginBottom: 20 },
  title:  { fontSize: 26, fontWeight: '800', color: WHITE, letterSpacing: 0.5 },
  date:   { fontSize: 13, color: GRAY, marginTop: 4 },

  // Counter
  counterBox: { alignItems: 'center', marginBottom: 24 },
  bigNum:     { fontSize: 88, fontWeight: '900', color: WHITE, lineHeight: 96 },
  unitLabel:  { fontSize: 18, color: '#45B7D1', fontWeight: '600' },
  goalLabel:  { fontSize: 13, color: GRAY, marginTop: 2 },

  // Progress
  progressTrack: {
    width: '100%', height: 12,
    backgroundColor: '#263554',
    borderRadius: 6, overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: { height: '100%', borderRadius: 6 },
  progressText: { fontSize: 13, color: GRAY, marginBottom: 8, textAlign: 'center' },

  // Message
  msgBox: {
    backgroundColor: '#1E3A5F',
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 20,
    marginBottom: 8,
    alignSelf: 'center',
    minHeight: 40,
    justifyContent: 'center',
  },
  msgText: { color: '#45B7D1', fontSize: 14, fontWeight: '600', textAlign: 'center' },

  // Section
  sectionTitle: { color: WHITE, fontSize: 15, fontWeight: '700', marginTop: 20, marginBottom: 12 },

  // Drink type
  typeRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  typeBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    marginHorizontal: 3,
    borderRadius: 14,
    backgroundColor: '#1E2D47',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  typeBtnOn:  { borderColor: '#45B7D1', backgroundColor: '#1A3655' },
  typeEmoji:  { fontSize: 20 },
  typeText:   { fontSize: 10, color: GRAY, marginTop: 4, fontWeight: '600' },
  typeTextOn: { color: '#45B7D1' },

  // Drink size
  sizeScroll: { marginBottom: 4 },
  sizeBtn: {
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginRight: 10,
    borderRadius: 14,
    backgroundColor: '#1E2D47',
    borderWidth: 1.5,
    borderColor: 'transparent',
    minWidth: 78,
  },
  sizeBtnOn:   { borderColor: '#45B7D1', backgroundColor: '#1A3655' },
  sizeName:    { fontSize: 13, fontWeight: '700', color: WHITE },
  sizeNameOn:  { color: '#45B7D1' },
  sizeSub:     { fontSize: 11, color: GRAY, marginTop: 2 },
  sizeSubOn:   { color: '#45B7D1' },

  // Add button
  addBtn: {
    backgroundColor: BLUE,
    paddingVertical: 18,
    borderRadius: 32,
    alignItems: 'center',
    marginTop: 24,
    shadowColor: BLUE,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  addBtnDone: { backgroundColor: '#00C853', shadowColor: '#00C853' },
  addBtnText: { color: WHITE, fontSize: 17, fontWeight: '800', letterSpacing: 0.3 },

  // Reset
  resetBtn:  { alignItems: 'center', paddingVertical: 14 },
  resetText: { color: GRAY, fontSize: 14 },

  // Chart
  chart: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    backgroundColor: '#1E2D47',
    borderRadius: 20,
    padding: 16,
    paddingBottom: 12,
  },
  barCol:   { alignItems: 'center', flex: 1 },
  barVal:   { fontSize: 9, color: GRAY, marginBottom: 4, height: 12 },
  barTrack: {
    width: 22,
    height: MAX_BAR_H,
    backgroundColor: '#263554',
    borderRadius: 11,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill:       { width: '100%', backgroundColor: '#2E5F8A', borderRadius: 11 },
  barFillMet:    { backgroundColor: '#00C853' },
  barFillToday:  { backgroundColor: BLUE },
  barDay:        { fontSize: 11, color: GRAY, marginTop: 6, fontWeight: '600' },
  barDayToday:   { color: '#45B7D1' },
});
