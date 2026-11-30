# MOIT · App

> **MOIT — MEMORY를 잇다**
> 장소에 추억을 묻어 두면, 친구가 그곳에 가까워질수록 추억이 단계적으로 드러나는 **위치 기반 타임캡슐** 서비스의 안드로이드 앱입니다.

> [!NOTE]
> 2026년 11월 SMTHON 해커톤 결과물입니다. 해커톤이 끝나 배포 환경은 모두 내렸고, [로컬에서 실행](#실행)할 수 있습니다. 서비스 소개와 화면은 [MOIT-SMTHON](https://github.com/MOIT-SMTHON)에 있습니다.

| 저장소 | 역할 | 스택 |
|---|---|---|
| [server](https://github.com/MOIT-SMTHON/server) | Spring Boot API, 거리 단계 판정, 잠금, 미디어 서명 URL | Java 21 · Spring Boot 4.2 · PostgreSQL 17 |
| [web](https://github.com/MOIT-SMTHON/web) | PWA, 카카오맵 지도 화면 (iPhone·Android 공용 화면) | React 19 · Vite 8 · TypeScript |
| **app** (여기) | 안드로이드 앱 (웹뷰 + 백그라운드 지오펜스 알림) | React Native · Expo |

## 하는 일

화면은 웹을 **웹뷰로 그대로 띄우고**, 웹이 할 수 없는 일만 네이티브로 처리합니다. 화면을 한 번 만들어 웹과 앱에서 함께 쓰기 위한 구조입니다.

| 기능 | 파일 |
|---|---|
| 웹뷰, 웹 메시지(`auth`·`refreshGeofences`·`ready`) 받기, 고정밀 위치·나침반 방향을 웹에 전달, 알림을 누르면 해당 추억으로 이동 | `App.tsx` |
| 권한 안내 화면 (위치 → "항상 허용" → 알림 → 카메라·마이크), 삼성 배터리 최적화 안내 | `src/PermissionIntro.tsx`, `src/permissions.ts` |
| 지오펜스 등록·갱신, 토큰 만료 시 전부 해제 | `src/geofence/sync.ts` |
| 백그라운드 작업 (앱이 꺼져 있어도 실행) | `src/geofence/task.ts` |
| 근처 발견 로컬 알림 | `src/geofence/notify.ts` |

웹과 주고받는 메시지 규약은 [web/docs/app-bridge.md](https://github.com/MOIT-SMTHON/web/blob/main/docs/app-bridge.md)에 있습니다.

## 기술적으로 고민한 부분

### 앱이 꺼져 있어도 오는 알림: 지오펜스

```
1. 서버에서 주변 10km 안 "아직 안 연 친구 추억" 목록을 받음 (GET /capsules/watch)
2. 각 추억 위치에 반지름 400m 원을 OS에 등록
3. 앱이 꺼져도 OS가 원을 감시
4. 원에 들어가면 OS가 앱을 깨움 → 로컬 알림
```

- **추억 99개 + "다시 받기" 원 1개:** 안드로이드는 앱당 지오펜스를 100개까지만 등록할 수 있습니다. 그래서 현재 위치를 중심으로 5km 원을 하나 더 등록하고, 이 원을 벗어나면 새 위치 기준으로 목록을 다시 받아 전부 새로 등록합니다.
- **배터리:** 앱이 GPS를 계속 켜 두지 않고 OS 지오펜싱에 맡깁니다. 지도를 보는 동안에만 고정밀 위치를 쓰고, 앱이 뒤로 가면 바로 끕니다.
- **개인정보:** 서버 푸시가 아니라 단말의 로컬 알림이라 서버가 사용자의 실시간 위치를 받지 않습니다. 좌표는 지오펜스 등록에만 쓰고 로그에는 개수만 남깁니다.

### 알림 규칙 (발견 비밀 원칙)

| 규칙 | 이유 |
|---|---|
| 문구 고정: "근처에 추억이 있어요. 가까이 가 보세요 📍". 누가, 몇 개인지는 넣지 않음 | 직접 찾아가는 재미를 지키기 위해 |
| 같은 추억은 6시간에 한 번 | 근처를 오갈 때 알림이 반복되지 않게 |
| 1분 안에 여러 개 들어가면 알림 하나로 묶음 | 알림 폭탄과 개수 노출 방지 |
| 앱이 화면에 떠 있으면 알리지 않음 | 지도에 이미 안개가 보이므로 |

## 기술 스택

| 영역 | 사용 |
|---|---|
| 언어·프레임워크 | TypeScript, React Native, Expo |
| 화면 | react-native-webview ([web](https://github.com/MOIT-SMTHON/web)을 그대로 띄움) |
| 위치·백그라운드 | expo-location (지오펜싱), expo-task-manager |
| 알림·저장 | expo-notifications (로컬 알림), expo-secure-store (토큰) |
| 빌드 | EAS Build |

## 폴더 구조

```
App.tsx                 웹뷰, 웹 ↔ 앱 메시지, 위치·나침반 전달, 알림 → 추억 이동
src/
├─ config.ts            웹·서버 주소
├─ PermissionIntro.tsx  권한 안내 화면
├─ permissions.ts       권한 요청 순서, 배터리 최적화 안내
├─ storage.ts           토큰·알림 기록 저장
└─ geofence/
   ├─ sync.ts           지오펜스 등록·갱신·해제
   ├─ task.ts           백그라운드 작업 (앱이 꺼져 있어도 실행)
   ├─ notify.ts         근처 발견 로컬 알림 (묶기·6시간 제한)
   └─ constants.ts      반경·개수 상수
scripts/                지오펜스·알림 로직 테스트, 아이콘 생성
```

## 실행

```bash
npm install
npm run typecheck
npm run lint
npm run test:geofence    # 지오펜스·알림 로직 테스트 (네이티브는 가짜로 대체)
npx eas-cli@latest build --profile development --platform android   # 실기기용 dev build
npx expo start --dev-client
```

Expo Go에서는 백그라운드 위치가 동작하지 않아 dev build가 필요합니다. `src/config.ts`의 웹·서버 주소를 로컬 환경에 맞게 바꿔야 합니다.

<details>
<summary><b>실기기 확인 순서</b></summary>

1. 로그인 → 로그에 `[geofence] registered N capsule fences + 1 refill (auth)`
2. 앱을 완전히 닫고 친구 추억 400m 밖에서 걸어 들어가기 → 알림 (몇 분 늦을 수 있음)
3. 알림 누르기 → 앱이 열리고 그 추억 쪽으로 지도 이동
4. 그 추억을 열기 → 다시 들어가도 그 추억으로는 알림 없음
5. 로그아웃 → 로그에 `[geofence] stopped`

</details>

## 한계와 개선 방향

- **iOS 미지원:** iOS는 앱당 지오펜스 등록 한도가 20개라서, 가까운 순 19개 + 다시 받기 1개로 플랫폼별 분기가 필요합니다 (서버가 이미 가까운 순으로 정렬해 보냄).
- **강제 종료 시 동작 안 함:** 설정에서 앱을 강제 중지하면 안드로이드가 지오펜스 이벤트로 앱을 다시 깨우지 않습니다.
- **재부팅 후 재등록:** 휴대폰을 재부팅하면 앱을 한 번 열어야 지오펜스가 다시 등록될 수 있습니다.
- **제조사 배터리 정책:** 삼성 등에서는 MOIT를 절전 예외 앱으로 설정해야 알림이 안정적으로 옵니다.
