import React, { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { Image } from 'expo-image';
import * as Picker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File } from 'expo-file-system';
import { origin } from './api';
import { avatarFile, clearAvatar } from './avatar';
import { Button, C, Chip, styles as u, T } from './ui';
import { useReader, currentSession, mutation, act } from './store';
import type { Session } from './model';
import type { Remote, Collection, Prize } from './sync';
import { useNav } from './navigation';
import { LockKeyhole } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming, Easing, cancelAnimation, useReducedMotion } from 'react-native-reanimated';

type Look = { karakter: string; cerceve: string; avatar: string; yorumStili?: boolean };
const base = origin + '/profil/v1/';
const looks = (cloud?: Remote): Look => ({
  karakter: cloud?.ayar.karakter || '',
  cerceve: cloud?.ayar.cerceve || '',
  avatar: cloud?.avatar || '',
  yorumStili: cloud?.ayar.yorumStili ?? !(cloud?.ayar.karakter || cloud?.ayar.cerceve),
});

function Sparkles({ size }: { size: number }) {
  const angle = useSharedValue(0);
  const reduced = useReducedMotion();
  React.useEffect(() => {
    if (!reduced) angle.set(withRepeat(withTiming(360, { duration: 6000, easing: Easing.linear }), -1));
    return () => cancelAnimation(angle);
  }, [angle, reduced]);
  const motion = useAnimatedStyle(() => ({ transform: [{ rotate: angle.get() + 'deg' }] }));
  return (
    <Animated.View pointerEvents="none" style={[motion, { position: 'absolute', width: size, height: size }]}>
      <Svg width={size} height={size} viewBox="0 0 128 128">
        {[0, 180].map(deg => (
          <Path key={deg} transform={`rotate(${deg} 64 64)`} fill="#ffdc80"
            d="M42 12 Q72 -2 98 17 L100 12 L101 18 L107 21 L100 22 L98 28 L96 22 Q74 4 42 12Z" />
        ))}
      </Svg>
    </Animated.View>
  );
}

function asset(id: string, frame = false) {
  const key = id.replace(/^final-/, '');
  if (key.startsWith('seri-')) return origin + '/profil/seri/' + key;
  if (['leylak', 'deniz'].includes(key)) return origin + '/profil/v2/' + key + '.svg';
  return base + key + (frame ? '.svg' : '.webp');
}

export function Portrait({ look, name, size, local }: {
  look: Look; name: string; size: number; local?: string;
}) {
  const d = size * 0.8;
  const { karakter, cerceve, avatar } = look;
  const photo = avatar.startsWith('data:image/jpeg;') ? avatar : !avatar ? local : undefined;
  const src = karakter ? asset(karakter) : photo;
  return (
    <View style={[u.center, { width: size, height: size }]}>
      <View style={[u.center, { width: d, height: d, borderRadius: d / 2, backgroundColor: '#493369', overflow: 'hidden' }]}>
        {src ? (
          <Image source={src} cachePolicy={karakter ? 'memory-disk' : 'none'}
            style={{ width: d, height: d }} contentFit="cover" />
        ) : (
          <T size={Math.round(d * 0.44)} heavy>{avatar || name.charAt(0).toLocaleUpperCase('tr')}</T>
        )}
      </View>
      {cerceve.startsWith('final-') && <Sparkles size={size} />}
      {!!cerceve && <Image source={asset(cerceve, true)} contentFit="contain"
        style={{ position: 'absolute', width: size, height: size }} />}
    </View>
  );
}

export function AccountPortrait({ owner, name, cloud }: { owner: Session; name: string; cloud?: Remote }) {
  const file = avatarFile(owner);
  return <Portrait look={looks(cloud)} name={name} size={64} local={file.exists ? file.uri : undefined} />;
}

export function ProfileStyle({ owner, name }: { owner: Session; name: string }) {
  const { busy, cloud, data } = useReader();
  const nav = useNav();
  const [tab, setTab] = useState(0);
  const [draft, setDraft] = useState<Look>();
  const [removeLocal, setRemoveLocal] = useState(false);
  const [done, setDone] = useState(false);
  const saved = looks(cloud);
  const [preview, setPreview] = useState<Partial<Look>>();
  const look = { ...(draft ?? saved), ...preview };
  const file = avatarFile(owner);
  const local = file.exists && !removeLocal ? file.uri : undefined;
  const catalog = (cloud?.stiller || []).filter(s => !!s.final);
  type Item = Prize & { book?: Collection };
  const characters: Item[] = catalog.flatMap(s => s.karakterler.map(k => ({ ...k, book: s })));
  const frames: Item[] = [{ id: '', ad: 'Çerçevesiz', acik: true }, ...(cloud?.temeller || []),
    ...catalog.map(s => ({ ...s, book: s }))];
  const finals: Item[] = catalog.map(s => ({ ...s.final, book: s }));
  const character = characters.find(k => k.id === look.karakter);
  const frame = [...frames, ...finals].find(f => f.id === look.cerceve);
  const prizes = [...characters, ...frames.filter(k => k.book), ...finals];
  const page = catalog.length ? tab : 3;
  const items = [characters, frames, finals][page];
  const selected = items?.find(k => k.id === (page === 0 ? look.karakter : look.cerceve));
  const book = selected?.book;
  const series = data.katalog.find(s => s.id === book?.seriId);
  const next = series?.bolumler.find(b => b.no === book?.siradaki);
  const photo = look.avatar.startsWith('data:') || (!look.avatar && !!local);
  const changed = look.karakter !== saved.karakter || look.cerceve !== saved.cerceve ||
    look.avatar !== saved.avatar || look.yorumStili !== saved.yorumStili || removeLocal;
  const choose = (change: Partial<Look>, remove = false) => {
    setPreview(undefined);
    setDraft({ ...(draft ?? saved), ...change });
    setRemoveLocal(remove);
    setDone(false);
  };
  const pick = () => act(async () => {
    const result = await Picker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8,
    });
    if (result.canceled || currentSession() !== owner) return;
    const img = await ImageManipulator.manipulate(result.assets[0].uri)
      .resize({ width: 96, height: 96 }).renderAsync();
    const temp = new File((await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 })).uri);
    try {
      const avatar = 'data:image/jpeg;base64,' + await temp.base64();
      if (currentSession() === owner) choose({ avatar, karakter: '' });
    } finally {
      temp.delete();
    }
  });
  const save = () => act(async () => {
    if (currentSession() !== owner || preview) return;
    const changePhoto = removeLocal || saved.avatar !== look.avatar;
    await mutation('avatar', {
      karakter: look.karakter, cerceve: look.cerceve, yorumStili: look.yorumStili,
      ...(changePhoto ? { avatar: look.avatar } : {}),
    });
    if (currentSession() !== owner) return;
    if (changePhoto) clearAvatar(owner);
    setDraft(undefined);
    setRemoveLocal(false);
    setDone(true);
  });

  return (
    <View style={u.block}>
      {!!prizes.length && <T bold>Profil koleksiyonum · {prizes.filter(p => p.acik).length} / {prizes.length} ödül</T>}
      <View style={[u.row, { backgroundColor: '#291E43', borderRadius: 16, padding: 10 }]}>
        <Portrait look={look} size={100} name={name} local={local} />
        <View style={{ flex: 1, gap: 5 }}>
          <T heavy size={17}>{character?.ad || (photo ? 'Fotoğrafım' : look.avatar || name)}</T>
          <T color={C.accent} bold>{frame?.ad}</T>
          {!!frame?.unvan && <T color={C.gold} bold size={12}>✦ {frame.unvan}</T>}
          {!!preview && <T color={C.gold} size={12}>Kilitli görünüm · Önizleme</T>}
        </View>
      </View>
      {!!catalog.length && (
        <View style={[u.row, { gap: 4, flexWrap: 'wrap' }]}>
          {['Karakterler', 'Çerçeveler', 'Final', 'Kişisel'].map((label, i) => (
            <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: page === i }}
              onPress={() => { setPreview(undefined); setTab(i); }} style={[u.center, { flexGrow: 1, minHeight: 44,
                borderBottomColor: page === i ? C.accent : C.line, borderBottomWidth: 2 }]}>
              <T size={13} bold color={page === i ? C.text : C.muted}>{label}</T>
            </Pressable>
          ))}
        </View>
      )}
      {page < 3 ? (
        <>
          <View style={{ gap: 7 }}>
            <T bold>{book?.seri || (page === 2 ? 'Final ödülleri' : 'Kilitli ödüllere dokunarak ilerlemeni gör.')}</T>
            {!!book && (
              <>
                <View style={u.row}>
                  <View style={{ flex: 1, height: 6, borderRadius: 6, backgroundColor: C.line }}>
                    <View style={{ width: `${100 * book.okunan / book.toplam}%`, height: 6, borderRadius: 6, backgroundColor: C.accent }} />
                  </View>
                  <T size={12}>{book.okunan} / {book.toplam}</T>
                </View>
                <T color={C.muted} size={13}>{selected?.acik ? 'Koleksiyonunda' : selected?.kosul}</T>
                {!!series && !!next && <Button secondary label={book.okunan ? 'Okumaya devam et' : 'Okumaya başla'}
                  disabled={busy} press={() => nav.read(series, next)} />}
              </>
            )}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {items.map(k => {
              const active = page === 0 ? look.karakter === k.id : look.cerceve === k.id;
              return (
                <Pressable key={k.id} accessibilityRole="button" disabled={busy}
                  accessibilityLabel={[k.ad, k.book?.seri, !k.acik && 'Kilitli'].filter(Boolean).join(' · ')}
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    const update = page === 0 ? { karakter: k.id, avatar: saved.avatar } : { cerceve: k.id };
                    if (k.acik) choose(update, page === 0 ? false : removeLocal);
                    else { setPreview(update); setDone(false); }
                  }}
                  style={[u.center, { width: '31%', minWidth: 70, paddingVertical: 6, borderRadius: 14,
                    borderColor: active ? C.accent : C.line, borderWidth: 1, backgroundColor: active ? '#352650' : C.bg }]}>
                  <View style={{ opacity: k.acik || active ? 1 : .55 }}>
                  <Portrait name={name} size={70} local={local}
                    look={page === 0 ? { karakter: k.id, cerceve: '', avatar: '' } : { ...look, cerceve: k.id }} />
                  </View>
                  {!k.acik && <View style={{ position: 'absolute', right: 3, top: 3, borderRadius: 10, padding: 3, backgroundColor: C.panel }}>
                    <LockKeyhole size={13} color={C.text} />
                  </View>}
                  <T size={11} bold style={{ textAlign: 'center' }}>{k.ad}</T>
                </Pressable>
              );
            })}
          </View>

        </>
      ) : (
        <>
          {(!!saved.avatar || file.exists) &&
            <Button label="Kayıtlı görselimi kullan" disabled={busy} secondary press={() => choose({ karakter: '', avatar: saved.avatar })} />}
          <Button label="Fotoğraf seç" disabled={busy} press={pick} />
          <View style={[u.row, { flexWrap: 'wrap' }]}>
            {['🌙', '🌊', '🦊', '🌿', '🐈', '🪐'].map(s => (
              <Chip key={s} active={!look.karakter && s === look.avatar} label={s}
                press={() => { if (!busy) choose({ avatar: s, karakter: '' }); }} />
            ))}
          </View>
          <Button secondary label="Görseli kaldır ve baş harfimi kullan" disabled={busy}
            press={() => choose({ avatar: '', karakter: '' }, file.exists)} />
          <T color={C.muted} size={12}>Yeni fotoğraf veya simge kaydedersen eski fotoğrafın kaldırılır.</T>
        </>
      )}
      {!!preview && <Button label="Önizlemeyi kapat" secondary press={() => setPreview(undefined)} />}
      <View style={u.row}>
        <Switch disabled={busy || !!preview} accessibilityLabel="Yorumlarda göster" value={look.yorumStili}
          onValueChange={yorumStili => choose({ yorumStili }, removeLocal)} />
        <View style={{ flex: 1 }}>
          <T bold size={13}>Karakterimi ve çerçevemi yorumlarda göster</T>
          <T size={12} color={C.muted}>Kişisel fotoğrafın ve simgen gizli kalır.</T>
        </View>
      </View>
      {done && <T color={C.accent}>Görünüm kaydedildi.</T>}
      <Button label="Görünümü kaydet" disabled={busy || !changed || !!preview} press={save} />
      {changed && !preview && <Button label="Vazgeç" disabled={busy} secondary press={() => {
        setDraft(undefined);
        setRemoveLocal(false);
      }} />}
    </View>
  );
}
