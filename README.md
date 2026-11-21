# MOIT 안드로이드 앱

웹(https://moit.smthon.workers.dev)을 웹뷰로 띄우는 Expo 앱 + **근처 발견 알림**(지오펜스).
웹 ↔ 앱 메시지 규약은 `web/docs/app-bridge.md`.

## 하는 일

| 기능 | 파일 |
|---|---|
| 웹뷰, 웹 메시지(`auth`·`refreshGeofences`·`ready`) 받기, 내 위치·방향을 웹에 보내기, 알림 누름 → `openCapsule` | `App.tsx` |
| 권한 안내 화면 (위치 → "항상 허용" → 알림 → 카메라·마이크), 삼성 배터리 안내 | `src/PermissionIntro.tsx`, `src/permissions.ts` |
| `GET /capsules/watch` → 지오펜스 등록 (추억 99 + 다시 받기 1), 401이면 전부 해제·토큰 삭제 | `src/geofence/sync.ts` |
| 백그라운드 작업 (최상위 `defineTask`, `index.ts`에서 가장 먼저 import) | `src/geofence/task.ts` |
| 로컬 알림: 같은 추억 6시간에 한 번, 1분 안 여러 개는 하나로, 이름·개수 없음 | `src/geofence/notify.ts` |

## 발견 비밀 원칙

- 알림 문구는 고정: 제목 `MOIT`, 본문 `근처에 추억이 있어요. 가까이 가 보세요 📍` (누가·몇 개 없음)
- 좌표는 지오펜스 등록에만 쓰고, 로그에는 개수만 남김
- 앱이 앞에 있을 때는 알리지 않음 (웹 지도가 이미 안개를 보여 줌)

## 명령

```bash
npm install
npm run typecheck
npm run lint
npm run test:geofence    # 지오펜스·알림 로직 (네이티브는 가짜)
npx eas-cli@latest build --profile development --platform android   # 실기기용 dev build (Expo Go에서는 백그라운드 위치 안 됨)
npx expo start --dev-client
```

## 실기기 확인

1. 로그인 → 로그에 `[geofence] registered N capsule fences + 1 refill (auth)`
2. 앱을 완전히 닫고 친구 추억 400m 밖에서 걸어 들어가기(또는 가짜 위치 앱) → 알림 (몇 분 늦을 수 있음)
3. 알림 누르기 → 앱이 열리고 그 추억 쪽으로 지도 이동
4. 그 추억을 열기 → 다시 들어가도 그 추억으로는 알림 없음
5. 로그아웃 → 로그에 `[geofence] stopped`

- 삼성: 설정 › 배터리 › 백그라운드 사용 제한에서 MOIT를 "절전 예외 앱"에
- 안드로이드는 앱을 **강제 종료**(설정 › 강제 중지)하면 지오펜스 이벤트로 다시 깨어나지 않음
- 휴대폰을 재부팅하면 앱을 한 번 열어야 지오펜스가 다시 등록될 수 있음 (확인 필요)
