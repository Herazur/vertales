import { showAlert } from './alerts';
import { translate } from './language';
import { options } from './preferences';
import { AppState, Linking, TextInput, Platform, View } from 'react-native';
import React, { useCallback, useEffect, useState } from 'react';
import * as IAP from 'expo-iap';
import type { Market } from './model';
import { act, mutation, currentSession, refresh, showError, useReader } from './store';
import { origin, request } from './api';
import { Button, C, Section, styles as u, T } from './ui';

import { settleQueue } from './recovery';
import { coinOption, playRequest } from './playOption';
import { subscriptions } from './storeLinks';
import { purchaseNotice } from './billingMessage';

let lastNotice = { text: '', time: 0 };
function notifyPurchaseError(error: unknown) {
  const english = options().lang === 'en';
  const text = purchaseNotice(error, Platform.OS === 'android', english);
  if (!text || (text === lastNotice.text && Date.now() - lastNotice.time < 1200)) return;
  lastNotice = { text, time: Date.now() };
  showAlert(english ? 'Store' : 'Mağaza', text);
}
const subscription = 'com.vertales.app.premium.monthly';
const pending = new Map<string, Promise<void>>();
async function verify(p: IAP.Purchase) {
  if (p.purchaseState !== 'purchased') return;
  const session = currentSession();
  if (!session) return;
  const islem = Platform.OS === 'ios' ? p.id : p.purchaseToken;
  if (!islem) throw Error('İşlem bilgisi alınamadı.');
  if (!pending.has(islem))
    pending.set(
      islem,
      (async () => {
        const sub = p.productId === subscription;
        await request(sub ? 'premium' : 'satin-al', session, {
          sistem: Platform.OS,
          urun: p.productId,
          islem,
        });
        if (!sub || !('isAcknowledgedAndroid' in p) || !p.isAcknowledgedAndroid)
          await IAP.finishTransaction({ purchase: p, isConsumable: !sub });
        if (session === currentSession()) await refresh();
      })().finally(() => pending.delete(islem)),
    );
  return pending.get(islem);
}
async function recover() {
  const owner = currentSession();
  const list =
    Platform.OS === 'ios' ? await IAP.getPendingTransactionsIOS() : await IAP.getAvailablePurchases();
  const ready = list.filter((p) => p.purchaseState === 'purchased');
  const report = await settleQueue(ready, verify, () => !!owner && owner === currentSession());
  return { ...report, waiting: list.length - ready.length };
}
export function Billing() {
  const { data } = useReader();
  const market = data.hesap?.magaza;
  const active = market?.sistemler.includes(Platform.OS);
  const code = market?.kod;
  useEffect(() => {
    if (!active || !code) return;
    let live = true;
    const sub = IAP.purchaseUpdatedListener((p) => void verify(p).catch(showError));
    const err = IAP.purchaseErrorListener(notifyPurchaseError);
    const resume = AppState.addEventListener('change', (s) => {
      if (s === 'active') void recover().catch(() => {});
    });
    void IAP.initConnection()
      .then(() => {
        if (live) return recover();
      })
      .catch(() => {});
    return () => {
      live = false;
      sub.remove();
      err.remove();
      resume.remove();
      void IAP.endConnection().catch(() => {});
    };
  }, [active, code]);
  return null;
}
export function MarketButtons({ market }: { market: Market }) {
  const catalog=useReader().data;
  const web=catalog.hesap?.webHak;
  const hasLocked=catalog.katalog.some(s=>s.bolumler.some(b=>!b.izin.acik&&(b.izin.fiyat??0)>0));
  const [products, set] = useState<IAP.Product[]>([]),
    [busy, lock] = useState(false);
  const [failed, fail] = useState(false);
  const fetchPacks = useCallback(async () => {
    const result = await IAP.fetchProducts({ type: 'in-app', skus: market.paketler.map((p) => p.urun) });
    return (result || []).filter((p): p is IAP.Product => p.type === 'in-app' && !!coinOption(p));
  }, [market]);
  const load = useCallback(async () => {
    fail(false);
    try {
      await IAP.initConnection();
      const available = await fetchPacks();
      set(available);
      fail(market.paketler.some((pack) => !available.some((product) => product.id === pack.urun)));
    } catch {
      fail(true);
    }
  }, [market, fetchPacks]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => void load());
    return () => cancelAnimationFrame(frame);
  }, [load]);
  return (
    <>
      {web?<View style={u.block}><T bold color={C.gold}>Premium · {new Date(web.bitis).toLocaleDateString("tr-TR")}</T><T>{web.hak?"Bugün bir bölüm açabilirsin.":"Günlük hakkını kullandın."}</T></View>:market.premium && <Membership market={market} />}
      <Section title="Jeton paketleri" />
      {!hasLocked&&<View style={u.block}><T>Şu anda jetonla açabileceğin kilitli bölüm yok. Yeni bölümler yayımlandığında jetonlarını kullanabilirsin.</T></View>}
      {!!market.ilk && (
        <View style={u.block}>
          <T bold color={C.gold}>{`İlk jeton alımında %${market.ilk} ekstra jeton`}</T>
        </View>
      )}
      <View style={u.block}>
        <T color={C.muted}>Tek seferlik satın alma. Jetonlar açık olan Vertales hesabına eklenir.</T>
        {market.paketler.map((p) => {
          const product = products.find((x) => x.id === p.urun);
          const option = product && coinOption(product);
          if (!product || !option) return null;
          return (
            <Button
              key={p.urun}
              label={
                p.jeton +
                (market.ilk ? ' + ' + Math.floor((p.jeton * market.ilk) / 100) : '') +
                ' jeton · ' +
                option.price
              }
              disabled={busy}
              press={async () => {
                lock(true);
                try {
                  const owner = currentSession();
                  if (!owner) return;
                  let google;
                  if (Platform.OS === 'android') {
                    const latest = await fetchPacks();
                    if (owner !== currentSession()) return;
                    set(latest);
                    google = playRequest(product, latest, market.kod);
                    if (!google) {
                      fail(true);
                      showAlert('Google Play', 'Paket bilgisi değişti. Güncel fiyatı kontrol edip yeniden seç.');
                      return;
                    }
                  }
                  await IAP.requestPurchase({
                    type: 'in-app',
                    request: {
                      apple: { sku: p.urun, appAccountToken: market.kod },
                      google,
                    },
                  });
                } catch (e) {
                  notifyPurchaseError(e);
                } finally {
                  lock(false);
                }
              }}
            />
          );
        })}
        {failed && <Button secondary label="Mağazaya yeniden bağlan" press={() => void load()} />}
        <Button
          secondary
          disabled={busy}
          label="Bekleyen işlemleri kontrol et"
          press={async () => {
            lock(true);
            try {
              const r = await recover();
              await refresh();
              showAlert(
                'Cüzdan',
                options().lang === 'en'
                  ? `${r.ok} verified · ${r.waiting} pending · ${r.failed + r.skipped} incomplete.` +
                    (r.failed ? '\nTry the account you used for the purchase. Do not pay again.' : '')
                  : `${r.ok} doğrulandı · ${r.waiting} bekliyor · ${r.failed + r.skipped} tamamlanamadı.` +
                    (r.failed ? '\nSatın aldığın hesapla tekrar dene. Yeniden ödeme yapma.' : ''),
              );
            } catch (e) {
              showError(e);
            } finally {
              lock(false);
            }
          }}
        />
      </View>
    </>
  );
}

async function activeSubscription() {
  const purchases = await IAP.getAvailablePurchases({ onlyIncludeActiveItemsIOS: true });
  const p = purchases
    .filter((x) => x.productId === subscription && x.purchaseState === 'purchased')
    .sort((a, b) => b.transactionDate - a.transactionDate)[0];
  if (!p) throw Error('Üye olduğun mağaza hesabını kullan ve üyeliği geri yükle.');
  return p;
}
export async function premiumUnlock(bolum: number) {
  const auth = currentSession();
  const p = await activeSubscription();
  if (!auth || auth !== currentSession()) throw Error('Hesap değişti.');
  await mutation('ac', {
    bolum,
    yontem: 'premium',
    sistem: Platform.OS,
    urun: p.productId,
    islem: Platform.OS === 'ios' ? p.id : p.purchaseToken,
  });
}
function Membership({ market }: { market: Market }) {
  const [product, set] = useState<IAP.ProductSubscription>();
  const [attempt, retry] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, lock] = useState(false);
  useEffect(() => {
    let live = true;
    void IAP.initConnection()
      .then(() => IAP.fetchProducts({ type: 'subs', skus: [subscription] }))
      .then((products) => {
        const result = products?.find((p) => p.id === subscription);
        if (live && result?.type === 'subs') set(result);
      })
      .catch(() => { if (live) set(undefined); })
      .finally(() => { if (live) setLoading(false); });
    return () => {
      live = false;
    };
  }, [attempt]);
  const premium = market.premium!;
  const active = premium.bitis > useReader().data.zaman;
  const offer =
    product?.platform === 'android'
      ? product.subscriptionOffers.find((o) => o.basePlanIdAndroid === 'monthly' && o.offerTokenAndroid)
      : null;
  const purchase = async () => {
    lock(true);
    try {
      await IAP.requestPurchase({
        type: 'subs',
        request: {
          apple: { sku: subscription, appAccountToken: market.kod },
          google: {
            skus: [subscription],
            obfuscatedAccountId: market.kod,
            subscriptionOffers: offer?.offerTokenAndroid
              ? [{ sku: subscription, offerToken: offer.offerTokenAndroid }]
              : [],
          },
        },
      });
    } catch (e) {
      notifyPurchaseError(e);
    } finally {
      lock(false);
    }
  };
  return (
    <>
      <Section title="Vertales Premium" />
      <View style={u.block}>
        <T bold>Günde bir kilitli bölüm aç. Hak Türkiye saatiyle gece yarısı yenilenir ve birikmez.</T>
        <T color={C.muted}>
          Aylık üyelik iptal edilene kadar otomatik yenilenir. Üyeliğini satın aldığın mağazadan
          yönetebilirsin.
        </T>
        {active ? (
          <T color={C.gold}>
            {options().lang === 'en'
              ? `Until ${new Date(premium.bitis).toLocaleDateString('en-GB')} · `
              : `${new Date(premium.bitis).toLocaleDateString('tr-TR')} tarihine kadar · `}
            {premium.hak ? '1 hak var' : 'Bugün kullanıldı'}
          </T>
        ) : product && (Platform.OS === 'ios' || offer) ? (
          <Button
            disabled={busy}
            label={(offer?.displayPrice || product.displayPrice) + ' / ay · Abone ol'}
            press={purchase}
          />
        ) : loading ? (
          <T>Bağlanıyor…</T>
        ) : (
          <>
            <T>Mağazadan fiyat alınamadı.</T>
            <Button
              secondary
              label="Mağazaya yeniden bağlan"
              press={() => {
                setLoading(true);
                retry((i) => i + 1);
              }}
            />
          </>
        )}
        <Button
          secondary
          disabled={busy}
          label="Üyeliği geri yükle"
          press={() =>
            act(async () => {
              await verify(await activeSubscription());
              await refresh();
              showAlert('Üyelik doğrulandı');
            })
          }
        />
        <Button
          secondary
          label="Aboneliği yönet"
          press={() =>
            void Linking.openURL(subscriptions[Platform.OS === 'ios' ? 'ios' : 'android']).catch(showError)
          }
        />
        <View style={u.row}>
          {[
            ['Koşullar', '/sayfa/kosullar'],
            ['Gizlilik', '/mobil/gizlilik'],
          ].map(([label, path]) => (
            <Button
              key={label}
              secondary
              label={label}
              press={() => void Linking.openURL(origin + path).catch(showError)}
            />
          ))}
        </View>
      </View>
    </>
  );
}
export function Promo() {
  const [kod, type] = useState('');
  return (
    <View style={u.block}>
      <TextInput
        value={kod}
        accessibilityLabel="Promosyon kodu"
        placeholder={translate('Promosyon kodu', options().lang)}
        placeholderTextColor={C.muted}
        onChangeText={type}
        autoCapitalize="characters"
        maxLength={40}
        style={u.input}
      />
      <Button
        label="Kodu kullan"
        disabled={kod.trim().length < 6}
        press={() =>
          act(async () => {
            await mutation('promo', { kod });
            type('');
            showAlert('Jetonlar eklendi');
          })
        }
      />
    </View>
  );
}
