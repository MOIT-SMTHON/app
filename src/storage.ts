/**
 * 백그라운드 작업에서도 읽는 값.
 * - 토큰: expo-secure-store (Keystore로 암호화)
 * - 알림 기록·안내 화면 완료 여부: AsyncStorage (토큰이 아니고, 캡슐 수만큼 커질 수 있어서)
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'moit.accessToken';
const NOTIFY_KEY = 'moit.nearby.notifyState';
const INTRO_KEY = 'moit.permissionIntroDone';

export const getToken = () => SecureStore.getItemAsync(TOKEN_KEY);
export const setToken = (t: string) => SecureStore.setItemAsync(TOKEN_KEY, t);
export const deleteToken = () => SecureStore.deleteItemAsync(TOKEN_KEY);

export interface NotifyState {
  /** capsuleId → 마지막으로 알린(또는 묶어서 알린) 시각 ms */
  sent: Record<string, number>;
  /** 마지막으로 실제 알림을 띄운 시각 ms */
  lastShownAt: number;
}

export async function loadNotifyState(): Promise<NotifyState> {
  try {
    const raw = await AsyncStorage.getItem(NOTIFY_KEY);
    const s = raw ? (JSON.parse(raw) as Partial<NotifyState>) : {};
    return { sent: s.sent ?? {}, lastShownAt: s.lastShownAt ?? 0 };
  } catch {
    return { sent: {}, lastShownAt: 0 };
  }
}
export const saveNotifyState = (s: NotifyState) => AsyncStorage.setItem(NOTIFY_KEY, JSON.stringify(s));
export const clearNotifyState = () => AsyncStorage.removeItem(NOTIFY_KEY);

export const isIntroDone = async () => (await AsyncStorage.getItem(INTRO_KEY)) === '1';
export const markIntroDone = () => AsyncStorage.setItem(INTRO_KEY, '1');
