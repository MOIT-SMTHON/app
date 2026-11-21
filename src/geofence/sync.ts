/**
 * GET /capsules/watch → 지오펜스 다시 등록.
 * 좌표는 등록에만 쓰고 로그로 내보내지 않는다 (개수만).
 */
import * as Location from 'expo-location';
import { API_BASE } from '../config';
import { clearNotifyState, deleteToken, getToken } from '../storage';
import { CAPSULE_PREFIX, GEOFENCE_TASK, MAX_CAPSULE_FENCES, REFILL_ID, REFILL_RADIUS_M } from './constants';

interface WatchRegion {
  capsuleId: number;
  lat: number;
  lng: number;
  radius: number;
}

export type RefreshReason = 'auth' | 'web' | 'foreground' | 'refill-exit';

const log = (msg: string) => console.log(`[geofence] ${msg}`);

/** 겹쳐 불려도 하나씩 차례로 */
let queue: Promise<void> = Promise.resolve();
export function refreshGeofences(reason: RefreshReason): Promise<void> {
  queue = queue.then(() => doRefresh(reason)).catch((e) => log(`refresh failed (${reason}): ${e instanceof Error ? e.message : String(e)}`));
  return queue;
}

export async function stopGeofences(): Promise<void> {
  try {
    if (await Location.hasStartedGeofencingAsync(GEOFENCE_TASK)) {
      await Location.stopGeofencingAsync(GEOFENCE_TASK);
      log('stopped');
    }
  } catch (e) {
    log(`stop failed: ${e instanceof Error ? e.message : String(e)}`);
  }
}

/** 로그아웃·토큰 만료: 지오펜스 전부 해제 + 토큰·알림 기록 삭제 */
export async function clearAuth(): Promise<void> {
  await stopGeofences();
  await deleteToken();
  await clearNotifyState();
}

async function currentPosition(): Promise<{ lat: number; lng: number } | null> {
  try {
    const last = await Location.getLastKnownPositionAsync({ maxAge: 2 * 60e3, requiredAccuracy: 200 });
    const p = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced, mayShowUserSettingsDialog: false }));
    return { lat: p.coords.latitude, lng: p.coords.longitude };
  } catch {
    return null;
  }
}

async function doRefresh(reason: RefreshReason): Promise<void> {
  const token = await getToken();
  if (!token) {
    await stopGeofences();
    return;
  }
  // "항상 허용"이 없으면 지오펜스 없이 (앱은 그대로 동작)
  const bg = await Location.getBackgroundPermissionsAsync();
  if (bg.status !== Location.PermissionStatus.GRANTED) {
    await stopGeofences();
    log(`skip (${reason}): background location not granted`);
    return;
  }
  const at = await currentPosition();
  if (!at) {
    log(`skip (${reason}): no location`); // 지금 등록된 건 그대로 둔다
    return;
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/capsules/watch?lat=${at.lat}&lng=${at.lng}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: ctrl.signal,
    });
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 401) {
    log('token expired → cleared');
    await clearAuth();
    return;
  }
  if (!res.ok) {
    log(`watch failed: ${res.status}`);
    return;
  }
  const body = (await res.json()) as { regions?: WatchRegion[] };
  // 그 사이 로그아웃됐으면 등록하지 않는다
  if ((await getToken()) !== token) return;

  const regions: Location.LocationRegion[] = (body.regions ?? [])
    .filter((r) => Number.isFinite(r.capsuleId) && Number.isFinite(r.lat) && Number.isFinite(r.lng) && r.radius > 0)
    .slice(0, MAX_CAPSULE_FENCES)
    .map((r) => ({
      identifier: `${CAPSULE_PREFIX}${r.capsuleId}`,
      latitude: r.lat,
      longitude: r.lng,
      radius: r.radius,
      notifyOnEnter: true,
      notifyOnExit: false,
    }));
  regions.push({
    identifier: REFILL_ID,
    latitude: at.lat,
    longitude: at.lng,
    radius: REFILL_RADIUS_M,
    notifyOnEnter: false,
    notifyOnExit: true,
  });
  await Location.startGeofencingAsync(GEOFENCE_TASK, regions);
  log(`registered ${regions.length - 1} capsule fences + 1 refill (${reason})`);
}
