/**
 * 실행 중 권한 요청: 위치(포그라운드) → 백그라운드 위치("항상 허용") → 알림 → 카메라·마이크.
 * 거절해도 앱은 그대로 동작한다 (지오펜스·알림만 빠짐).
 */
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { PermissionsAndroid, Platform } from 'react-native';
import { ensureNearbyChannel } from './geofence/notify';

export interface PermissionResult {
  foreground: boolean;
  background: boolean;
  notifications: boolean;
}

export async function requestAppPermissions(): Promise<PermissionResult> {
  const fg = await Location.requestForegroundPermissionsAsync().catch(() => null);
  const foreground = fg?.granted ?? false;

  // 안드로이드 11+는 설정 화면이 열리고, 거기서 "항상 허용"을 골라야 한다
  const bg = foreground ? await Location.requestBackgroundPermissionsAsync().catch(() => null) : null;
  const background = bg?.granted ?? false;

  // 안드로이드 13+: 채널이 있어야 알림 권한 창이 뜬다
  await ensureNearbyChannel().catch(() => undefined);
  const n = await Notifications.requestPermissionsAsync().catch(() => null);
  const notifications = n?.granted ?? false;

  // 웹뷰의 사진·동영상 찍기, 음성 녹음은 앱이 가진 권한만 쓸 수 있다 (docs/app-bridge.md)
  if (Platform.OS === 'android') {
    await PermissionsAndroid.requestMultiple([PermissionsAndroid.PERMISSIONS.CAMERA, PermissionsAndroid.PERMISSIONS.RECORD_AUDIO]).catch(() => undefined);
  }
  return { foreground, background, notifications };
}

export async function hasForegroundLocation(): Promise<boolean> {
  return (await Location.getForegroundPermissionsAsync().catch(() => null))?.granted ?? false;
}
