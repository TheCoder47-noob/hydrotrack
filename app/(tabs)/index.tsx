import { useState, useEffect, useRef } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, StatusBar,
  ScrollView, Animated, Dimensions,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { supabase } from '../../lib/supabase';
import { getCachedHistory, setCachedHistory, syncFromSupabase, syncToSupabase } from '../../lib/storage';
import { useTheme } from '../../context/ThemeContext';
import { Theme } from '../../context/ThemeContext';

const { width: SW, height: SH } = Dimensions.get('window');
const GOAL_ML = 2000;

const DRINK_TYPES = [
  { key: 'water',  label: 'Water',  emoji: '💧', ratio: 1.00 },
  { key: 'tea',    label: 'Tea',    emoji: '🍵', ratio: 0.99 },
  { key: 'coffee', label: 'Coffee', emoji: '☕', ratio: 0.98 },
  { key: 'milk',   label: 'Milk',   emoji: '🥛', ratio: 0.87 },
  { key: 'soda',   label: 'Soda',   emoji: '🥤', ratio: 0.89 },
];

const DRINK_SIZES = [
  { key: 'small',  label: 'Small',   sub: '150ml', ml: 150 },
  { key: 'cup',    label: 'Cup',     sub: '250ml', ml: 250 },
  { key: 'big',    label: 'Big Cup', sub: '400ml', ml: 400 },
  { key: 'bottle', label: 'Bottle',  sub: '500ml', ml: 500 },
  { key: 'large',  label: 'Large',   sub: '750ml', ml: 750 },
];

const MESSAGES = [
  "See you again soon! 👋", "Keep going, you're crushing it! 💪",
  "Your body is loving this! ✨", "One step closer to your goal! 🎯",
  "That's the spirit! Keep flowing! 🌊", "Champion hydration right there! 🏆",
  "Your skin is glowing already! 💫", "Unstoppable! Come back for more! 🚀",
  "You're almost there, don't stop! 🔥", "Hydration hero in the making! 🦸",
];

const CONFETTI_COLORS = ['#FF6B6B','#4ECDC4','#45B7D1','#FFA07A','#FFD700','#FF69B4','#A8E6CF','#C3B1E1'];

function todayKey() { return new Date().toISOString().split('T')[0]; }

interface Particle {
  id: number; tx: Animated.Value; ty: Animated.Value;
  op: Animated.Value; rot: Animated.Value;
  color: string; size: number; ox: number;
}

export default function TrackerScreen() {
  const { theme } = useTheme();
  const s = makeStyles(theme);

  const [totalMl, setTotalMl]     = useState(0);
  const [history, setHistory]     = useState<Record<string, number>>({});
  const [drinkType, setDrinkType] = useState('water');
  const [drinkSize, setDrinkSize] = useState('cup');
  const [message, setMessage]     = useState('');
  const [particles, setParticles] = useState<Particle[]>([]);

  const msgOpacity   = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // 1. Load from cache immediately
    getCachedHistory().then(hist => {
      setHistory(hist);
      const ml = hist[todayKey()] ?? 0;
      setTotalMl(ml);
      progressAnim.setValue(ml / GOAL_ML);
    });
    // 2. Sync from Supabase in background
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return;
      syncFromSupabase(user.id).then(fresh => {
        if (!fresh) return;
        setCachedHistory(fresh);
        setHistory(fresh);
        const ml = fresh[todayKey()] ?? 0;
        setTotalMl(ml);
        Animated.timing(progressAnim, { toValue: ml / GOAL_ML, duration: 400, useNativeDriver: false }).start();
      });
    });
  }, []);

  async function handleAdd() {
    const type = DRINK_TYPES.find(d => d.key === drinkType)!;
    const size = DRINK_SIZES.find(d => d.key === drinkSize)!;
    const add  = Math.round(size.ml * type.ratio);
    const next = Math.min(totalMl + add, GOAL_ML);
    const today = todayKey();
    const hist = { ...history, [today]: next };

    setTotalMl(next);
    setHistory(hist);
    setCachedHistory(hist);

    Animated.timing(progressAnim, { toValue: next / GOAL_ML, duration: 400, useNativeDriver: false }).start();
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

    // Background sync
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) syncToSupabase(user.id, today, next);
    });
  }

  function handleReset() {
    const today = todayKey();
    const hist = { ...history, [today]: 0 };
    setTotalMl(0);
    setHistory(hist);
    setCachedHistory(hist);
    Animated.timing(progressAnim, { toValue: 0, duration: 300, useNativeDriver: false }).start();
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) syncToSupabase(user.id, today, 0);
    });
  }

  function launchConfetti() {
    const ps: Particle[] = Array.from({ length: 40 }, (_, i) => {
      const tx = new Animated.Value(0), ty = new Animated.Value(0);
      const op = new Animated.Value(1), rot = new Animated.Value(0);
      const angle = Math.random() * Math.PI + Math.PI;
      const speed = 120 + Math.random() * 280;
      Animated.parallel([
        Animated.timing(tx,  { toValue: Math.cos(angle) * speed, duration: 900,  useNativeDriver: true }),
        Animated.timing(ty,  { toValue: -(Math.abs(Math.sin(angle)) * speed + 80) + 180, duration: 1100, useNativeDriver: true }),
        Animated.sequence([Animated.delay(350), Animated.timing(op, { toValue: 0, duration: 600, useNativeDriver: true })]),
        Animated.timing(rot, { toValue: 1, duration: 1000, useNativeDriver: true }),
      ]).start();
      return { id: i, tx, ty, op, rot, color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)], size: 6 + Math.random() * 8, ox: (Math.random() - 0.5) * 120 };
    });
    setParticles(ps);
    setTimeout(() => setParticles([]), 1400);
  }

  const type     = DRINK_TYPES.find(d => d.key === drinkType)!;
  const size     = DRINK_SIZES.find(d => d.key === drinkSize)!;
  const addMl    = Math.round(size.ml * type.ratio);
  const progress = Math.min(totalMl / GOAL_ML, 1);
  const barColor = progressAnim.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['#45B7D1', '#1A73E8', '#00C853'] });

  return (
    <View style={s.root}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />

      {/* Confetti */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {particles.map(p => (
          <Animated.View key={p.id} style={{
            position: 'absolute', left: SW / 2 + p.ox, top: SH * 0.6,
            width: p.size, height: p.size * 1.6, borderRadius: 2,
            backgroundColor: p.color, opacity: p.op,
            transform: [{ translateX: p.tx }, { translateY: p.ty },
              { rotate: p.rot.interpolate({ inputRange: [0,1], outputRange: ['0deg','720deg'] }) }],
          }} />
        ))}
      </View>

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <View style={s.header}>
          <Text style={s.title}>💧 HydroTrack</Text>
          <Text style={s.date}>{new Date().toDateString()}</Text>
        </View>

        <View style={s.counterBox}>
          <Text style={s.bigNum}>{totalMl}</Text>
          <Text style={s.unitLabel}>ml · {Math.round(progress * 100)}%</Text>
          <Text style={s.goalLabel}>Goal: {GOAL_ML} ml</Text>
        </View>

        <View style={s.progressTrack}>
          <Animated.View style={[s.progressFill, {
            width: progressAnim.interpolate({ inputRange: [0,1], outputRange: ['0%','100%'] }),
            backgroundColor: barColor,
          }]} />
        </View>
        <Text style={s.progressText}>
          {progress >= 1 ? '🎉 Daily goal smashed!' : `${GOAL_ML - totalMl} ml left`}
        </Text>

        <Animated.View style={[s.msgBox, { opacity: msgOpacity }]}>
          <Text style={s.msgText}>{message}</Text>
        </Animated.View>

        <Text style={s.sectionTitle}>What are you drinking?</Text>
        <View style={s.typeRow}>
          {DRINK_TYPES.map(d => (
            <TouchableOpacity key={d.key} style={[s.typeBtn, drinkType === d.key && s.typeBtnOn]}
              onPress={() => setDrinkType(d.key)} activeOpacity={0.75}>
              <Text style={s.typeEmoji}>{d.emoji}</Text>
              <Text style={[s.typeText, drinkType === d.key && s.typeTextOn]}>{d.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={s.sectionTitle}>How much?</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.sizeScroll}>
          {DRINK_SIZES.map(sz => (
            <TouchableOpacity key={sz.key} style={[s.sizeBtn, drinkSize === sz.key && s.sizeBtnOn]}
              onPress={() => setDrinkSize(sz.key)} activeOpacity={0.75}>
              <Text style={[s.sizeName, drinkSize === sz.key && s.sizeNameOn]}>{sz.label}</Text>
              <Text style={[s.sizeSub,  drinkSize === sz.key && s.sizeSubOn]}>{sz.sub}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <TouchableOpacity style={[s.addBtn, totalMl >= GOAL_ML && s.addBtnDone]}
          onPress={handleAdd} disabled={totalMl >= GOAL_ML} activeOpacity={0.85}>
          <Text style={s.addBtnText}>
            {totalMl >= GOAL_ML ? '🎉 Goal Reached!' : `+ Add ${addMl} ml  ${type.emoji}`}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={s.resetBtn} onPress={handleReset}>
          <Text style={s.resetText}>Reset today</Text>
        </TouchableOpacity>

        <View style={{ height: 16 }} />
      </ScrollView>
    </View>
  );
}

function makeStyles(t: Theme) {
  return StyleSheet.create({
    root:   { flex: 1, backgroundColor: t.bg },
    scroll: { paddingHorizontal: 20, paddingTop: 56 },
    header: { alignItems: 'center', marginBottom: 20 },
    title:  { fontSize: 26, fontWeight: '800', color: t.text, letterSpacing: 0.5 },
    date:   { fontSize: 13, color: t.textSub, marginTop: 4 },
    counterBox: { alignItems: 'center', marginBottom: 24 },
    bigNum:     { fontSize: 88, fontWeight: '900', color: t.text, lineHeight: 96 },
    unitLabel:  { fontSize: 18, color: t.accent, fontWeight: '600' },
    goalLabel:  { fontSize: 13, color: t.textSub, marginTop: 2 },
    progressTrack: { width: '100%', height: 12, backgroundColor: t.cardAlt, borderRadius: 6, overflow: 'hidden', marginBottom: 8 },
    progressFill:  { height: '100%', borderRadius: 6 },
    progressText:  { fontSize: 13, color: t.textSub, marginBottom: 8, textAlign: 'center' },
    msgBox: { backgroundColor: t.card, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 20, marginBottom: 8, alignSelf: 'center', minHeight: 40, justifyContent: 'center' },
    msgText: { color: t.accent, fontSize: 14, fontWeight: '600', textAlign: 'center' },
    sectionTitle: { color: t.text, fontSize: 15, fontWeight: '700', marginTop: 20, marginBottom: 12 },
    typeRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
    typeBtn: { flex: 1, alignItems: 'center', paddingVertical: 10, marginHorizontal: 3, borderRadius: 14, backgroundColor: t.card, borderWidth: 1.5, borderColor: 'transparent' },
    typeBtnOn:  { borderColor: t.accent, backgroundColor: t.cardAlt },
    typeEmoji:  { fontSize: 20 },
    typeText:   { fontSize: 10, color: t.textSub, marginTop: 4, fontWeight: '600' },
    typeTextOn: { color: t.accent },
    sizeScroll: { marginBottom: 4 },
    sizeBtn: { alignItems: 'center', paddingVertical: 12, paddingHorizontal: 16, marginRight: 10, borderRadius: 14, backgroundColor: t.card, borderWidth: 1.5, borderColor: 'transparent', minWidth: 78 },
    sizeBtnOn:  { borderColor: t.accent, backgroundColor: t.cardAlt },
    sizeName:   { fontSize: 13, fontWeight: '700', color: t.text },
    sizeNameOn: { color: t.accent },
    sizeSub:    { fontSize: 11, color: t.textSub, marginTop: 2 },
    sizeSubOn:  { color: t.accent },
    addBtn: { backgroundColor: t.blue, paddingVertical: 18, borderRadius: 32, alignItems: 'center', marginTop: 24, shadowColor: t.blue, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8 },
    addBtnDone: { backgroundColor: t.green, shadowColor: t.green },
    addBtnText: { color: '#fff', fontSize: 17, fontWeight: '800', letterSpacing: 0.3 },
    resetBtn:  { alignItems: 'center', paddingVertical: 14 },
    resetText: { color: t.textSub, fontSize: 14 },
  });
}
