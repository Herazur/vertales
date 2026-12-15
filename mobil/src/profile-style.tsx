import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import * as Picker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File } from 'expo-file-system';
import { origin } from './api';
import { avatarFile, clearAvatar } from './avatar';
import { Button, C, Chip, styles as u, T } from './ui';
import { useReader, currentSession, mutation, act } from './store';
import type { Session } from './model';
import type { Remote } from './sync';

type Look = { karakter: string; cerceve: string; avatar: string };
const base = origin + '/profil/v1/';
const looks = (cloud?: Remote): Look => ({
  karakter: cloud?.ayar.karakter || '',
  cerceve: cloud?.ayar.cerceve || '',
  avatar: cloud?.avatar || '',
});

export function Portrait({ look, name, size, local }: {
  look: Look; name: string; size: number; local?: string;
}) {
  const d = size * 0.8;
  const { karakter, cerceve, avatar } = look;
  const photo = avatar.startsWith('data:image/jpeg;') ? avatar : !avatar ? local : undefined;
  const src = karakter ? base + karakter + '.webp' : photo;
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
      {!!cerceve && <Image source={base + cerceve + '.svg'} contentFit="contain"
        style={{ position: 'absolute', width: size, height: size }} />}
    </View>
  );
}

export function AccountPortrait({ owner, name, cloud }: { owner: Session; name: string; cloud?: Remote }) {
  const file = avatarFile(owner);
  return <Portrait look={looks(cloud)} name={name} size={64} local={file.exists ? file.uri : undefined} />;
}

export function ProfileStyle({ owner, name }: { owner: Session; name: string }) {
  const { busy, cloud } = useReader();
  const [tab, setTab] = useState(0);
  const [draft, setDraft] = useState<Look>();
  const [removeLocal, setRemoveLocal] = useState(false);
  const [done, setDone] = useState(false);
  const saved = looks(cloud);
  const look = draft ?? saved;
  const file = avatarFile(owner);
  const local = file.exists && !removeLocal ? file.uri : undefined;
  const catalog = cloud?.stiller || [];
  const characters = catalog.flatMap(s => s.karakterler.map(k => ({ ...k, seri: s.seri })));
  const frames = [{ id: '', ad: 'Çerçevesiz', seri: '' }, ...catalog];
  const character = characters.find(k => k.id === look.karakter);
  const frame = frames.find(f => f.id === look.cerceve);
  const photo = look.avatar.startsWith('data:') || (!look.avatar && !!local);
  const changed = look.karakter !== saved.karakter || look.cerceve !== saved.cerceve ||
    look.avatar !== saved.avatar || removeLocal;
  const choose = (change: Partial<Look>, remove = false) => {
    setDraft({ ...look, ...change });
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
    if (currentSession() !== owner) return;
    const changePhoto = removeLocal || saved.avatar !== look.avatar;
    await mutation('avatar', {
      karakter: look.karakter, cerceve: look.cerceve,
      ...(changePhoto ? { avatar: look.avatar } : {}),
    });
    if (currentSession() !== owner) return;
    if (changePhoto) clearAvatar(owner);
    setDraft(undefined);
    setRemoveLocal(false);
    setDone(true);
  });
  const page = catalog.length ? tab : 2;
  return (
    <View style={u.block}>
      <View style={[u.row, { backgroundColor: '#291E43', borderRadius: 16, padding: 10 }]}>
        <Portrait look={look} size={100} name={name} local={local} />
        <View style={{ flex: 1, gap: 5 }}>
          <T heavy size={17}>{character?.ad || (photo ? 'Fotoğrafım' : look.avatar || name)}</T>
          <T color={C.accent} bold>{frame?.ad}</T>
          <T color={C.muted} size={12}>Avatarını yalnızca sen görürsün.</T>
        </View>
      </View>
      {!!catalog.length && (
        <View style={[u.row, { gap: 4, flexWrap: 'wrap' }]}>
          {['Karakterler', 'Çerçeveler', 'Kişisel'].map((label, i) => (
            <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: page === i }}
              onPress={() => setTab(i)} style={[u.center, { flexGrow: 1, minHeight: 44,
                borderBottomColor: page === i ? C.accent : C.line, borderBottomWidth: 2 }]}>
              <T size={13} bold color={page === i ? C.text : C.muted}>{label}</T>
            </Pressable>
          ))}
        </View>
      )}
      {page < 2 ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {(page === 0 ? characters : frames).map(k => {
              const active = page === 0 ? look.karakter === k.id : look.cerceve === k.id;
              return (
                <Pressable key={k.id} accessibilityRole="button" disabled={busy}
                  accessibilityLabel={[k.ad, k.seri].filter(Boolean).join(' · ')}
                  accessibilityState={{ selected: active }}
                  onPress={() => page === 0 ? choose({ karakter: k.id, avatar: saved.avatar })
                    : choose({ cerceve: k.id }, removeLocal)}
                  style={[u.center, { width: '31%', minWidth: 70, paddingVertical: 6, borderRadius: 14,
                    borderColor: active ? C.accent : C.line, borderWidth: 1, backgroundColor: active ? '#352650' : C.bg }]}>
                  <Portrait name={name} size={70} local={local}
                    look={page === 0 ? { karakter: k.id, cerceve: '', avatar: '' } : { ...look, cerceve: k.id }} />
                  <T size={11} bold style={{ textAlign: 'center' }}>{k.ad}</T>
                </Pressable>
              );
            })}
          </View>
          <T color={C.muted} size={12}>{(page === 0 ? character : frame)?.seri || 'Bir görünüm seçerek önizle.'}</T>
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
      {done && <T color={C.accent}>Görünüm kaydedildi.</T>}
      <Button label="Görünümü kaydet" disabled={busy || !changed} press={save} />
      {changed && <Button label="Vazgeç" disabled={busy} secondary press={() => {
        setDraft(undefined);
        setRemoveLocal(false);
      }} />}
    </View>
  );
}
