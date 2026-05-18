import { useState, useEffect } from 'react';
import {
  View, Text, Switch, TextInput, TouchableOpacity,
  ScrollView, StyleSheet, Alert, Platform,
} from 'react-native';
import { supabase } from '../../lib/supabase';
import { useTheme } from '../../context/ThemeContext';
import { Theme } from '../../context/ThemeContext';
import {
  getNotifSettings, saveNotifSettings, requestPermissions,
  scheduleReminders, cancelAllReminders, NotifSettings, DEFAULT_NOTIF,
} from '../../lib/notifications';

const INTERVALS = [1, 2, 3, 4];
const HOUR_MIN = 6;
const HOUR_MAX = 22;

function fmtHour(h: number) {
  if (h === 0)  return '12 AM';
  if (h < 12)  return `${h} AM`;
  if (h === 12) return '12 PM';
  return `${h - 12} PM`;
}

export default function SettingsScreen() {
  const { theme, toggleTheme } = useTheme();
  const s = makeStyles(theme);

  const [email, setEmail]         = useState('');
  const [notif, setNotif]         = useState<NotifSettings>(DEFAULT_NOTIF);
  const [msgDraft, setMsgDraft]   = useState(DEFAULT_NOTIF.message);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user?.email) setEmail(user.email);
    });
    getNotifSettings().then(s => { setNotif(s); setMsgDraft(s.message); });
  }, []);

  async function applyNotif(next: NotifSettings) {
    setNotif(next);
    await saveNotifSettings(next);
    if (next.enabled) await scheduleReminders(next);
    else await cancelAllReminders();
  }

  async function handleToggleNotif(val: boolean) {
    if (val) {
      const granted = await requestPermissions();
      if (!granted) {
        Alert.alert('Permission denied', 'Enable notifications in your device settings to use reminders.');
        return;
      }
    }
    applyNotif({ ...notif, enabled: val });
  }

  function nudgeHour(field: 'startHour' | 'endHour', delta: number) {
    const cur = notif[field];
    const next = Math.min(Math.max(cur + delta, HOUR_MIN), HOUR_MAX);
    const updated = { ...notif, [field]: next };
    // keep start < end
    if (field === 'startHour' && next >= updated.endHour) updated.endHour = Math.min(next + 1, HOUR_MAX);
    if (field === 'endHour'   && next <= updated.startHour) updated.startHour = Math.max(next - 1, HOUR_MIN);
    applyNotif(updated);
  }

  function handleMsgBlur() {
    applyNotif({ ...notif, message: msgDraft.trim() || DEFAULT_NOTIF.message });
  }

  function handleSignOut() {
    Alert.alert('Sign out', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => supabase.auth.signOut() },
    ]);
  }

  return (
    <View style={s.root}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <Text style={s.heading}>⚙️ Settings</Text>

        {/* Notifications */}
        <Text style={s.sectionTitle}>NOTIFICATIONS</Text>
        <View style={s.card}>
          <Row label="Enable reminders" theme={theme}>
            <Switch
              value={notif.enabled}
              onValueChange={handleToggleNotif}
              trackColor={{ false: theme.border, true: theme.accent }}
              thumbColor="#fff"
            />
          </Row>

          {notif.enabled && (
            <>
              <Divider theme={theme} />
              <Row label="Start time" theme={theme}>
                <Stepper value={fmtHour(notif.startHour)} onDec={() => nudgeHour('startHour', -1)} onInc={() => nudgeHour('startHour', 1)} theme={theme} />
              </Row>
              <Divider theme={theme} />
              <Row label="End time" theme={theme}>
                <Stepper value={fmtHour(notif.endHour)} onDec={() => nudgeHour('endHour', -1)} onInc={() => nudgeHour('endHour', 1)} theme={theme} />
              </Row>
              <Divider theme={theme} />
              <View style={s.rowPad}>
                <Text style={s.rowLabel}>Remind every</Text>
                <View style={s.chips}>
                  {INTERVALS.map(n => (
                    <TouchableOpacity key={n} style={[s.chip, notif.intervalHours === n && s.chipOn]}
                      onPress={() => applyNotif({ ...notif, intervalHours: n })}>
                      <Text style={[s.chipText, notif.intervalHours === n && s.chipTextOn]}>{n}h</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              <Divider theme={theme} />
              <View style={s.rowPad}>
                <Text style={[s.rowLabel, { marginBottom: 8 }]}>Message</Text>
                <TextInput
                  style={s.msgInput}
                  value={msgDraft}
                  onChangeText={setMsgDraft}
                  onBlur={handleMsgBlur}
                  placeholder="Reminder message…"
                  placeholderTextColor={theme.textSub}
                  returnKeyType="done"
                />
              </View>
            </>
          )}
        </View>

        {/* Appearance */}
        <Text style={s.sectionTitle}>APPEARANCE</Text>
        <View style={s.card}>
          <Row label="Dark mode" theme={theme}>
            <Switch
              value={theme.isDark}
              onValueChange={toggleTheme}
              trackColor={{ false: theme.border, true: theme.accent }}
              thumbColor="#fff"
            />
          </Row>
        </View>

        {/* Account */}
        <Text style={s.sectionTitle}>ACCOUNT</Text>
        <View style={s.card}>
          <View style={s.rowPad}>
            <Text style={s.rowLabel}>Signed in as</Text>
            <Text style={s.emailText}>{email}</Text>
          </View>
          <Divider theme={theme} />
          <TouchableOpacity style={s.rowPad} onPress={handleSignOut}>
            <Text style={s.signOutText}>Sign out</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  );
}

function Row({ label, children, theme }: { label: string; children: React.ReactNode; theme: Theme }) {
  const s = makeStyles(theme);
  return (
    <View style={s.row}>
      <Text style={s.rowLabel}>{label}</Text>
      {children}
    </View>
  );
}

function Divider({ theme }: { theme: Theme }) {
  return <View style={{ height: 1, backgroundColor: theme.border, marginHorizontal: 16 }} />;
}

function Stepper({ value, onDec, onInc, theme }: { value: string; onDec: () => void; onInc: () => void; theme: Theme }) {
  const s = makeStyles(theme);
  return (
    <View style={s.stepper}>
      <TouchableOpacity style={s.stepBtn} onPress={onDec}><Text style={s.stepBtnText}>−</Text></TouchableOpacity>
      <Text style={s.stepVal}>{value}</Text>
      <TouchableOpacity style={s.stepBtn} onPress={onInc}><Text style={s.stepBtnText}>+</Text></TouchableOpacity>
    </View>
  );
}

function makeStyles(t: Theme) {
  return StyleSheet.create({
    root:    { flex: 1, backgroundColor: t.bg },
    scroll:  { paddingHorizontal: 20, paddingTop: 56 },
    heading: { fontSize: 26, fontWeight: '800', color: t.text, marginBottom: 24 },
    sectionTitle: { fontSize: 11, fontWeight: '700', color: t.textSub, letterSpacing: 1, marginBottom: 8, marginTop: 24, marginLeft: 4 },
    card:    { backgroundColor: t.card, borderRadius: 18, overflow: 'hidden' },
    rowPad:  { padding: 16 },
    row:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16 },
    rowLabel:  { fontSize: 15, color: t.text, fontWeight: '500', flex: 1 },
    emailText: { fontSize: 14, color: t.textSub, marginTop: 2 },
    signOutText: { fontSize: 15, color: '#FF5252', fontWeight: '600' },
    chips:    { flexDirection: 'row', gap: 8, marginTop: 8 },
    chip:     { paddingVertical: 6, paddingHorizontal: 14, borderRadius: 20, backgroundColor: t.cardAlt, borderWidth: 1.5, borderColor: 'transparent' },
    chipOn:   { borderColor: t.accent, backgroundColor: t.isDark ? '#1A3655' : '#DFF0FF' },
    chipText: { fontSize: 13, fontWeight: '700', color: t.textSub },
    chipTextOn: { color: t.accent },
    msgInput: {
      backgroundColor: t.cardAlt, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14,
      fontSize: 14, color: t.text, borderWidth: 1, borderColor: t.border,
    },
    stepper:     { flexDirection: 'row', alignItems: 'center', gap: 8 },
    stepBtn:     { width: 32, height: 32, borderRadius: 16, backgroundColor: t.cardAlt, alignItems: 'center', justifyContent: 'center' },
    stepBtnText: { fontSize: 18, color: t.text, fontWeight: '600', lineHeight: 22 },
    stepVal:     { fontSize: 14, color: t.text, fontWeight: '600', minWidth: 56, textAlign: 'center' },
    isDark: t.isDark,
  });
}
