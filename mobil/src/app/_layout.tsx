import { GestureHandlerRootView } from 'react-native-gesture-handler';
import React, { useEffect, useRef, useState } from 'react';
import { trackErrors, previousFailure } from '../diagnostics';
import { Welcome } from '../Welcome';
import { ActivityIndicator, AppState, View } from 'react-native';
import { preferences, metric } from '../preferences';
import { Button, T, C, styles as u } from '../ui';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { useNetworkState } from 'expo-network';
import { useNav } from '../navigation';
import { Billing } from '../market';
import { watchDevice, onNotification } from '../notifications';
import { currentSession, mutation, refresh, start, useReader } from '../store';

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  useEffect(() => metric('ekran_hatasi'), []);
  return (
    <View style={[u.fill, u.center, { gap: 18, padding: 26 }]}>
      <T bold size={21}>
        Ekran yüklenemedi
      </T>
      <Button label="Yeniden dene" press={() => void retry()} />
    </View>
  );
}
export default function RootLayout() {
  const { ready, data, network } = useReader();
  const net = useNetworkState();
  const { read, route } = useNav();
  const handled = useRef<Record<string, unknown> | undefined>(undefined);
  const [notice, setNotice] = useState<Record<string, unknown>>();
  const [fonts, err] = useFonts({
    Medium: require('@expo-google-fonts/plus-jakarta-sans/500Medium/PlusJakartaSans_500Medium.ttf'),
    Bold: require('@expo-google-fonts/plus-jakarta-sans/700Bold/PlusJakartaSans_700Bold.ttf'),
    Heavy: require('@expo-google-fonts/plus-jakarta-sans/800ExtraBold/PlusJakartaSans_800ExtraBold.ttf'),
    Bangers: require('@expo-google-fonts/bangers/400Regular/Bangers_400Regular.ttf'),
  });

  useEffect(() => {
    if (data.hesap?.bildirim) {
      const owner = currentSession();
      return watchDevice(!!data.ozellik?.apns, (token) => {
        if (owner && owner === currentSession())
          void mutation('bildirim', { token }).catch(() => metric('baglanti_hatasi'));
      });
    }
  }, [data.hesap?.bildirim, data.hesap?.id, data.ozellik?.apns]);
  useEffect(() => {
    const stop = trackErrors();
    const clock = Date.now();
    void Promise.all([preferences(), start()]).then(() => {
      void previousFailure();
      if (Date.now() - clock > 3000) metric('yavas_acilis');
    });
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void refresh();
    });
    const unsubscribe = onNotification((value) => {
      void refresh().then(() => setNotice(value));
    });
    return () => {
      sub.remove();
      unsubscribe();
      stop?.();
    };
  }, []);
  useEffect(() => {
    if (ready && net.isConnected) void refresh();
  }, [net.isConnected, ready]);

  useEffect(() => {
    if (!ready || !notice || network === 'loading') return;
    if (handled.current === notice) return;
    handled.current = notice;
    if(currentSession()&&notice.duyuru&&data.ozellik?.esitle)void mutation('tik',{duyuru:Number(notice.duyuru)}).catch(()=>{});
    const s = data.katalog.find((item) => item.id === Number(notice.seri));
    const b = s?.bolumler.find((item) => item.id === Number(notice.bolum));
    if (s && b) read(s, b);
    else route(notice.daily ? 'library' : 'home');
  }, [notice, data, ready, network, read, route]);
  if (!ready || (!fonts && !err))
    return (
      <View style={[u.fill, u.center]}>
        <ActivityIndicator color={C.accent} />
      </View>
    );

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {!data.servis?.bakim && <Billing />}
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="reader" options={{ animation: 'fade' }} />
      </Stack>
      <Welcome />
    </GestureHandlerRootView>
  );
}
