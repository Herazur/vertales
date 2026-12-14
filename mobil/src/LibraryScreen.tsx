import React, { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Download, LibraryBig, LockKeyhole, Search, SlidersHorizontal, X } from 'lucide-react-native';
import { DownloadButton, Pull, type Navigation } from './catalog';
import { translate } from './language';
import {
  filterShelf, libraryShelves, type ReadingState, type Shelf, type ShelfItem, type ShelfOrder,
} from './model';
import { usePrefs } from './preferences';
import { act, clearHistory, saveMark, useReader } from './store';
import { Bar, C, Chip, Cover, Empty, Head, IconBtn, styles as u, T } from './ui';

const tabs: Record<Shelf, [string, string, string]> = {
  history: ['Geçmiş', 'Henüz okumaya başlamadın', 'İlk bölümünü açtığında burada kaldığın yeri göreceksin.'],
  following: ['Takip', 'Takip ettiğin seri yok', 'Seri sayfasındaki yer imine dokunarak kitaplığına ekle.'],
  downloads: ['İndirilenler', 'İndirilen bölüm yok', 'Seri sayfasında bölümün yanındaki indirme simgesine dokun.'],
  scenes: ['Sahneler', 'Kayıtlı sahne yok', 'Okuyucudaki yer imine dokunarak favori sahnelerini kaydet.'],
  unlocked: ['Açılanlar', 'Henüz bölüm açmadın', 'Jeton veya biletle açtığın bölümler burada görünür.'],
};
const tabKeys = Object.keys(tabs) as Shelf[];
const percent = (value: number) => '%' + Math.round(value * 100);

function LibraryRow({ item, tab, nav }: { item: ShelfItem; tab: Shelf; nav: Navigation }) {
  const { s, b, count, progress, state, scene } = item;
  const { lang } = usePrefs();
  const tr = (text: string) => translate(text, lang);
  const status = state === 'done' ? (count != null ? 'Güncel' : 'Okundu')
    : state === 'new' ? 'Başlanmadı' : b.guncelleme != null ? percent(b.en_fazla ?? 0) : 'Sıradaki';
  const open = () => {
    if (scene && b.izin.acik) {
      router.push({ pathname: '/reader', params: { s: s.id, b: b.id, at: scene.position } });
    } else {
      nav.read(s, b);
    }
  };
  const remove = () => Alert.alert(
    scene ? tr('Sahneyi kaldır') : tr('Geçmişten kaldır'),
    s.ad + '\n' + tr(scene ? 'Bu sahne favorilerinden kaldırılsın mı?' : 'Bu serideki okuma ilerlemen silinecek.'),
    [
      { text: tr('Vazgeç'), style: 'cancel' },
      { text: tr('Kaldır'), style: 'destructive', onPress: () => {
        if (scene) saveMark(scene);
        else void act(() => clearHistory(s.id));
      } },
    ],
  );

  return (
    <View style={[u.row, styles.card]}>
      <Pressable accessibilityRole="button" accessibilityLabel={s.ad + ' · ' + tr('Seri sayfası')}
        onPress={() => nav.detail(s)}>
        <Cover s={s} width={68} />
      </Pressable>
      <Pressable accessibilityRole="button" onPress={open} style={{ flex: 1, gap: 6 }}>
        <T bold size={15} numberOfLines={2}>{s.ad}</T>
        <View style={[u.row, { gap: 4 }]}>
          {!b.izin.acik && <LockKeyhole color={C.gold} size={13} />}
          <T color={C.muted} size={12} numberOfLines={1} style={{ flex: 1 }}>
            Bölüm {b.no}{b.ad ? ' · ' + b.ad : ''}
          </T>
        </View>
        <View style={[u.row, { flexWrap: 'wrap', justifyContent: 'space-between', gap: 4 }]}>
          {count != null && <T size={12} color={C.muted}>{count}/{s.bolumler.length} {tr('bölüm')}</T>}
          <T size={12} bold color={C.accent}>{scene ? tr('Sahne') + ' · ' + percent(scene.position) : status}</T>
        </View>
        <Bar ratio={scene?.position ?? progress} />
      </Pressable>
      {tab === 'downloads' ? <DownloadButton b={b} /> : (tab === 'history' || scene) && (
        <IconBtn icon={X} color={C.muted} size={18} label={scene ? 'Sahneyi kaldır' : 'Geçmişten kaldır'} press={remove} />
      )}
    </View>
  );
}

export function LibraryScreen({ nav }: { nav: Navigation }) {
  const { data, downloads, follows, network, marks } = useReader();
  const { lang } = usePrefs();
  const tr = (text: string) => translate(text, lang);
  const [tab, setTab] = useState<Shelf>(network === 'offline' || data.servis?.bakim ? 'downloads' : 'history');
  const [query, setQuery] = useState('');
  const [state, setState] = useState<ReadingState | 'all'>('all');
  const [order, setOrder] = useState<ShelfOrder>('default');
  const [expanded, setExpanded] = useState(false);
  const favs = data.hesap?.takip ?? follows;
  const shelves = useMemo(() => libraryShelves(data.katalog, favs, downloads, marks),
    [data.katalog, favs, downloads, marks]);
  const rows = filterShelf(shelves[tab], query, state, order);
  const filtered = !!query.trim() || state !== 'all';
  const series = tab === 'history' || tab === 'following';
  const states = {
    all: 'Tümü', reading: 'Devam edenler', done: series ? 'Güncel' : 'Okundu', new: 'Başlanmadı',
  };
  const orders = {
    default: tab === 'history' ? 'Son okunan' : 'Varsayılan', title: 'Seri adı (A–Z)', published: 'Son yayın',
  };
  const reset = () => {
    setQuery('');
    setState('all');
    setOrder('default');
    setExpanded(false);
  };
  const clear = () => Alert.alert(
    tr('Tüm geçmişi temizle'),
    tr('Tüm serilerdeki okuma ilerlemen silinecek. Bölüm açma hakların ve ödüllerin korunacak.'),
    [
      { text: tr('Vazgeç'), style: 'cancel' },
      { text: tr('Temizle'), style: 'destructive', onPress: () => act(() => clearHistory()) },
    ],
  );

  return (
    <FlatList
      refreshControl={<Pull />}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: 28 }}
      data={rows}
      keyExtractor={({ b, scene }) => tab + '-' + b.id + '-' + (scene?.position ?? '')}
      renderItem={({ item }) => <LibraryRow item={item} tab={tab} nav={nav} />}
      ListHeaderComponent={
        <View style={{ gap: 12, marginBottom: 14 }}>
          <Head title="Kitaplığım" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
            {tabKeys.map((key) => (
              <Chip key={key} label={tr(tabs[key][0]) + ' · ' + shelves[key].length}
                active={key === tab} press={() => { setTab(key); reset(); }} />
            ))}
          </ScrollView>
          {!data.hesap && (
            <Pressable accessibilityRole="button" style={{ paddingHorizontal: 20 }} onPress={() => nav.route('login')}>
              <T size={13} color={C.accent} bold>Kitaplığını eşitlemek için giriş yap →</T>
            </Pressable>
          )}
          {shelves[tab].length > 0 && (
            <>
              <View style={[u.row, styles.search]}>
                <Search color={C.muted} size={19} />
                <TextInput
                  accessibilityLabel={tr('Kitaplıkta ara')}
                  placeholder={tr('Seri, tür veya yazar ara')}
                  placeholderTextColor={C.muted}
                  autoCorrect={false}
                  returnKeyType="search"
                  style={[u.input, { flex: 1, paddingHorizontal: 0, borderWidth: 0 }]}
                  value={query}
                  onChangeText={setQuery}
                />
                {!!query && <IconBtn icon={X} press={() => setQuery('')} label="Temizle" />}
                <IconBtn icon={SlidersHorizontal} label="Filtrele ve sırala" press={() => setExpanded(!expanded)}
                  color={expanded || filtered || order !== 'default' ? C.accent : C.muted} />
              </View>
              {expanded && (
                <View style={{ paddingHorizontal: 20, gap: 10 }}>
                  <T bold>Okuma durumu</T>
                  <View style={[u.row, { flexWrap: 'wrap', gap: 6 }]}>
                    {(Object.keys(states) as (keyof typeof states)[]).map((id) =>
                      id === 'new' && tab === 'history' ? null :
                        <Chip key={id} label={states[id]} active={id === state} press={() => setState(id)} />
                    )}
                  </View>
                  <T bold>Sıralama</T>
                  <View style={[u.row, { flexWrap: 'wrap', gap: 6 }]}>
                    {(Object.keys(orders) as ShelfOrder[]).map((id) => (
                      <Chip key={id} label={orders[id]} active={id === order} press={() => setOrder(id)} />
                    ))}
                  </View>
                </View>
              )}
              {(filtered || order !== 'default') && (
                <View style={[u.row, { paddingHorizontal: 20, justifyContent: 'space-between', flexWrap: 'wrap' }]}>
                  <T size={12} color={C.muted}>{rows.length} {tr('sonuç')} · {states[state]} · {orders[order]}</T>
                  <Pressable accessibilityRole="button" hitSlop={8} onPress={reset}>
                    <T size={13} bold color={C.accent}>Sıfırla</T>
                  </Pressable>
                </View>
              )}
            </>
          )}
        </View>
      }
      ListEmptyComponent={filtered ? (
        <Empty icon={Search} title="Eşleşme bulunamadı" desc="Başka bir arama veya okuma durumu dene."
          cta="Filtreleri temizle" press={reset} />
      ) : (
        <Empty icon={tab === 'downloads' ? Download : LibraryBig} title={tabs[tab][1]} desc={tabs[tab][2]}
          cta="Serileri keşfet" press={() => nav.route('explore')} />
      )}
      ListFooterComponent={tab === 'history' && rows.length > 0 && !filtered ? (
        <Pressable accessibilityRole="button" style={[u.center, { minHeight: 48 }]} onPress={clear}>
          <T size={13} color={C.muted}>Tüm geçmişi temizle</T>
        </Pressable>
      ) : undefined}
    />
  );
}

const styles = StyleSheet.create({
  search: { marginHorizontal: 20, borderRadius: 15, backgroundColor: C.panel, paddingLeft: 14, gap: 6 },
  card: {
    backgroundColor: C.panel, borderRadius: 16, marginHorizontal: 16, marginBottom: 10,
    paddingVertical: 12, paddingLeft: 12, paddingRight: 8,
  },
});
