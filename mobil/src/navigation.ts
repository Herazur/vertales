import { useMemo } from 'react';
import { Alert } from 'react-native';
import { router, usePathname } from 'expo-router';
import type { Navigation } from './catalog';
import { premiumUnlock } from './market';
import { act, unlock, useReader } from './store';
import type { Chapter, Series } from './model';

export function useNav(): Navigation {
  const { data } = useReader();
  const path = usePathname();
  return useMemo(() => {
    const route: Navigation['route'] = (name) => {
      if (name === 'home') return router.dismissTo('/');
      router.navigate(`/${name}`);
    };
    const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
    const detail = (s: Series) => {
      const target = { pathname: '/detail', params: { s: s.id } } as const;
      if (path === '/reader') router.dismissTo(target);
      else router.push(target);
    };
    const view = (s: Series, b: Chapter) => {
      const target = { pathname: '/reader', params: { s: s.id, b: b.id } } as const;
      if (path === '/reader') router.replace(target);
      else router.push(target);
    };
    const read = (s: Series, b: Chapter) => {
      if (b.izin.acik) return view(s, b);
      if (!data.hesap) return route('login');
      const price = b.izin.fiyat || 0;
      const pay = (method: string) =>
        act(async () => {
          await unlock(b, method);
          view(s, b);
        });
      const date = b.izin.zaman
        ? '\n' + new Date(b.izin.zaman).toLocaleDateString('tr-TR') + ' tarihinde ücretsiz.'
        : '';
      const balance = data.hesap.jeton;
      const web=data.hesap.webHak;const member=web??data.hesap.magaza?.premium;
      const normal = () =>
        Alert.alert('Bölüm ' + b.no + ' · ' + b.ad, 'Bakiyen ' + balance + ' jeton.' + date, [
          { text: 'Vazgeç', style: 'cancel' },
          ...(b.izin.tur === 'bekle' ? [{ text: 'Bilet kullan', onPress: () => pay('bilet') }] : []),
          ...(price
            ? [
                price <= balance
                  ? { text: price + ' jetonla aç', onPress: () => pay('jeton') }
                  : { text: 'Cüzdanım', onPress: () => route('wallet') },
              ]
            : []),
        ]);
      if (member?.hak && member.bitis > Date.now()) {
        Alert.alert('Premium hakkın', 'Bugünkü ücretsiz hakkınla bu bölümü açabilirsin.', [
          { text: 'Vazgeç', style: 'cancel' },
          { text: 'Diğer seçenekler', onPress: normal },
          {
            text: 'Ücretsiz aç',
            onPress: () =>
              void act(async () => {
                if(web)await unlock(b,'web-premium');else await premiumUnlock(b.id);
                view(s, b);
              }),
          },
        ]);
      } else normal();
    };

    return { route, detail, read, back };
  }, [data.hesap, path]);
}
