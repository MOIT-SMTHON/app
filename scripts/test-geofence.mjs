// 근처 발견 지오펜스 로직 테스트 (네이티브 모듈은 가짜). 실행: npm run test:geofence
// 실제 지오펜스 진입·백그라운드 동작은 실기기(development build)에서 확인해야 한다.
import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const MOCKS = join(HERE, 'geofence-mocks.mjs');
const NATIVE = ['expo-location', 'expo-task-manager', 'expo-notifications', 'expo-secure-store', '@react-native-async-storage/async-storage', 'react-native'];

const dir = mkdtempSync(join(tmpdir(), 'moit-geofence-'));
const out = join(dir, 'bundle.mjs');
await build({
  stdin: {
    contents: `import './src/geofence/task';
      export * from './src/geofence/sync';
      export * from './src/geofence/constants';
      export { setToken, getToken } from './src/storage';
      export { world } from ${JSON.stringify(MOCKS)};`,
    resolveDir: join(HERE, '..'),
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: out,
  logLevel: 'error',
  plugins: [{
    name: 'native-mocks',
    setup(b) {
      b.onResolve({ filter: new RegExp(`^(${NATIVE.map((n) => n.replace(/[/.]/g, '\\$&')).join('|')})$`) }, () => ({ path: MOCKS }));
    },
  }],
});
const m = await import(pathToFileURL(out).href);
rmSync(dir, { recursive: true, force: true });
const { world } = m;

let fails = 0;
const check = (c, label, extra = '') => { console.log(`${c ? '  ✓' : '  ✗'} ${label}${c ? '' : ` ${extra}`}`); if (!c) fails++; };

// 시간·fetch·로그 가로채기
let now = Date.UTC(2026, 10, 21, 3, 0, 0);
Date.now = () => now;
const logs = [];
const origLog = console.log;
console.log = (...a) => { const s = a.join(' '); if (s.startsWith('[geofence]')) logs.push(s); else origLog(...a); };
const calls = [];
let watchStatus = 200;
let watchRegions = [];
globalThis.fetch = async (url, opts) => {
  calls.push({ url: String(url), auth: opts?.headers?.Authorization });
  return { status: watchStatus, ok: watchStatus >= 200 && watchStatus < 300, json: async () => ({ regions: watchRegions }) };
};
const task = world.tasks[m.GEOFENCE_TASK];
const enter = (id) => task({ data: { eventType: 1, region: { identifier: `capsule-${id}` } }, error: null });
const exitRefill = () => task({ data: { eventType: 2, region: { identifier: m.REFILL_ID } }, error: null });
const region = (i) => ({ capsuleId: 1000 + i, lat: 37.5 + i * 0.0001, lng: 127.0 + i * 0.0001, radius: 400 });

console.log('[1] 로그인 → watch → 지오펜스 등록 (99 + 다시 받기 1)');
check(typeof task === 'function', '백그라운드 작업이 최상위에서 정의됨');
watchRegions = Array.from({ length: 120 }, (_, i) => region(i));
await m.setToken('tok-A');
await m.refreshGeofences('auth');
const g = world.geofence ?? [];
const caps = g.filter((r) => r.identifier.startsWith('capsule-'));
const refill = g.find((r) => r.identifier === 'refill');
check(caps.length === 99 && g.length === 100, '추억 99개 + 다시 받기 1개 = 100개', `${caps.length}/${g.length}`);
check(caps.every((r) => r.notifyOnEnter === true && r.notifyOnExit === false && r.radius === 400), '추억 지오펜스: 들어갈 때만, 400m');
check(caps[0].identifier === 'capsule-1000', 'identifier = capsule-{capsuleId}');
check(refill && refill.radius === 5000 && refill.notifyOnExit && !refill.notifyOnEnter && refill.latitude === world.position.latitude, '다시 받기: 부른 위치 중심 5km, 나갈 때만');
check(calls.at(-1).url.includes('/capsules/watch?lat=') && calls.at(-1).auth === 'Bearer tok-A', 'watch를 토큰과 현재 위치로 부름');
check(logs.some((l) => l.includes('registered 99 capsule fences + 1 refill')), '로그: 등록 개수');
check(!logs.some((l) => /\d+\.\d{3,}/.test(l)), '로그에 좌표 없음', JSON.stringify(logs));

console.log('[2] 앱이 꺼져 있을 때 들어감 → 알림 1개 (이름·개수 없음)');
world.appState = 'background';
await enter(1000);
check(world.scheduled.length === 1, '알림 1개');
const n = world.scheduled[0];
check(n?.content.title === 'MOIT' && n.content.body === '근처에 추억이 있어요. 가까이 가 보세요 📍', '문구: 제목 MOIT, 본문 고정', JSON.stringify(n?.content));
check(n && !/\d/.test(n.content.title + n.content.body), '문구에 숫자 없음');
check(n?.content.data?.capsuleId === 1000, 'data에 capsuleId');
check(n?.trigger?.channelId === 'nearby', '안드로이드 채널 nearby로 바로');

console.log('[3] 1분 안에 여러 개 → 하나로 / 같은 추억은 6시간에 한 번');
now += 20e3;
await Promise.all([enter(1001), enter(1002), enter(1003)]);
check(world.scheduled.length === 1, '1분 안 3개 더 들어가도 새 알림 없음');
now += 2 * 60e3;
await enter(1000);
check(world.scheduled.length === 1, '같은 추억 2분 뒤 다시 → 알림 없음');
await enter(1001);
check(world.scheduled.length === 1, '묶였던 추억도 6시간 안엔 다시 안 알림');
await enter(1004);
check(world.scheduled.length === 2, '1분 지나 새 추억 → 새 알림');
now += 6 * 3600e3 + 1;
await enter(1000);
check(world.scheduled.length === 3, '6시간 지나면 같은 추억도 다시 알림');

console.log('[4] 앱이 앞에 있으면 알리지 않음 (기록도 안 남김)');
world.appState = 'active';
now += 2 * 60e3; // 직전 알림과 1분 넘게 떨어뜨림
await enter(1010);
check(world.scheduled.length === 3, '앞에 있을 때 알림 없음');
world.appState = 'background';
await enter(1010);
check(world.scheduled.length === 4, '뒤로 간 뒤 다시 들어가면 알림');

console.log('[5] 알림을 꺼 뒀으면 띄우지 않음');
world.notifGranted = false;
now += 2 * 60e3;
await enter(1011);
check(world.scheduled.length === 4, '알림 권한 없음 → 안 띄움');
world.notifGranted = true;

console.log('[6] 다시 받기 원에서 나감 → 그 위치로 다시 등록');
world.position = { latitude: 37.6, longitude: 127.1 };
watchRegions = [region(1)];
const before = calls.length;
await exitRefill();
check(calls.length === before + 1 && calls.at(-1).url.includes('lat=37.6'), '새 위치로 watch 다시 부름');
check(world.geofence?.length === 2 && world.geofence.find((r) => r.identifier === 'refill').latitude === 37.6, '새 목록 + 새 다시 받기 원');
await task({ data: { eventType: 1, region: { identifier: m.REFILL_ID } }, error: null });
check(calls.length === before + 1, '다시 받기 원에 들어가는 건 무시');

console.log('[7] 연 추억은 다음 등록에서 빠짐 (refreshGeofences)');
watchRegions = [];
await m.refreshGeofences('web');
check(world.geofence?.length === 1 && world.geofence[0].identifier === 'refill', '서버가 뺀 추억은 지오펜스에서도 빠짐');

console.log('[8] 백그라운드 위치를 거절했으면 지오펜스 없음');
world.bgGranted = false;
await m.refreshGeofences('foreground');
check(world.geofence === null, '"항상 허용" 없음 → 해제, 앱은 그대로');
world.bgGranted = true;

console.log('[9] 401 → 전부 해제 + 토큰 삭제');
watchRegions = [region(2)];
await m.refreshGeofences('foreground');
check(world.geofence?.length === 2, '(준비) 다시 등록됨');
watchStatus = 401;
await m.refreshGeofences('foreground');
check(world.geofence === null && (await m.getToken()) === null, '401: 지오펜스 해제, 토큰 삭제');
watchStatus = 200;

console.log('[10] 로그아웃 (auth: null) → 전부 해제');
await m.setToken('tok-B');
await m.refreshGeofences('auth');
check(world.geofence?.length === 2, '(준비) 다시 로그인 → 등록');
await m.clearAuth();
check(world.geofence === null && (await m.getToken()) === null, '로그아웃: 지오펜스 해제, 토큰 삭제');
const n2 = calls.length;
await m.refreshGeofences('foreground');
check(calls.length === n2 && world.geofence === null, '토큰 없으면 watch를 부르지 않음');

console.log('[11] 서버 오류면 지금 등록된 걸 그대로 둠');
await m.setToken('tok-C');
await m.refreshGeofences('auth');
watchStatus = 500;
await m.refreshGeofences('foreground');
check(world.geofence?.length === 2, '500: 기존 지오펜스 유지');
watchStatus = 200;

check(!logs.some((l) => /\d+\.\d{3,}/.test(l)), '전체 로그에 좌표 없음');
console.log = origLog;
console.log(fails ? `\n실패 ${fails}개` : '\n모두 통과');
process.exit(fails ? 1 : 0);
