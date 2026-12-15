import { Zoom } from './Zoom';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { openBrowserAsync } from 'expo-web-browser';
import {
  Bookmark,
  BookmarkCheck,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  RefreshCw,
  Play,
  Pause,
  MessageCircle,
  Share2,
} from 'lucide-react-native';
import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { metric, usePrefs } from './preferences';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { layout, progressAt, sceneCardPath, type Book, type Page } from './model';
import { translate } from './language';
import {
  countReading,
  saveMark,
  useReader,
  currentSession,
  pages as loadPages,
  record,
  refresh,
} from './store';
import { headers, media, origin } from './api';
import { fileFor } from './downloads';
import { Bar, Button, C, Empty, IconBtn, styles as u, T } from './ui';
import { DownloadButton, type Navigation } from './catalog';

const Panel = memo(function Panel({
  item,
  local,
  id,
  index,
  height,
  tap,
}: {
  item: Page;
  local: boolean;
  id: number;
  index: number;
  height: number;
  tap: () => void;
}) {
  const [failed, setFailed] = useState(false),
    [attempt, setAttempt] = useState(0);
  const source = useMemo(
    () =>
      local
        ? { uri: fileFor(currentSession(), id, index).uri }
        : { uri: media(item.anahtar), headers: headers(currentSession()) },
    [item, local, id, index],
  );
  return (
    <Pressable onPress={tap} style={[u.center, { height, backgroundColor: '#131219' }]}>
      {failed ? (
        <Button
          icon={RefreshCw}
          secondary
          label="Görseli yeniden yükle"
          press={() => {
            setAttempt((n) => n + 1);
            setFailed(false);
          }}
        />
      ) : (
        <Image
          key={attempt}
          accessibilityLabel={'Görsel ' + (index + 1)}
          onError={() => setFailed(true)}
          style={StyleSheet.absoluteFill}
          contentFit="fill"
          transition={0}
          cachePolicy="memory"
          recyclingKey={item.anahtar}
          source={source}
        />
      )}
    </Pressable>
  );
});
type Props = Book & { nav: Navigation; at?: number };
type Loaded = { pages: Page[]; local: boolean };
export function Reader({ s, b, nav, at }: Props) {
  const [value, setValue] = useState<Loaded>(),
    [retry, setRetry] = useState(0),
    [error, setError] = useState('');
  const [size, setSize] = useState({ width: 0, height: 0 });
  // Bölüm kimliği değiştiğinde Reader yeniden kurulur. Konum güncellemeleri ağ isteğini tekrarlamamalı.
  const [chapter] = useState(b);
  const edge = useSafeAreaInsets();
  useEffect(() => {
    let active = true;
    const clock = Date.now();
    loadPages(chapter)
      .then((v) => {
        if (active) {
          if (Date.now() - clock > 1800) metric('yavas_bolum');
          setValue(v);
          metric('bolum');
        }
      })
      .catch((e) => {
        if (active) {
          setError(e.message);
          metric('baglanti_hatasi');
        }
      });
    return () => {
      active = false;
    };
  }, [chapter, retry]);
  return (
    <View style={[u.fill, u.center]} onLayout={(e) => setSize(e.nativeEvent.layout)}>
      {value && size.width > 0 ? (
        <Strip {...{ s, b, nav, at, ...size, width: Math.min(850, size.width), ...value }} />
      ) : (
        <>
          <View style={{ position: 'absolute', top: edge.top + 10, left: 10 }}>
            <IconBtn icon={ArrowLeft} press={nav.back} label="Geri" />
          </View>
          {error ? (
            <Empty
              icon={BookOpen}
              title="Bölüm açılamadı"
              desc={error}
              cta="Tekrar dene"
              press={() => {
                setError('');
                setRetry((n) => n + 1);
              }}
            />
          ) : (
            <ActivityIndicator color={C.accent} />
          )}
        </>
      )}
    </View>
  );
}
function Strip({
  s,
  b: first,
  at,
  nav,
  width,
  height,
  pages: firstPages,
  local: firstLocal,
}: Props & Loaded & { width: number; height: number }) {
  const edge = useSafeAreaInsets();
  const { marks } = useReader();
  const { continuous, awake, lang } = usePrefs();
  const [zoomed, zoom] = useState(false);
  const [segments, append] = useState(() => [{ id: first.id, pages: firstPages, local: firstLocal }]);
  const [current, select] = useState(0);
  const active = useRef(0),
    pixel = useRef(0);
  const b = s.bolumler.find((x) => x.id === segments[current].id) ?? first,
    local = segments[current].local;
  const tail = s.bolumler.find((x) => x.id === segments[segments.length - 1].id) ?? b;
  const after = s.bolumler.find((x) => x.no > tail.no);
  const pages = useMemo(
    () => segments.flatMap((part, k) => part.pages.map((p, i) => ({ ...p, k, i }))),
    [segments],
  );
  const list = useRef<FlatList<(typeof pages)[number]>>(null);
  const { rows, total } = useMemo(() => layout(pages, width), [pages, width]);
  const spans = useMemo(() => segments.map((part) => layout(part.pages, width).total), [segments, width]);
  const offsets = useMemo(() => spans.map((_, i) => spans.slice(0, i).reduce((n, v) => n + v, 0)), [spans]);
  const [near, preload] = useState(false);
  useEffect(() => {
    if (!near || !continuous || !after?.izin.acik) return;
    let live = true;
    const owner = currentSession();
    void loadPages(after)
      .then((part) => {
        if (!live || owner !== currentSession()) return;
        preload(false);
        append((old) => (old.some((x) => x.id === after.id) ? old : [...old, { ...part, id: after.id }]));
      })
      .catch(() => {
        /* Footer retains manual retry */
      });
    return () => {
      live = false;
    };
  }, [near, continuous, after]);
  useFocusEffect(
    React.useCallback(() => {
      if (!awake) return;
      const tag = 'reader-' + first.id;
      void activateKeepAwakeAsync(tag).catch(() => {});
      return () => {
        void deactivateKeepAwake(tag).catch(() => {});
      };
    }, [awake, first.id]),
  );
  const [auto, play] = useState(false);
  const { speed, tone } = usePrefs();
  const [visible, setVisible] = useState(true);
  const [start] = useState(() => at ?? ((b.konum ?? 0) >= 0.95 ? 0 : (b.konum ?? 0)));
  const [ratio, setRatio] = useState(start);
  const position = useRef(start),
    lastWrite = useRef(0),
    moved = useRef(false),
    dirty = useRef(false);
  const tap = React.useCallback(() => setVisible((v) => !v), []);
  const initial = useRef(false);
  const target = Math.round(start * Math.max(0, spans[0] - height));
  const markOffset = ratio * Math.max(0, spans[current] - height);
  const panel = Math.max(
    0,
    rows.findIndex(
      (r) => r.offset + r.length > offsets[current] + markOffset + Math.min(height / 3, spans[current] / 2),
    ),
  );
  const mark = { series: s.id, chapter: b.id, panel: pages[panel]?.i ?? 0, position: ratio };
  const card = sceneCardPath(b, segments[current].pages, mark.panel);
  const shareCard = async () => {
    if (!card) return;
    play(false);
    try {
      await openBrowserAsync(origin + card);
    } catch {
      Alert.alert(translate('Sahne kartı açılamadı', lang));
    }
  };
  const pinned = marks.some((m) => m.chapter === b.id && Math.abs(m.position-mark.position)<.002);
  const comments = () => {
    play(false);
    router.push(currentSession() ? { pathname: '/community', params: { b: b.id } } : '/login');
  };
  useFocusEffect(React.useCallback(() => () => play(false), []));
  useEffect(() => {
    if (!auto) return;
    moved.current = true;
    let offset = pixel.current || target,
      last = Date.now(),
      frame: number;
    const step = () => {
      const now = Date.now();
      offset += (speed * Math.min(90, now - last)) / 1000;
      last = now;
      list.current?.scrollToOffset({ offset, animated: false });
      if (offset >= total - height) {
        play(false);
        setVisible(true);
        return;
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [auto, speed, total, height, target]);
  const previous = s.bolumler.find((x) => x.no === b.no - 1),
    next = s.bolumler.find((x) => x.no > b.no);
  const reading = useRef(first.id);
  const activity = useRef(0);
  useFocusEffect(
    React.useCallback(() => {
      let previous = Date.now();
      activity.current = previous;
      const sub = AppState.addEventListener('change', () => {
        previous = Date.now();
        activity.current = previous;
      });
      const timer = setInterval(() => {
        const now = Date.now(),
          elapsed = Math.floor((now - previous) / 1000);
        if (
          AppState.currentState === 'active' &&
          now - activity.current < 90000 &&
          elapsed > 0 &&
          elapsed <= 15
        )
          countReading(reading.current, elapsed);
        previous = now;
      }, 10000);
      return () => {
        clearInterval(timer);
        sub.remove();
      };
    }, []),
  );
  useEffect(() => {
    const hide = setTimeout(() => setVisible(false), 2400);
    const flush = () => {
      if (dirty.current) {
        record(reading.current, position.current);
        dirty.current = false;
      }
      void refresh();
    };
    const listener = AppState.addEventListener('change', (v) => {
      if (v !== 'active') {
        play(false);
        flush();
      }
    });
    return () => {
      clearTimeout(hide);
      listener.remove();
      flush();
    };
  }, []);
  return (
    <View style={{ width, height }}>
      <StatusBar hidden={!visible} style="light" />
      <Zoom width={width} height={height} zoomed={zoomed} change={zoom}>
        <FlatList
          scrollEnabled={!zoomed}
          onEndReachedThreshold={2.5}
          onEndReached={() => preload(true)}
          ref={list}
          data={pages}
          keyExtractor={(p) => p.anahtar}
          getItemLayout={(_, i) => rows[i]}
          initialNumToRender={4}
          windowSize={5}
          maxToRenderPerBatch={4}
          updateCellsBatchingPeriod={24}
          initialScrollIndex={
            target
              ? Math.max(
                  0,
                  rows.findIndex((row) => row.offset + row.length > target),
                )
              : undefined
          }
          onContentSizeChange={() => {
            if (!initial.current && target) {
              initial.current = true;
              requestAnimationFrame(() => list.current?.scrollToOffset({ offset: target, animated: false }));
            }
          }}
          renderItem={({ item, index }) => (
            <Panel
              {...{ item, tap }}
              index={item.i}
              local={segments[item.k].local}
              id={segments[item.k].id}
              height={rows[index].length}
            />
          )}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={65}
          onScrollBeginDrag={() => {
            play(false);
            moved.current = true;
            setVisible(false);
          }}
          onScroll={(e) => {
            activity.current = Date.now();
            const y = (pixel.current = Math.max(0, e.nativeEvent.contentOffset.y));
            if (!moved.current) return;
            let k = 0;
            while (k + 1 < segments.length && y + height * 0.35 >= offsets[k + 1]) k++;
            if (active.current !== k) {
              record(reading.current, k > active.current ? 1 : position.current);
              reading.current = segments[k].id;
              active.current = k;
              select(k);
              metric('bolum');
              lastWrite.current = 0;
            }
            const value = progressAt(y - offsets[k], spans[k], height);
            setRatio(value);
            position.current = value;
            dirty.current = true;
            if (Date.now() - lastWrite.current > 1300 || (value >= 0.95 && ratio < 0.95)) {
              record(reading.current, value);
              lastWrite.current = Date.now();
              dirty.current = false;
            }
          }}
          ListFooterComponent={
            <View
              style={[
                u.center,
                { paddingHorizontal: 26, paddingTop: 36, paddingBottom: edge.bottom + 105, gap: 18 },
              ]}
            >
              <T size={22} heavy>
                Bölüm {tail.no} bitti
              </T>
              <Button secondary icon={MessageCircle} label="Beğen ve yorum yap" press={comments} />
              <T color={C.muted} style={{ textAlign: 'center' }}>
                {after ? 'Sırada · ' + after.ad : 'Yayındaki son bölüme geldin.'}
              </T>
              <Button
                icon={after ? ArrowRight : BookOpen}
                label={after ? 'Sıradaki bölümü oku' : 'Seriye dön'}
                press={() => (after ? nav.read(s, after) : nav.detail(s))}
                style={{ width: '100%' }}
              />
            </View>
          }
        />
      </Zoom>
      {tone > 0 && (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: tone === 1 ? '#FF901321' : '#06102857' }]}
        />
      )}
      {visible && (
        <>
          <View
            style={[
              u.row,
              {
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                paddingTop: edge.top + 6,
                paddingHorizontal: 9,
                paddingBottom: 10,
                backgroundColor: '#0A0912ED',
              },
            ]}
          >
            <IconBtn icon={ArrowLeft} label="Okuyucudan çık" press={nav.back} />
            <Pressable onPress={() => nav.detail(s)} style={{ flex: 1 }}>
              <T bold size={15} numberOfLines={1}>
                {s.ad}
              </T>
              <T size={12} color={C.muted} numberOfLines={1}>
                Bölüm {b.no} · {b.ad}
              </T>
            </Pressable>
            <IconBtn icon={MessageCircle} label="Okur köşesi" press={comments} />
            <IconBtn
              icon={auto ? Pause : Play}
              label={auto ? 'Kaydırmayı durdur' : 'Otomatik kaydır'}
              press={() => {
                play(!auto);
                if (!auto) setVisible(false);
              }}
            />
            {local ? (
              <CircleCheck color={C.accent} style={{ marginRight: 10 }} size={22} />
            ) : (
              <DownloadButton b={b} />
            )}
          </View>
          <View
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              paddingBottom: edge.bottom + 6,
              backgroundColor: '#0A0912F2',
            }}
          >
            <Bar ratio={ratio} />
            <View
              style={{
                position: 'absolute',
                right: 8,
                bottom: edge.bottom + 64,
                flexDirection: 'row',
                backgroundColor: C.panel,
                borderRadius: 24,
              }}
            >
              {card && <IconBtn icon={Share2} label="Sahne kartı oluştur" press={shareCard} />}
              <IconBtn
                icon={pinned ? BookmarkCheck : Bookmark}
                label={pinned ? 'Sahneyi kaldır' : 'Sahneyi kaydet'}
                press={() => saveMark(mark)}
              />
            </View>
            <View style={[u.row, { paddingHorizontal: 12, paddingTop: 5, justifyContent: 'space-between' }]}>
              {previous ? (
                <IconBtn icon={ChevronLeft} label="Önceki bölüm" press={() => nav.read(s, previous)} />
              ) : (
                <View style={{ width: 43 }} />
              )}
              <T size={13} bold>
                {local ? 'Çevrimdışı  ·  ' : ''}Bölüm {b.no} / %{Math.round(ratio * 100)}
              </T>
              {next ? (
                <IconBtn icon={ChevronRight} label="Sonraki bölüm" press={() => nav.read(s, next)} />
              ) : (
                <View style={{ width: 43 }} />
              )}
            </View>
          </View>
        </>
      )}
    </View>
  );
}
