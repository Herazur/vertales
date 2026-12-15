import { translate } from '../language';
import { options } from '../preferences';
import React, { useState, useEffect } from 'react';
import { ScrollView, View, TextInput, Alert, Switch } from 'react-native';
import { Redirect } from 'expo-router';
import { ProfileStyle } from '../profile-style';
import { Button, Section, T, C, Chip, Head, styles as u } from '../ui';
import { useNav } from '../navigation';
import { useReader, act, currentSession, mutation, showError } from '../store';
import { request } from '../api';
type Public = { rumuz: string; liste: number[] };
export default function ProfileEditor() {
  const nav = useNav(),
    { data, busy } = useReader(),
    owner = currentSession(),
    p = data.hesap?.profil;
  const [rumuz, name] = useState(p?.rumuz ?? '');
  const [list, select] = useState<number[]>(p?.liste ?? []);
  const [share, publish] = useState(!!p?.liste.length);
  const [all, set] = useState<Public[]>([]);
  useEffect(() => {
    if (!owner || !data.ozellik?.sosyal) return;
    let live = true;
    void request<{ listeler: Public[] }>('listeler', owner)
      .then((v) => {
        if (live) set(v.listeler);
      })
      .catch(showError);
    return () => {
      live = false;
    };
  }, [owner, data]);
  if (!owner || !data.hesap) return <Redirect href="/login" />;
  return (
    <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 40 }}>
      <Head title="Okur profilim" back={nav.back} />
      <ProfileStyle owner={owner} name={data.hesap.ad} key={owner.scope} />
      {data.ozellik?.sosyal && (
        <>
          <View style={u.block}>
            <T bold>Kullanıcı adı ve okuma listem</T>
            <TextInput
              accessibilityLabel="Kullanıcı adı"
              placeholder={translate('Kullanıcı adı', options().lang)}
              style={u.input}
              placeholderTextColor={C.muted}
              autoCapitalize="none"
              maxLength={20}
              value={rumuz}
              onChangeText={name}
            />
            <T color={C.muted}>
              Kullanıcı adın yorumlarda görünür. Paylaşırsan yalnızca seçtiğin seriler diğer okurlara
              gösterilir.
            </T>
            <View style={u.row}>
              <Switch accessibilityLabel="Listemi paylaş" value={share} onValueChange={publish} />
              <T>Listemi paylaş</T>
            </View>
            {share &&
              data.katalog.map((s) => (
                <Chip
                  key={s.id}
                  label={s.ad}
                  active={list.includes(s.id)}
                  press={() => select(list.includes(s.id) ? list.filter((x) => x !== s.id) : [...list, s.id])}
                />
              ))}
            <Button
              disabled={busy || !rumuz.length || (share && !list.length)}
              label="Profili kaydet"
              press={() =>
                act(async () => {
                  await mutation('profil', { rumuz, liste: share ? list : [] });
                  Alert.alert('Profil güncellendi');
                })
              }
            />
          </View>
          <Section title="Okurların listeleri" />
          {!all.length && (
            <View style={u.block}>
              <T>Henüz paylaşılan liste yok.</T>
            </View>
          )}
          {all.map((user) => (
            <View key={user.rumuz} style={u.block}>
              <T bold>@{user.rumuz}</T>
              {data.katalog
                .filter((s) => user.liste.includes(s.id))
                .map((s) => (
                  <Button secondary key={s.id} label={s.ad} press={() => nav.detail(s)} />
                ))}
              {p?.rumuz !== user.rumuz && (
                <Button
                  secondary
                  label="Okuru engelle"
                  press={() => act(() => mutation('liste-engelle', { rumuz: user.rumuz }))}
                />
              )}
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}
