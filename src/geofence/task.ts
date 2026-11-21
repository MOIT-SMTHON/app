/**
 * 지오펜스 백그라운드 작업. index.ts에서 가장 먼저 import (최상위에서 defineTask).
 */
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { AppState } from 'react-native';
import { CAPSULE_PREFIX, GEOFENCE_TASK, REFILL_ID } from './constants';
import { notifyNearby } from './notify';
import { refreshGeofences } from './sync';

interface GeofenceEvent {
  eventType: Location.GeofencingEventType;
  region: Location.LocationRegion;
}

TaskManager.defineTask<GeofenceEvent>(GEOFENCE_TASK, async ({ data, error }) => {
  if (error) {
    console.log(`[geofence] task error: ${error.message}`);
    return;
  }
  if (!data?.region) return;
  const id = data.region.identifier ?? '';

  // 다시 받기 원에서 나감 → 지금 위치로 목록을 다시 받아 전부 다시 등록
  if (id === REFILL_ID) {
    if (data.eventType === Location.GeofencingEventType.Exit) await refreshGeofences('refill-exit');
    return;
  }

  if (data.eventType !== Location.GeofencingEventType.Enter || !id.startsWith(CAPSULE_PREFIX)) return;
  const capsuleId = Number(id.slice(CAPSULE_PREFIX.length));
  if (!Number.isFinite(capsuleId)) return;

  // 앱이 앞에 있으면 웹 지도가 이미 안개를 보여 주므로 알리지 않는다 (기록도 남기지 않음)
  if (AppState.currentState === 'active') return;
  await notifyNearby(capsuleId);
});
