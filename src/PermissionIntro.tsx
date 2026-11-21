/** 권한을 묻기 전에 왜 쓰는지 먼저 보여 주는 화면 (처음 한 번) */
import { useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { requestAppPermissions, type PermissionResult } from './permissions';

export function PermissionIntro({ onDone }: { onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PermissionResult | null>(null);

  const start = async () => {
    setBusy(true);
    const r = await requestAppPermissions();
    setBusy(false);
    // 다 허용했으면 바로 시작, 아니면 무엇이 빠졌는지 알려 주고 시작
    if (r.foreground && r.background && r.notifications) onDone();
    else setResult(r);
  };

  if (result) {
    return (
      <ScrollView contentContainerStyle={s.wrap}>
        <Text style={s.title}>설정이 일부 빠졌어요</Text>
        {!result.foreground && <Text style={s.item}>• 위치를 허용하지 않아 지도에 내 위치가 나오지 않아요.</Text>}
        {result.foreground && !result.background && (
          <Text style={s.item}>• 위치 ‘항상 허용’이 아니라서, 앱을 닫으면 근처 추억 알림이 오지 않아요.</Text>
        )}
        {!result.notifications && <Text style={s.item}>• 알림이 꺼져 있어 근처 추억 알림이 오지 않아요.</Text>}
        <Text style={s.note}>나중에 휴대폰 설정 › 애플리케이션 › MOIT › 권한에서 바꿀 수 있어요.</Text>
        <Pressable style={s.secondary} onPress={() => void Linking.openSettings()}>
          <Text style={s.secondaryText}>설정 열기</Text>
        </Pressable>
        <Pressable style={s.primary} onPress={onDone}>
          <Text style={s.primaryText}>이대로 시작하기</Text>
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={s.wrap}>
      <Text style={s.title}>친구 추억 근처에 가면 알려 드려요</Text>
      <Text style={s.item}>📍 위치: 지도에 내 위치를 보여 주고, 친구 추억 근처인지 확인해요.</Text>
      <Text style={s.item}>
        🧭 위치 ‘항상 허용’: 앱을 닫아 두어도 친구 추억 근처에 가면 알려 드려요. 다음 화면에서 ‘항상 허용’을 골라 주세요.
      </Text>
      <Text style={s.item}>🔔 알림: 근처에 추억이 있을 때 알려 드려요.</Text>
      <Text style={s.item}>📷 카메라·마이크: 추억에 사진·동영상·음성을 담을 때만 써요.</Text>
      <Text style={s.note}>위치는 근처 추억을 찾는 데만 쓰고, 허용하지 않아도 앱은 그대로 쓸 수 있어요.</Text>
      {Platform.OS === 'android' && (
        <Text style={s.note}>
          삼성 휴대폰이라면: 설정 › 배터리 › 백그라운드 사용 제한에서 MOIT가 ‘절전 상태 앱’에 있으면 알림이 안 올 수 있어요. ‘절전 예외 앱’에 넣어 주세요.
        </Text>
      )}
      <Pressable style={s.primary} onPress={start} disabled={busy}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.primaryText}>계속</Text>}
      </Pressable>
      <Pressable style={s.link} onPress={onDone} disabled={busy}>
        <Text style={s.linkText}>나중에</Text>
      </Pressable>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  wrap: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 14, backgroundColor: '#fff' },
  title: { fontSize: 22, fontWeight: '700', color: '#111', marginBottom: 6 },
  item: { fontSize: 16, lineHeight: 23, color: '#222' },
  note: { fontSize: 14, lineHeight: 20, color: '#666' },
  primary: { marginTop: 12, backgroundColor: '#5B4CDB', borderRadius: 12, paddingVertical: 15, alignItems: 'center' },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '600' },
  secondary: { borderWidth: 1, borderColor: '#ccd', borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  secondaryText: { color: '#333', fontSize: 16 },
  link: { alignItems: 'center', paddingVertical: 8 },
  linkText: { color: '#666', fontSize: 15 },
});

