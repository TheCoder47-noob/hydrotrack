import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface NotifSettings {
  enabled: boolean;
  startHour: number;
  endHour: number;
  intervalHours: number;
  message: string;
}

export const DEFAULT_NOTIF: NotifSettings = {
  enabled: false,
  startHour: 8,
  endHour: 20,
  intervalHours: 2,
  message: 'Time to drink some water! 💧',
};

const NOTIF_KEY = 'notif';

export async function getNotifSettings(): Promise<NotifSettings> {
  try {
    const raw = await AsyncStorage.getItem(NOTIF_KEY);
    return raw ? { ...DEFAULT_NOTIF, ...JSON.parse(raw) } : DEFAULT_NOTIF;
  } catch { return DEFAULT_NOTIF; }
}

export async function saveNotifSettings(s: NotifSettings): Promise<void> {
  try { await AsyncStorage.setItem(NOTIF_KEY, JSON.stringify(s)); } catch {}
}

export async function requestPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const { status } = await Notifications.getPermissionsAsync();
  if (status === 'granted') return true;
  const { status: asked } = await Notifications.requestPermissionsAsync();
  return asked === 'granted';
}

export async function scheduleReminders(settings: NotifSettings): Promise<void> {
  if (Platform.OS === 'web') return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!settings.enabled) return;

  const { startHour, endHour, intervalHours, message } = settings;
  for (let h = startHour; h <= endHour; h += intervalHours) {
    await Notifications.scheduleNotificationAsync({
      content: { title: '💧 HydroTrack', body: message, sound: true },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: h,
        minute: 0,
      },
    });
  }
}

export async function cancelAllReminders(): Promise<void> {
  if (Platform.OS === 'web') return;
  await Notifications.cancelAllScheduledNotificationsAsync();
}
