import { translate } from '../language';
import { options } from '../preferences';
import React, { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams, Redirect } from 'expo-router';
import {
  Alert,
  Pressable,
  ScrollView,
  View,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Switch,
} from 'react-native';
import { Heart } from 'lucide-react-native';
import { useNav } from '../navigation';
import { request } from '../api';
import { act, currentSession, showError, useReader } from '../store';
import { Button, C, Head, Section, styles as u, T } from '../ui';
import { Portrait } from '../profile-style';
type Thread = {
  begeni: number;
  begendi: number;
  yorumlar: {
    karakter?: string;
    cerceve?: string;
    unvan?: string;
    yanit?: number;
    spoiler?: number;
    kalp?: number;
    sevdim?: number;
    id: number;
    metin: string;
    benim: number;
    ad: string;
    olusturma: number;
  }[];
};
export default function Community() {
  const nav = useNav(),
    bolum = Number(useLocalSearchParams<{ b: string }>().b);
  const { data, busy } = useReader(),
    [thread, set] = useState<Thread>(),
    [metin, type] = useState(''),
    [onay, agree] = useState(false);
  const scroll = React.useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [spoiler, hide] = useState(false),
    [reply, setReply] = useState<number>(),
    [opened, reveal] = useState<number[]>([]);
  const b = data.katalog.flatMap((s) => s.bolumler).find((x) => x.id === bolum);
  const load = useCallback(
    async () => set(await request<Thread>('topluluk?spoiler=1&id=' + bolum, currentSession())),
    [bolum],
  );
  useEffect(() => {
    let alive = true;
    if (data.hesap && b?.izin.acik)
      void request<Thread>('topluluk?spoiler=1&id=' + bolum, currentSession())
        .then((result) => {
          if (alive) set(result);
        })
        .catch(showError);
    return () => {
      alive = false;
    };
  }, [bolum, data.hesap, b?.izin.acik]);
  if (!data.hesap) return <Redirect href="/login" />;
  if (!b?.izin.acik) return <Redirect href="/" />;
  const send = (path: string, body: object) =>
    act(async () => {
      await request(path, currentSession(), { bolum, ...body });
      if (path === 'yorum') {
        type('');
        hide(false);
        setReply(undefined);
        Alert.alert('Yorum alındı', 'Editör onayından sonra yayımlanacak.');
      }
      await load();
    });
  return (
    <KeyboardAvoidingView style={u.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 44 }}
      >
        <Head title={'Bölüm ' + b.no + ' · Okur köşesi'} back={nav.back} />
        {!thread ? (
          <View style={u.block}>
            <Button secondary label="Yenile" press={() => void load().catch(showError)} />
          </View>
        ) : (
          <>
            <View style={u.block}>
              <Button
                label={(thread.begendi ? 'Beğendin' : 'Beğen') + '  ·  ' + thread.begeni}
                icon={Heart}
                secondary={!thread.begendi}
                disabled={busy}
                press={() => send('begen', { begen: !thread.begendi })}
              />
              {data.ozellik?.yorum && (
                <>
                  {!!reply && (
                    <Button
                      secondary
                      label={'#' + reply + ' yanıtından vazgeç'}
                      press={() => setReply(undefined)}
                    />
                  )}
                  <View style={u.row}>
                    <Switch accessibilityLabel="Sürprizbozan" value={spoiler} onValueChange={hide} />
                    <T>Sürprizbozan içeriyor</T>
                  </View>
                  <TextInput
                    style={[u.input, { height: 88, textAlignVertical: 'top', paddingTop: 12 }]}
                    multiline
                    maxLength={500}
                    placeholder={translate('Bölüm hakkında ne düşünüyorsun?', options().lang)}
                    placeholderTextColor={C.muted}
                    value={metin}
                    onChangeText={type}
                  />
                  <View style={u.row}>
                    <Switch
                      accessibilityLabel="Yorum kurallarını kabul et"
                      value={onay}
                      onValueChange={agree}
                    />
                    <T color={C.muted} size={12} style={{ flex: 1, lineHeight: 18 }}>
                      Hakaret, taciz, nefret söylemi, kişisel bilgi ve reklam paylaşmayacağımı kabul ediyorum.
                    </T>
                  </View>
                  <Button
                    secondary
                    label="Yorumu gönder"
                    disabled={busy || !onay || !metin.trim()}
                    press={() => send('yorum', { metin, onay, spoiler, yanit: reply })}
                  />
                </>
              )}
            </View>
            <Section title={'Yorumlar · ' + thread.yorumlar.length} />
            {thread.yorumlar.map((y) => (
              <View key={y.id} style={[u.block, { marginBottom: 12 }]}>
                <View style={u.row}>
                  <Portrait name={y.ad.replace(/^@/, '')} size={44}
                    look={{ karakter: y.karakter || '', cerceve: y.cerceve || '', avatar: '' }} />
                  <View style={{ flex: 1 }}>
                    <T bold color={C.accent}>
                      #{y.id} {y.ad} {y.yanit ? '↳ #' + y.yanit : ''} ·{' '}
                      {new Date(y.olusturma).toLocaleDateString('tr-TR')}
                    </T>
                    {!!y.unvan && <T bold size={12} color={C.gold}>✦ {y.unvan}</T>}
                  </View>
                </View>
                {y.spoiler && !opened.includes(y.id) ? (
                  <Button label="Sürprizbozanı göster" secondary press={() => reveal([...opened, y.id])} />
                ) : (
                  <T style={{ lineHeight: 21 }}>{y.metin}</T>
                )}
                {data.ozellik?.sosyal && (
                  <View style={u.row}>
                    <Button
                      secondary={!y.sevdim}
                      icon={Heart}
                      label={String(y.kalp ?? 0)}
                      press={() => send('yorum-begen', { yorum: y.id, begen: !y.sevdim })}
                    />
                    <Button
                      secondary
                      label="Yanıtla"
                      press={() => {
                        setReply(y.id);
                        scroll.current?.scrollTo({ y: 0 });
                      }}
                    />
                  </View>
                )}
                <View style={u.row}>
                  {(y.benim
                    ? [['yorum-sil', 'Sil']]
                    : [
                        ['sikayet', 'Bildir'],
                        ['engelle', 'Yazarı engelle'],
                      ]
                  ).map(([path, label]) => (
                    <Pressable
                      key={path}
                      style={{ paddingVertical: 8 }}
                      onPress={() =>
                        Alert.alert(
                          label,
                          path === 'engelle'
                            ? 'Bu yazarın yorumlarını görmeyeceksin.'
                            : path === 'sikayet'
                              ? 'Yorum gizlenecek ve incelemeye gönderilecek.'
                              : 'Yorumun silinecek.',
                          [{ text: 'Vazgeç' }, { text: label, onPress: () => send(path, { yorum: y.id }) }],
                        )
                      }
                    >
                      <T size={13} bold color={C.muted}>
                        {label}
                      </T>
                    </Pressable>
                  ))}
                </View>
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
