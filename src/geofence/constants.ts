export const GEOFENCE_TASK = 'moit-geofence';
/** 추억 지오펜스 identifier 앞부분: "capsule-{capsuleId}" */
export const CAPSULE_PREFIX = 'capsule-';
/** "다시 받기" 지오펜스: 여기서 나가면 그 위치로 watch를 다시 부른다 */
export const REFILL_ID = 'refill';
export const REFILL_RADIUS_M = 5000;
/** 안드로이드 앱당 100개 → 추억 99 + 다시 받기 1 */
export const MAX_CAPSULE_FENCES = 99;

/** 같은 추억으로는 6시간에 한 번 */
export const SAME_CAPSULE_COOLDOWN_MS = 6 * 3600e3;
/** 1분 안에 여러 개 들어가면 알림 하나로 */
export const MERGE_WINDOW_MS = 60e3;

export const NEARBY_CHANNEL = 'nearby';
export const NEARBY_NOTIFICATION_ID = 'moit-nearby';
/** 이름·개수 없이 (발견 비밀 원칙) */
export const NEARBY_TITLE = 'MOIT';
export const NEARBY_BODY = '근처에 추억이 있어요. 가까이 가 보세요 📍';
