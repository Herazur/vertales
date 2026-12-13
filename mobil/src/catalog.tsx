import { translate } from './language';
import { options, usePrefs } from './preferences';
import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  Bookmark,
  ChevronRight,
  CircleCheck,
  CalendarDays,
  Trash2,
  Coins,
  Download,
  LibraryBig,
  LockKeyhole,
  Search,
  Share2,
  X,
} from 'lucide-react-native';
import { media } from './api';
import { Bar, Button, C, Chip, Cover, Empty, Head, IconBtn, Section, styles as u, T, art } from './ui';
import {
  act,
  mutation,
  downloadSeries,
  clearHistory,
  deleteDownload,
  follow,
  getDownload,
  refresh,
  useReader,
  saveMark,
} from './store';
import {
  recommend,
  complete,
  latest,
  normalize,
  resume,
  type Book,
  type Chapter,
  type Series,
} from './model';
import { Countdown } from './app/journey';
import { router } from 'expo-router';

export type Navigation = {
  detail: (s: Series) => void;
  read: (s: Series, b: Chapter) => void;
  back: () => void;
  route: (
    screen:
      | 'home'
      | 'explore'
      | 'library'
      | 'profile'
      | 'wallet'
      | 'login'
      | 'notifications'
      | 'delete'
      | 'settings'
      | 'schedule',
  ) => void;
};
const days = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export function Pull(props: Partial<React.ComponentProps<typeof RefreshControl>>) {
  const [busy, setBusy] = useState(false);
  return (
    <RefreshControl
      {...props}
      refreshing={busy}
      tintColor={C.accent}
      colors={[C.purple]}
      onRefresh={() => {
        setBusy(true);
        void refresh().finally(() => setBusy(false));
      }}
    />
  );
}
function BookmarkButton({ s }: { s: Series }) {
  const { data, follows } = useReader();
  const active = (data.hesap?.takip ?? follows).includes(s.id);
  return (
    <Pressable
      accessibilityLabel={active ? 'Kitaplıktan çıkar' : 'Kitaplığa ekle'}
      accessibilityRole="button"
      onPress={() => act(() => follow(s.id))}
      style={[
        u.center,
        {
          width: 51,
          height: 50,
          backgroundColor: active ? '#493072' : '#FFFFFF19',
          borderRadius: 16,
          borderWidth: 1,
          borderColor: '#FFFFFF25',
        },
      ]}
    >
      <Bookmark color="#FFF" fill={active ? 'white' : 'transparent'} size={22} />
    </Pressable>
  );
}
function Actions({ s, nav }: { s: Series; nav: Navigation }) {
  const b = resume(s);
  return (
    <View style={[u.row, { width: '100%' }]}>
      <Button
        label={latest(s) ? (complete(b) ? 'Tekrar oku' : 'Devam et') : 'Okumaya başla'}
        icon={BookOpen}
        press={() => nav.read(s, b)}
        style={{ flex: 1, minHeight: 50, borderRadius: 16 }}
      />
      <BookmarkButton s={s} />
    </View>
  );
}
function Hero({ list, nav }: { list: Series[]; nav: Navigation }) {
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const { data } = useReader();
  const [index, setIndex] = useState(0);
  const h = Math.max(400 + inset.top, Math.min(height * 0.565, 580));
  return (
    <View>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
      >
        {list.map((s) => {
          const boss = s.slug === 'son-boss-emekli-olmak-istiyor';
          return (
            <View key={s.id} style={{ width, height: h, justifyContent: 'flex-end' }}>
              <Image
                source={boss ? require('../assets/taht.webp') : art(s)}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                contentPosition={{ top: boss ? '43%' : '25%' }}
              />
              <LinearGradient
                colors={['#090712CB', '#0C081311', 'transparent', '#0D0C1290', '#0D0C12', '#0D0C12']}
                locations={[0, 0.23, 0.4, 0.64, 0.89, 1]}
                style={StyleSheet.absoluteFill}
              />
              <Pressable
                accessibilityRole="button"
                onPress={() => nav.detail(s)}
                style={{
                  flex: 1,
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  paddingHorizontal: 24,
                }}
              >
                {boss ? (
                  <View style={[u.center, { transform: [{ rotate: '-4deg' }] }]}>
                    <T
                      style={{
                        fontFamily: 'Bangers',
                        fontSize: Math.min(width * 0.172, 76),
                        lineHeight: 78,
                        letterSpacing: 1.8,
                        textShadowColor: '#231331',
                        textShadowOffset: { width: 2, height: 4 },
                        textShadowRadius: 2,
                      }}
                    >
                      SON BOSS
                    </T>
                    <T
                      heavy
                      size={Math.min(width * 0.058, 25)}
                      color="#D4BBFF"
                      style={{
                        marginTop: -12,
                        letterSpacing: -0.7,
                        textShadowRadius: 5,
                        textShadowColor: '#000',
                      }}
                    >
                      Emekli Olmak İstiyor
                    </T>
                  </View>
                ) : (
                  <T
                    heavy
                    size={s.ad.length > 38 ? 25 : 31}
                    style={{ textAlign: 'center', textShadowColor: '#0B0616', textShadowRadius: 7 }}
                  >
                    {s.ad}
                  </T>
                )}
                <T color="#DED9E9" size={13} style={{ marginTop: 14, marginBottom: 18 }}>
                  {s.turler.slice(0, 3).join('   •   ')}
                </T>
              </Pressable>
              <View style={{ paddingHorizontal: Math.max(30, width * 0.108), paddingBottom: 4 }}>
                <Actions s={s} nav={nav} />
              </View>
            </View>
          );
        })}
      </ScrollView>
      <View
        pointerEvents="box-none"
        style={[u.row, { position: 'absolute', top: inset.top + 6, left: 18, right: 11, gap: 6 }]}
      >
        <View pointerEvents="none" style={[u.row, { gap: 4, flex: 1 }]}>
          <Image
            source={require('../assets/vertales.svg')}
            contentFit="contain"
            style={{ width: 34, height: 30 }}
          />
          <T size={23} heavy style={{ letterSpacing: -1 }}>
            Vertales
          </T>
        </View>
        <Pressable
          onPress={() => nav.route('wallet')}
          accessibilityRole="button"
          accessibilityLabel="Jeton cüzdanı"
          style={[
            u.row,
            {
              height: 36,
              borderRadius: 22,
              paddingHorizontal: 13,
              gap: 6,
              backgroundColor: '#13101FBE',
              borderWidth: 1,
              borderColor: '#FFFFFF26',
            },
          ]}
        >
          <Coins size={18} color={C.gold} strokeWidth={2.5} />
          <T bold>{data.hesap?.jeton ?? 0}</T>
        </Pressable>
        <IconBtn press={() => nav.route('notifications')} icon={Bell} label="Bildirimler" size={23} />
      </View>
      {list.length > 1 && (
        <View style={[u.row, u.center, { gap: 6, marginTop: 13, marginBottom: 3 }]}>
          {list.map((s, i) => (
            <View
              key={s.id}
              style={{
                height: 5,
                width: index === i ? 21 : 5,
                backgroundColor: index === i ? C.accent : '#4A4657',
                borderRadius: 4,
              }}
            />
          ))}
        </View>
      )}
    </View>
  );
}
function BookRow({
  s,
  b,
  press,
  download = false,
}: {
  s: Series;
  b: Chapter;
  press: () => void;
  download?: boolean;
}) {
  return (
    <View style={[u.row, { paddingVertical: 9, paddingHorizontal: 20, gap: 13 }]}>
      <Pressable style={[u.row, { flex: 1, gap: 14 }]} onPress={press}>
        <Cover s={s} width={62} ratio={1.23} />
        <View style={{ flex: 1, gap: 6 }}>
          <T bold size={15} numberOfLines={1}>
            {s.ad}
          </T>
          <T color={C.muted} size={13} numberOfLines={1}>
            Bölüm {b.no} · {b.ad}
          </T>
          {!!b.en_fazla && <Bar ratio={b.en_fazla} />}
        </View>
      </Pressable>
      {download ? (
        <DownloadButton b={b} />
      ) : (
        <IconBtn label="Bölümü oku" icon={ChevronRight} color={C.muted} press={press} />
      )}
    </View>
  );
}
const history = (list: Series[]) =>
  list.filter((s) => latest(s)).sort((a, b) => latest(b).guncelleme! - latest(a).guncelleme!);
export function Home({ nav }: { nav: Navigation }) {
  const { data, network, follows } = useReader();
  const suggestions = usePrefs().suggest ? recommend(data.katalog, data.hesap?.takip ?? follows) : [];
  const { width } = useWindowDimensions();
  const list = data.katalog;
  const featured = [...list]
    .sort(
      (a, b) =>
        Number(b.slug.startsWith('son-boss-')) - Number(a.slug.startsWith('son-boss-')) ||
        (b.one_cikan ?? 0) - (a.one_cikan ?? 0),
    )
    .slice(0, 3);
  const newest = list
    .map((s) => ({ s, b: s.bolumler[s.bolumler.length - 1] }))
    .sort((a, b) => b.b.yayin - a.b.yayin);
  const prev = history(list);
  const w = Math.min(158, Math.round(width * 0.32));
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      refreshControl={<Pull />}
      contentContainerStyle={{ paddingBottom: 30 }}
    >
      {list.length > 0 ? <Hero list={featured} nav={nav} /> : <Head title="Vertales" />}
      <View style={{ marginHorizontal: 20, marginVertical: 8 }}>
        <Button secondary label="Günlüğüm ve bildirimler" press={() => router.push('/journey')} />
      </View>
      {network === 'offline' && (
        <Pressable style={[u.block, { marginTop: 18 }]} onPress={() => nav.route('library')}>
          <T color={C.accent} bold>
            Çevrimdışısın · İndirilenlere git
          </T>
        </Pressable>
      )}
      {prev.length > 0 && (
        <>
          <Section title="Kaldığın yerden" press={() => nav.route('library')} />
          <BookRow s={prev[0]} b={resume(prev[0])} press={() => nav.read(prev[0], resume(prev[0]))} />
        </>
      )}
      <Section title="Yeni bölümler" press={() => nav.route('explore')} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, gap: 13 }}
      >
        {newest.map(({ s, b }) => (
          <Pressable style={{ width: w }} key={s.id} onPress={() => nav.detail(s)}>
            <View style={u.tile}>
              <Cover s={s} width={w} ratio={1.4} />
              <LinearGradient
                colors={['transparent', '#08050CD9']}
                style={{
                  position: 'absolute',
                  bottom: 0,
                  left: 0,
                  right: 0,
                  height: 52,
                  justifyContent: 'flex-end',
                  padding: 10,
                }}
              >
                <T size={12} bold>
                  Bölüm {b.no}
                </T>
              </LinearGradient>
            </View>
            <T numberOfLines={2} bold size={14} style={{ marginTop: 9, lineHeight: 19 }}>
              {s.ad}
            </T>
          </Pressable>
        ))}
      </ScrollView>
      {suggestions.length > 0 && (
        <>
          <Section title="Sana özel" />
          {suggestions.map((s) => (
            <BookRow key={s.id} s={s} b={s.bolumler[0]} press={() => nav.detail(s)} />
          ))}
        </>
      )}
      <Section title="Tüm seriler" />
      {list.map((s) => (
        <BookRow key={s.id} s={s} b={s.bolumler[0]} press={() => nav.detail(s)} />
      ))}
    </ScrollView>
  );
}
export function Explore({ nav }: { nav: Navigation }) {
  const { data } = useReader();
  const [query, setQuery] = useState(''),
    [genre, setGenre] = useState('Tümü');
  const genres = ['Tümü', ...new Set(data.katalog.flatMap((s) => s.turler))];
  const items = data.katalog.filter(
    (s) =>
      (genre === 'Tümü' || s.turler.includes(genre)) &&
      normalize([s.ad, s.yazar, ...s.turler].join(' ')).includes(normalize(query)),
  );
  const { width } = useWindowDimensions();
  const columns = width > 580 ? 4 : 2,
    w = (width - 40 - 14 * (columns - 1)) / columns;
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 24 }}
    >
      <Head
        title="Keşfet"
        right={
          <Pressable style={u.row} onPress={() => nav.route('schedule')}>
            <CalendarDays size={20} color={C.accent} />
            <T bold color={C.accent}>
              Takvim
            </T>
          </Pressable>
        }
      />
      <View
        style={[
          u.row,
          { backgroundColor: C.panel, borderRadius: 15, paddingHorizontal: 15, marginHorizontal: 20 },
        ]}
      >
        <Search color={C.muted} size={21} />
        <TextInput
          placeholder={translate('Seri, tür veya yazar ara', options().lang)}
          placeholderTextColor={C.muted}
          autoCorrect={false}
          style={[u.input, { flex: 1, paddingHorizontal: 0, borderWidth: 0 }]}
          value={query}
          onChangeText={setQuery}
        />
        {!!query && <IconBtn icon={X} press={() => setQuery('')} label="Temizle" />}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, gap: 9 }}
      >
        {genres.map((g) => (
          <Chip label={g} key={g} active={genre === g} press={() => setGenre(g)} />
        ))}
      </ScrollView>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          paddingHorizontal: 20,
          columnGap: 14,
          rowGap: 22,
        }}
      >
        {items.map((s) => (
          <Pressable key={s.id} onPress={() => nav.detail(s)} style={{ width: w }}>
            <Cover s={s} width={w} />
            <T bold size={15} numberOfLines={2} style={{ marginTop: 9 }}>
              {s.ad}
            </T>
            <T size={12} color={C.muted} style={{ marginTop: 5 }}>
              {s.turler[0]} · {s.bolumler.length} bölüm
            </T>
          </Pressable>
        ))}
      </View>
      {!items.length && (
        <Empty icon={Search} title="Seri bulunamadı" desc="Aramanı kısalt veya başka bir tür seç." />
      )}
    </ScrollView>
  );
}
export function LibraryScreen({ nav }: { nav: Navigation }) {
  const { data, downloads, follows, network, marks } = useReader();
  const [tab, setTab] = useState(network === 'offline' || data.servis?.bakim ? 2 : 0);
  const list = data.katalog;
  const favs = data.hesap?.takip ?? follows;
  const all = list.flatMap((s) => s.bolumler.map((b) => ({ s, b })));
  const rows: Book[][] = [
    history(list).map((s) => ({ s, b: resume(s) })),
    list.filter((s) => favs.includes(s.id)).map((s) => ({ s, b: resume(s) })),
    all.filter((x) => downloads.includes(x.b.id)),
    all.filter((x) => x.b.acildi),
  ];
  return (
    <ScrollView refreshControl={<Pull />} contentContainerStyle={{ paddingBottom: 30 }}>
      <Head
        title="Kitaplığım"
        right={
          tab === 0 && rows[0].length ? (
            <IconBtn
              label="Geçmişi temizle"
              icon={Trash2}
              press={() =>
                Alert.alert(
                  'Geçmişi temizle',
                  'Kayıtlı okuma konumların silinecek. Bölüm açma hakların ve ödüllerin korunacak.',
                  [
                    { text: 'Vazgeç' },
                    { text: 'Temizle', style: 'destructive', onPress: () => act(() => clearHistory()) },
                  ],
                )
              }
            />
          ) : undefined
        }
      />
      {marks.length > 0 && (
        <>
          <Section title="Favori sahnelerim" />
          <ScrollView horizontal contentContainerStyle={{ paddingBottom: 16 }}>
            {marks.map((m) => {
              const book = all.find((x) => x.b.id === m.chapter && x.s.id === m.series);
              if (!book) return null;
              return (
                <View key={m.chapter + '-' + m.position} style={[u.block, { width: 238, marginRight: 0 }]}>
                  <T bold numberOfLines={1}>
                    {book.s.ad}
                  </T>
                  <Button
                    label={'Bölüm ' + book.b.no + ' · %' + Math.round(m.position*100)}
                    press={() =>
                      book.b.izin.acik
                        ? router.push({
                            pathname: '/reader',
                            params: { s: m.series, b: m.chapter, at: m.position },
                          })
                        : nav.read(book.s, book.b)
                    }
                  />
                  <Button secondary label="Kaldır" press={() => saveMark(m)} />
                </View>
              );
            })}
          </ScrollView>
        </>
      )}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 18, gap: 8 }}
      >
        {['Geçmiş', 'Takip', 'İndirilenler', 'Açılanlar'].map((t, i) => (
          <Chip key={t} label={t} active={i === tab} press={() => setTab(i)} />
        ))}
      </ScrollView>
      {!data.hesap && (
        <Pressable style={[u.block, { marginBottom: 14 }]} onPress={() => nav.route('login')}>
          <T size={13} color={C.accent} bold>
            Kitaplığını eşitlemek için giriş yap →
          </T>
        </Pressable>
      )}
      {rows[tab].map(({ s, b }) => (
        <BookRow
          key={b.id}
          s={s}
          b={b}
          download={tab === 2}
          press={() => (tab === 1 ? nav.detail(s) : nav.read(s, b))}
        />
      ))}
      {!rows[tab].length && (
        <Empty
          title={
            [
              'Henüz okumaya başlamadın',
              'Takip ettiğin seri yok',
              'İndirilen bölüm yok',
              'Henüz bölüm açmadın',
            ][tab]
          }
          icon={tab === 2 ? Download : LibraryBig}
          desc={
            [
              'İlk bölümünü açtığında burada kaldığın yeri göreceksin.',
              'Seri sayfasındaki yer imine dokunarak kitaplığına ekle.',
              'Seri sayfasında bölümün yanındaki indirme simgesine dokun.',
              'Jeton veya biletle açtığın bölümler burada görünür.',
            ][tab]
          }
          cta="Serileri keşfet"
          press={() => nav.route('explore')}
        />
      )}
    </ScrollView>
  );
}
export function DownloadButton({ b }: { b: Chapter }) {
  const { transfer, downloads } = useReader();
  const ready = downloads.includes(b.id);
  if (transfer?.id === b.id)
    return (
      <Pressable hitSlop={10} onPress={() => getDownload(b)} accessibilityLabel="İndirmeyi iptal et">
        <T color={C.accent} bold size={13}>
          %{Math.round(transfer.ratio * 100)} ×
        </T>
      </Pressable>
    );
  return (
    <IconBtn
      icon={ready ? CircleCheck : Download}
      color={ready ? C.accent : C.muted}
      label={ready ? 'İndirmeyi sil' : 'Bölümü indir'}
      size={21}
      press={() =>
        ready
          ? Alert.alert('İndirmeyi sil', 'Bu bölümün cihazdaki kopyası silinsin mi?', [
              { text: 'Vazgeç', style: 'cancel' },
              { text: 'Sil', style: 'destructive', onPress: () => deleteDownload(b.id) },
            ])
          : getDownload(b)
      }
    />
  );
}
export function Detail({ s, nav }: { s: Series; nav: Navigation }) {
  const edge = useSafeAreaInsets();
  const [more, setMore] = useState(false);
  const { data, downloads, transfer } = useReader();
  const discount = data.ozellik?.indirim ?? 0;
  const locked = s.bolumler.filter((b) => !b.izin.acik && (b.izin.fiyat ?? 0) > 0);
  const total = Math.ceil((locked.reduce((sum, b) => sum + (b.izin.fiyat ?? 0), 0) * (100 - discount)) / 100);
  const count = s.bolumler.filter((b) => b.izin.acik && !downloads.includes(b.id)).length;
  return (
    <View style={u.fill}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: edge.bottom + 35 }}
      >
        <View style={{ alignItems: 'center', paddingTop: edge.top + 30 }}>
          <Image source={art(s)} style={StyleSheet.absoluteFill} blurRadius={32} />
          <LinearGradient colors={['#100C1980', C.bg]} style={StyleSheet.absoluteFill} />
          <Cover s={s} width={154} />
          <T heavy size={25} style={{ textAlign: 'center', paddingHorizontal: 25, marginTop: 14 }}>
            {s.ad}
          </T>
          <T color={C.accent} bold size={13} style={{ marginTop: 7 }}>
            {s.turler.join('  ·  ')}
          </T>
          <T size={13} color={C.muted} style={{ marginTop: 7 }}>
            {s.yazar} • {s.yas}
            {s.gun !== null ? '   •   ' + days[s.gun] : ''}
          </T>
          <Countdown date={s.sonraki} />
        </View>
        <View style={{ marginHorizontal: 20, gap: 18, marginTop: 21 }}>
          <Actions s={s} nav={nav} />
          <Pressable disabled={!s.aciklama} onPress={() => setMore(!more)}>
            <T color="#D1CED9" style={{ lineHeight: 22 }}>
              {more ? s.aciklama : s.ozet}
            </T>
            {!!s.aciklama && (
              <T color={C.accent} size={13} bold style={{ marginTop: 6 }}>
                {more ? 'Daha az göster' : 'Devamını göster'}
              </T>
            )}
          </Pressable>
        </View>
        {data.hesap && discount > 0 && locked.length > 1 && (
          <View style={u.block}>
            <T bold>
              %{discount} indirim · Yayındaki {locked.length} kilitli bölüm
            </T>
            <Button
              label={total + ' jetonla tümünü aç'}
              press={() =>
                Alert.alert(
                  s.ad,
                  'Yayındaki ' +
                    locked.length +
                    ' bölüm için ' +
                    total +
                    ' jeton harcanacak. Gelecek bölümler dahil değil.',
                  [
                    { text: 'Vazgeç', style: 'cancel' },
                    {
                      text: 'Onayla',
                      onPress: () =>
                        void act(() =>
                          mutation('seri-ac', {
                            seri: s.id,
                            fiyat: total,
                            bolumler: locked.map((b) => b.id),
                          }),
                        ),
                    },
                  ],
                )
              }
            />
          </View>
        )}
        {data.ozellik?.sosyal && (
          <View style={u.block}>
            <T bold>{s.puan ? s.puan.ortalama + ' / 5 · ' + s.puan.adet + ' oy' : 'Bu seriyi puanla'}</T>
            <View style={[u.row, { flexWrap: 'wrap' }]}>
              {[1, 2, 3, 4, 5].map((puan) => (
                <Chip
                  key={puan}
                  active={s.puan?.benim === puan}
                  label={puan + ' ★'}
                  press={() =>
                    data.hesap ? act(() => mutation('puan', { seri: s.id, puan })) : nav.route('login')
                  }
                />
              ))}
            </View>
          </View>
        )}
        <Section title={'Bölümler  ·  ' + s.bolumler.length} />
        {s.bolumler.length > 1 && count > 0 && (
          <Button
            secondary
            icon={Download}
            style={{ marginHorizontal: 20, marginBottom: 18 }}
            disabled={!!transfer}
            label={
              transfer
                ? 'İndiriliyor · %' + Math.round(transfer.ratio * 100)
                : 'Açık bölümleri indir · ' + count
            }
            press={() =>
              Alert.alert('Toplu indirme', count + ' bölüm indirilecek. Mobil veri kullanılabilir.', [
                { text: 'Vazgeç' },
                { text: 'İndir', onPress: () => void downloadSeries(s) },
              ])
            }
          />
        )}
        {s.bolumler.map((b) => (
          <View key={b.id} style={[u.row, { paddingHorizontal: 20, marginBottom: 17 }]}>
            <Pressable onPress={() => nav.read(s, b)} style={[u.row, { flex: 1, gap: 14 }]}>
              {b.kucuk ? (
                <Image
                  source={{ uri: media(b.kucuk) }}
                  placeholder={art(s)}
                  style={[u.tile, { width: 55, height: 55 }]}
                />
              ) : (
                <Cover s={s} width={55} ratio={1} />
              )}
              <View style={{ gap: 4, flex: 1 }}>
                <T bold size={15} numberOfLines={1}>
                  Bölüm {b.no} · {b.ad}
                </T>
                <T size={12} color={b.izin.acik ? C.muted : C.gold}>
                  {complete(b)
                    ? 'Okundu'
                    : b.izin.acik
                      ? b.acildi
                        ? 'Açıldı'
                        : 'Ücretsiz'
                      : b.izin.tur === 'bekle'
                        ? 'Biletle aç'
                        : b.izin.fiyat + ' jeton'}
                </T>
                {!!b.en_fazla && <Bar ratio={b.en_fazla} />}
              </View>
            </Pressable>
            {b.izin.acik ? (
              <DownloadButton b={b} />
            ) : (
              <IconBtn icon={LockKeyhole} color={C.gold} label="Kilidi aç" press={() => nav.read(s, b)} />
            )}
          </View>
        ))}
      </ScrollView>
      <View
        pointerEvents="box-none"
        style={[
          u.row,
          {
            position: 'absolute',
            top: edge.top + 5,
            left: 14,
            right: 14,
            justifyContent: 'space-between',
          },
        ]}
      >
        <IconBtn label="Geri" icon={ArrowLeft} press={nav.back} bg="#110F1DC4" />
        <IconBtn
          label="Paylaş"
          icon={Share2}
          press={() => Share.share({ message: s.ad + ' https://vertales.com/seri/' + s.slug })}
          bg="#110F1DC4"
        />
      </View>
    </View>
  );
}
