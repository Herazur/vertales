import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, View, Linking, Platform, Modal, ScrollView } from 'react-native';
import Constants from 'expo-constants';
import { BookOpen, Bookmark, CloudDownload } from 'lucide-react-native';
import { C, Button, T, styles as u } from './ui';
import { useReader, refresh, showError } from './store';
import { usePrefs, change } from './preferences';
import { showAlert } from './alerts';
import { listing, listingAvailable } from './storeLinks';
import { origin } from './api';
import { isNewer } from './version';
const steps = [
  [
    BookOpen,
    'Vertales’e hoş geldin',
    'Dikey kaydırarak oku. Çift dokunarak veya iki parmağınla yakınlaştır.',
  ],
  [
    Bookmark,
    'Bir sahneyi sakla',
    'Okuyucudaki yer imine dokun. Favori sahnelerini kitaplığında bulabilirsin.',
  ],
  [
    CloudDownload,
    'Yolda da oku',
    'Açık bölümleri indir. İstersen ayarlardan yalnızca Wi-Fi ile indirmeyi seç.',
  ],
] as const;
export function Welcome() {
  const { data, network } = useReader(),
    prefs = usePrefs();
  const [page, go] = useState(0),
    [closed, dismiss] = useState('');
  const ver = Platform.OS === 'ios' ? data.servis?.ios : data.servis?.android;
  const [checking, setChecking] = useState(false);
  const openUpdate = async () => {
    const platform = Platform.OS === 'ios' ? 'ios' : 'android';
    setChecking(true);
    try {
      if (await listingAvailable(platform)) {
        await Linking.openURL(listing[platform]);
        return;
      }
    } catch {
      // A device without a handler can still open the web support page.
    } finally {
      setChecking(false);
    }
    showAlert('Güncelleme şu anda açılamıyor', 'Mağaza sayfasına ulaşılamadı. Daha sonra tekrar dene veya destek al.', [
      { text: 'Sonra', style: 'cancel', onPress: () => dismiss(ver ?? '') },
      { text: 'Destek', onPress: () => void Linking.openURL(origin + '/mobil/destek').catch(showError) },
    ]);
  };
  const [Icon, title, desc] = steps[page];
  const update =
    closed !== 'offline' &&
    network === 'ok' &&
    isNewer(Constants.expoConfig?.version ?? '0.0.0', ver) &&
    closed !== ver;
  const maintenance = closed !== 'offline' && data.servis?.bakim && network === 'ok';
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (!live || reduced || prefs.intro) return;
      scale.setValue(0.82);
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, bounciness: 6 }).start();
    });
    return () => {
      live = false;
      scale.stopAnimation();
    };
  }, [page, prefs.intro, scale]);
  if (prefs.intro && !update && !maintenance) return null;
  const finish = () => change({ intro: true });
  return (
    <Modal
      transparent
      animationType="none"
      onRequestClose={() => {
        if (!prefs.intro) finish();
        else if (!maintenance) dismiss(ver ?? '');
      }}
    >
      <View style={[u.fill, u.center, { backgroundColor: '#090716ED' }]}>
        <ScrollView
          style={{ width: '100%', maxWidth: 500, maxHeight: '87%' }}
          contentContainerStyle={{ padding: 28, flexGrow: 1, justifyContent: 'center', gap: 20 }}
        >
          {maintenance ? (
            <>
              <T heavy size={25}>
                Kısa bir bakım yapıyoruz
              </T>
              <Button label="Tekrar dene" press={() => void refresh()} />
              <Button
                secondary
                label="İndirilenlere geç"
                press={() => {
                  dismiss('offline');
                  finish();
                  router.navigate('/library');
                }}
              />
            </>
          ) : !prefs.intro ? (
            <>
              <Animated.View style={{ transform: [{ scale }], alignItems: 'center', paddingVertical: 24 }}>
                <Icon size={88} color={C.accent} />
              </Animated.View>
              <T color={C.accent} bold>
                VERTALES · {page + 1} / 3
              </T>
              <T size={30} heavy>
                {title}
              </T>
              <T size={17} color={C.muted}>
                {desc}
              </T>
              <Button
                label={page === 2 ? 'Okumaya başla' : 'İleri'}
                press={() => (page === 2 ? finish() : go(page + 1))}
              />
              <Button secondary label="Atla" press={finish} />
              <Button
                secondary
                label={prefs.lang === 'tr' ? 'English' : 'Türkçe'}
                press={() => change({ lang: prefs.lang === 'tr' ? 'en' : 'tr' })}
              />
            </>
          ) : (
            <>
              <T size={24} heavy>
                Yeni sürüm hazır
              </T>
              <T>Vertales {ver}</T>
              <Button
                label={checking ? 'Bağlanıyor…' : 'Güncelle'}
                disabled={checking}
                press={() => void openUpdate()}
              />
              <Button secondary label="Sonra" press={() => dismiss(ver ?? '')} />
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}
