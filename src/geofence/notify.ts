/**
 * 근처 발견 로컬 알림 (서버 푸시 아님).
 * 누가 묻었는지·몇 개인지는 절대 넣지 않는다.
 */
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { loadNotifyState, saveNotifyState } from '../storage';
import {
  MERGE_WINDOW_MS,
  NEARBY_BODY,
  NEARBY_CHANNEL,
  NEARBY_NOTIFICATION_ID,
  NEARBY_TITLE,
  SAME_CAPSULE_COOLDOWN_MS,
} from './constants';

export async function ensureNearbyChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(NEARBY_CHANNEL, {
    name: '근처 추억',
    description: '친구 추억 근처에 가면 알려 드려요',
    importance: AndroidImportance.HIGH,
  });
}

/** 동시에 여러 진입 이벤트가 와도 기록이 꼬이지 않게 차례로 */
let queue: Promise<void> = Promise.resolve();
export function notifyNearby(capsuleId: number): Promise<void> {
  queue = queue.then(() => doNotify(capsuleId)).catch((e) => console.log(`[geofence] notify failed: ${e instanceof Error ? e.message : String(e)}`));
  return queue;
}

async function doNotify(capsuleId: number): Promise<void> {
  const now = Date.now();
  const state = await loadNotifyState();
  for (const [id, t] of Object.entries(state.sent)) if (now - t >= SAME_CAPSULE_COOLDOWN_MS) delete state.sent[id];

  const key = String(capsuleId);
  if (state.sent[key]) return; // 같은 추억은 6시간에 한 번

  // 1분 안에 이미 띄웠으면 새로 띄우지 않고 그 알림에 묶는다 (숫자 없음)
  const merge = now - state.lastShownAt < MERGE_WINDOW_MS;
  if (!merge) {
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return; // 알림을 꺼 뒀으면 기록도 남기지 않음 (켜면 다음 진입 때 알림)
    await ensureNearbyChannel();
    await Notifications.scheduleNotificationAsync({
      identifier: NEARBY_NOTIFICATION_ID,
      content: { title: NEARBY_TITLE, body: NEARBY_BODY, data: { capsuleId } },
      trigger: Platform.OS === 'android' ? { channelId: NEARBY_CHANNEL } : null,
    });
    state.lastShownAt = now;
  }
  state.sent[key] = now;
  await saveNotifyState(state);
  console.log(merge ? '[geofence] nearby merged into recent notification' : '[geofence] nearby notification shown');
}
