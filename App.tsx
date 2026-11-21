/**
 * MOIT 안드로이드 앱: 웹(https://moit.smthon.workers.dev)을 웹뷰로 띄우는 껍데기 + 근처 발견 지오펜스.
 * 웹 ↔ 앱 메시지 규약: web/docs/app-bridge.md
 */
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent, type WebViewNavigation } from 'react-native-webview';
import { WEB_URL } from './src/config';
import { clearAuth, refreshGeofences } from './src/geofence/sync';
import { PermissionIntro } from './src/PermissionIntro';
import { hasForegroundLocation } from './src/permissions';
import { isIntroDone, markIntroDone, setToken } from './src/storage';

// 앱이 앞에 있을 때는 알림을 띄우지 않는다 (웹 지도가 이미 안개를 보여 줌)
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }),
});

type WebToApp = { type: 'auth'; accessToken: string | null } | { type: 'refreshGeofences' } | { type: 'ready' };

function useAppActive(): boolean {
  const [active, setActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);
  return active;
}

/** 알림 data의 capsuleId (기본 동작으로 누른 것만) */
function capsuleIdOf(r: Notifications.NotificationResponse | null | undefined): number | null {
  if (!r || r.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return null;
  const id = Number((r.notification.request.content.data as { capsuleId?: unknown } | undefined)?.capsuleId);
  return Number.isFinite(id) ? id : null;
}

export default function App() {
  const [phase, setPhase] = useState<'loading' | 'intro' | 'web'>('loading');
  const active = useAppActive();
  const webRef = useRef<React.ComponentRef<typeof WebView>>(null);
  const webReady = useRef(false);
  const pendingCapsule = useRef<number | null>(null);
  const canGoBack = useRef(false);

  const post = useCallback((msg: object) => {
    webRef.current?.postMessage(JSON.stringify(msg));
  }, []);

  /** 웹이 ready를 보낸 뒤에만 보낸다 (앱이 꺼져 있다가 알림으로 열린 경우) */
  const openCapsule = useCallback(
    (capsuleId: number) => {
      if (webReady.current) post({ type: 'openCapsule', capsuleId });
      else pendingCapsule.current = capsuleId;
    },
    [post],
  );

  useEffect(() => {
    void isIntroDone().then((done) => setPhase(done ? 'web' : 'intro'));
  }, []);

  // 알림 누름: 실행 중이면 리스너, 꺼져 있다가 열렸으면 마지막 응답
  useEffect(() => {
    const handled = new Set<string>();
    const handle = (r: Notifications.NotificationResponse | null) => {
      const id = capsuleIdOf(r);
      if (id == null || !r) return;
      const key = `${r.notification.request.identifier}:${r.notification.date}`;
      if (handled.has(key)) return;
      handled.add(key);
      openCapsule(id);
      void Notifications.clearLastNotificationResponseAsync().catch(() => undefined);
    };
    void Notifications.getLastNotificationResponseAsync().then(handle).catch(() => undefined);
    const sub = Notifications.addNotificationResponseReceivedListener(handle);
    return () => sub.remove();
  }, [openCapsule]);

  // 앱이 다시 앞으로 왔을 때 지오펜스 다시 받기
  const wasActive = useRef(active);
  useEffect(() => {
    if (active && !wasActive.current) void refreshGeofences('foreground');
    wasActive.current = active;
  }, [active]);

  // 웹에 내 위치·방향 보내기 (앱 안에서는 웹이 이 값만 씀). 앱이 뒤로 가면 멈춤 (배터리)
  useEffect(() => {
    if (phase !== 'web' || !active) return;
    let cancelled = false;
    const subs: Location.LocationSubscription[] = [];
    void (async () => {
      if (!(await hasForegroundLocation()) || cancelled) return;
      const pos = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 2000, distanceInterval: 3 },
        (l) =>
          post({
            type: 'location',
            coords: { latitude: l.coords.latitude, longitude: l.coords.longitude, accuracy: l.coords.accuracy, heading: l.coords.heading, speed: l.coords.speed },
          }),
      ).catch(() => null);
      let last = 0;
      const head = await Location.watchHeadingAsync((h) => {
        const now = Date.now();
        if (now - last < 120 || h.accuracy === 0) return; // 초당 8번 정도
        last = now;
        const deg = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
        post({ type: 'heading', heading: deg, source: 'compass' });
      }).catch(() => null);
      for (const sub of [pos, head]) {
        if (!sub) continue;
        if (cancelled) sub.remove();
        else subs.push(sub);
      }
    })();
    return () => {
      cancelled = true;
      subs.forEach((s) => s.remove());
    };
  }, [phase, active, post]);

  // 안드로이드 뒤로 가기 → 웹 뒤로
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (canGoBack.current) {
        webRef.current?.goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, []);

  const onMessage = useCallback(
    (e: WebViewMessageEvent) => {
      let msg: WebToApp;
      try {
        msg = JSON.parse(e.nativeEvent.data) as WebToApp;
      } catch {
        return;
      }
      if (msg.type === 'auth') {
        if (typeof msg.accessToken === 'string' && msg.accessToken) {
          void setToken(msg.accessToken).then(() => refreshGeofences('auth'));
        } else {
          void clearAuth();
        }
      } else if (msg.type === 'refreshGeofences') {
        void refreshGeofences('web');
      } else if (msg.type === 'ready') {
        webReady.current = true;
        const id = pendingCapsule.current;
        pendingCapsule.current = null;
        if (id != null) post({ type: 'openCapsule', capsuleId: id });
      }
    },
    [post],
  );

  if (phase === 'loading') return <View style={s.fill} />;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {phase === 'intro' ? (
        <SafeAreaView style={s.fill}>
          <PermissionIntro
            onDone={() => {
              void markIntroDone();
              setPhase('web');
            }}
          />
        </SafeAreaView>
      ) : (
        <SafeAreaView style={s.fill} edges={['top', 'bottom']}>
          <WebView
            ref={webRef}
            source={{ uri: WEB_URL }}
            style={s.fill}
            onMessage={onMessage}
            onLoadStart={() => {
              webReady.current = false; // 새로 읽는 중엔 ready를 다시 기다린다
            }}
            onNavigationStateChange={(n: WebViewNavigation) => {
              canGoBack.current = n.canGoBack;
            }}
            javaScriptEnabled
            domStorageEnabled
            allowFileAccess
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            mediaCapturePermissionGrantType="grant"
            geolocationEnabled
          />
        </SafeAreaView>
      )}
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#fff' },
});
