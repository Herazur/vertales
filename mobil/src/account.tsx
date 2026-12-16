import { showAlert } from './alerts';
import { translate } from './language';
import { options, change, usePrefs } from './preferences';
import { Image } from 'expo-image';
import { avatarFile } from './avatar';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  TextInput,
  View,
  Share,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Bell,
  BookOpen,
  Bookmark,
  Check,
  ChevronRight,
  Clock3,
  Coins,
  Flame,
  Gift,
  Globe,
  Share2,
  Settings,
  LifeBuoy,
  LockKeyhole,
  LogOut,
  Shield,
  UserRound,
  type LucideIcon,
} from 'lucide-react-native';
import { Chip, Button, C, Head, Section, styles as u, T } from './ui';
import { currentSession, act, deleteAccount, login, logout, togglePush, useReader } from './store';
import { finished, stamps } from './model';
import { hasReminder, reminder } from './notifications';
import type { Identity } from './model';
import { IdentityButtons } from './identity';
import { RewardTest } from './RewardTest';
import { subscriptions } from './storeLinks';
import { Promo, MarketButtons } from './market';
import { request, origin } from './api';
import { Pull, type Navigation } from './catalog';

type Props = { nav: Navigation };
const open = (path: string) =>
  act(async () => {
    await Linking.openURL(origin + path);
  });
function Line({
  icon: Icon,
  title,
  press,
  detail,
  red = false,
}: {
  icon: LucideIcon;
  title: string;
  press: () => void;
  detail?: string;
  red?: boolean;
}) {
  return (
    <Pressable
      style={[u.row, { gap: 14, paddingHorizontal: 20, minHeight: 58 }]}
      onPress={press}
      accessibilityRole="button"
    >
      <Icon size={21} color={red ? '#F78D9F' : C.accent} />
      <T bold size={15} style={{ flex: 1 }} color={red ? '#F78D9F' : C.text}>
        {title}
      </T>
      {!!detail && <T color={C.muted}>{detail}</T>}
      <ChevronRight color={C.muted} size={18} />
    </Pressable>
  );
}
export function Login({ nav }: Props) {
  const [eposta, setEmail] = useState(''),
    [sifre, setPass] = useState('');
  const { busy, network, data } = useReader();
  const [signup, setSignup] = useState(false),
    [ad, setName] = useState(''),
    [terms, accept] = useState(false);
  const submit = (mode?: boolean) =>
    act(async () => {
      if (network === 'preview')
        throw Error('Mobil hesap hizmeti henüz etkin değil. Şimdilik misafir olarak okuyabilirsin.');
      if (await login(mode ?? (signup ? { eposta, sifre, ad, onay: terms } : { eposta, sifre }))) nav.back();
    });
  return (
    <KeyboardAvoidingView style={u.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <Head title={signup ? 'Yeni hesap' : 'Giriş yap'} back={nav.back} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 22, gap: 15 }}>
        <T size={27} heavy>
          Hikâyene devam et
        </T>
        <T color={C.muted} style={{ lineHeight: 22, marginBottom: 12 }}>
          Vertales hesabınla giriş yap. Kitaplığın, jetonların ve okuma konumun tüm cihazlarında yanında
          olsun.
        </T>
        {network === 'preview' && <T color={C.gold}>Bu önizlemede mobil hesap hizmeti henüz etkin değil.</T>}
        {signup && (
          <TextInput
            style={u.input}
            value={ad}
            onChangeText={setName}
            maxLength={40}
            placeholder={translate('Görünen ad', options().lang)}
            placeholderTextColor={C.muted}
          />
        )}
        <TextInput
          style={u.input}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          value={eposta}
          onChangeText={setEmail}
          autoComplete="email"
          placeholderTextColor={C.muted}
          placeholder={translate('E-posta adresi', options().lang)}
        />
        <TextInput
          style={u.input}
          value={sifre}
          onChangeText={setPass}
          autoComplete={signup ? 'new-password' : 'current-password'}
          secureTextEntry
          placeholderTextColor={C.muted}
          placeholder={translate(signup ? 'Şifre (en az 8 karakter)' : 'Şifre', options().lang)}
          onSubmitEditing={() => submit()}
        />
        {(signup || data.ozellik?.apple || data.ozellik?.google) && (
          <View style={{ gap: 10 }}>
            <View style={u.row}>
              <Switch
                accessibilityLabel="Kayıt onayı"
                value={terms}
                onValueChange={accept}
                trackColor={{ true: C.purple }}
              />
              <T style={{ flex: 1, lineHeight: 19 }} size={12}>
                Yeni hesap için 13 yaşından büyüğüm, koşulları kabul ediyorum ve aydınlatma metnini okudum.
              </T>
            </View>
            <View style={u.row}>
              <Pressable onPress={() => open('/sayfa/kosullar')}>
                <T color={C.accent}>Koşullar</T>
              </Pressable>
              <Pressable onPress={() => open('/mobil/gizlilik')}>
                <T color={C.accent}>Gizlilik ve KVKK</T>
              </Pressable>
            </View>
          </View>
        )}
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            void act(async () => {
              if (!data.ozellik?.eposta) {
                showAlert(
                  'Şifremi unuttum',
                  'Kayıtlı adresinden iletisim@vertales.com adresine yaz. Şifreni kimseyle paylaşma.',
                  [{ text: 'Kapat' }, { text: 'Destek', onPress: () => void open('/mobil/destek') }],
                );
                return;
              }
              await request('sifre-talebi', null, { eposta });
              showAlert(
                'Gelen kutunu kontrol et',
                'Bu adresle bir hesabın varsa yenileme bağlantısı e-postana gelir. Bağlantı bir saat geçerli.',
              );
            })
          }
        >
          <T color={C.accent} bold size={13} style={{ textAlign: 'right' }}>
            Şifremi unuttum
          </T>
        </Pressable>
        <Button
          label={busy ? 'Bağlanıyor…' : signup ? 'Hesap oluştur' : 'Giriş yap'}
          disabled={busy || !eposta.trim() || !sifre || (signup && (!terms || !ad.trim()))}
          press={() => submit()}
        />
        <IdentityButtons
          submit={async (proof) => {
            if (await login({ ...proof, onay: terms })) nav.back();
          }}
        />
        {Platform.OS === 'android' && (
          <Button
            label="Tarayıcıdan giriş yap"
            secondary
            disabled={busy}
            icon={Globe}
            press={() => submit(false)}
          />
        )}
        <Pressable
          disabled={busy}
          onPress={() => (data.ozellik?.kayit ? setSignup(!signup) : submit(true))}
          style={{ padding: 12 }}
        >
          <T bold color={C.accent} style={{ textAlign: 'center' }}>
            {signup ? 'Zaten hesabım var' : 'Yeni hesap oluştur'}
          </T>
        </Pressable>
        <T size={12} color={C.muted} style={{ textAlign: 'center', lineHeight: 19 }}>
          Misafir kitaplığı bu cihazda ayrı saklanır.
        </T>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
function Rewards() {
  const { data } = useReader();
  const a = data.hesap,
    target = a?.hedef ?? 5,
    n = stamps(a?.damga ?? 0, target);
  return (
    <View style={u.block}>
      <View style={u.row}>
        <Gift color={C.accent} size={21} />
        <T bold size={17} style={{ flex: 1 }}>
          Günlük ödül
        </T>
        <T color={C.gold} bold>
          {target} damgada +1 jeton
        </T>
      </View>
      <View style={[u.row, { justifyContent: 'space-between', marginVertical: 4 }]}>
        {Array.from({ length: target }, (_, i) => (
          <View
            key={i}
            style={[
              u.center,
              { backgroundColor: i < n ? C.purple : '#2C2938', borderRadius: 14, height: 48, flex: 1 },
            ]}
          >
            {i < n ? (
              <Check color="white" size={21} />
            ) : i === target - 1 ? (
              <Coins color={C.gold} size={21} />
            ) : (
              <T bold color={C.muted}>
                {i + 1}
              </T>
            )}
          </View>
        ))}
      </View>
      <T size={13} color={C.muted} style={{ lineHeight: 20 }}>
        {n === target
          ? 'Tebrikler! Jetonun hesabına eklendi. Yarın yeni bir tur başlıyor.'
          : 'Giriş yaptığın her gün bir damga kazan. Her ' + target + ' damgada hesabına 1 jeton eklenir.'}
      </T>
    </View>
  );
}
export function Profile({ nav }: Props) {
  const { data, follows, network,cloud,detailPending } = useReader(),
    a = data.hesap;
  const auth = currentSession(),
    avatar = auth ? avatarFile(auth) : null;
  const stats = [
    [a?.bolum ?? finished(data.katalog), 'Bölüm'],
    [a?.takip.length ?? follows.length, 'Takip'],
    [a?.rekor ?? 0, 'Günlük rekor'],
  ];
  const exit = () =>
    showAlert('Çıkış yap', 'Bu hesaba ait indirilen bölümler cihazdan kaldırılacak.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Çıkış yap', style: 'destructive', onPress: () => act(logout) },
    ]);
  return (
    <ScrollView refreshControl={<Pull />} contentContainerStyle={{ paddingBottom: 28 }}>
      <Head title="Profil" />
      {detailPending&&<View style={u.block}><T>Okur verilerinin eşitlenmesi bekleniyor. Yenilemek için aşağı çek.</T></View>}
      {a && (
        <View style={{ marginHorizontal: 20, marginBottom: 10 }}>
          <Button
            label={a.profil ? '@' + a.profil.rumuz + ' · Profili düzenle' : 'Okur profilimi düzenle'}
            press={() => router.push('/profile-editor')}
          />
        </View>
      )}
      <View style={{ marginHorizontal: 20, marginBottom: 15 }}>
        <Button label="Okuma günlüğü ve bildirimler" secondary press={() => router.push('/journey')} />
      </View>
      <View style={[u.row, { marginHorizontal: 20, gap: 14 }]}>
        <View style={[u.center, { width: 54, height: 54, borderRadius: 28, backgroundColor: '#34254F' }]}>
          {cloud?.avatar?(cloud.avatar.startsWith('data:')?<Image source={cloud.avatar} style={{width:54,height:54,borderRadius:27}}/>:<T size={26}>{cloud.avatar}</T>):avatar?.exists ? (
            <Image
              source={avatar.uri}
              cachePolicy="none"
              style={{ width: 54, height: 54, borderRadius: 27 }}
            />
          ) : (
            <UserRound size={27} color={C.accent} />
          )}
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <T heavy size={18} numberOfLines={1}>
            {a?.ad ?? 'Misafir okur'}
          </T>
          <T size={12} color={C.muted}>
            {!a
              ? 'Bu cihazdaki kitaplık'
              : network === 'offline'
                ? 'Çevrimdışı · Son kayıt'
                : 'Vertales hesabın'}
          </T>
        </View>
        {!a && <Button label="Giriş yap" press={() => nav.route('login')} style={{ minHeight: 42 }} />}
      </View>
      <Section title="Okuma istatistikleri" />
      <LinearGradient
        colors={['#492486', '#271D43']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[u.block, { marginBottom: 16, gap: 17 }]}
      >
        <View style={u.row}>
          <Flame color="#FFD496" size={24} />
          <T heavy size={19}>
            {a ? a.seri + ' gün üst üste' : 'Okuma geçmişin'}
          </T>
        </View>
        <View style={[u.row, { justifyContent: 'space-between' }]}>
          {stats.slice(0, a ? 3 : 2).map(([v, t]) => (
            <View key={t} style={{ flex: 1, gap: 3 }}>
              <T heavy size={26}>
                {v}
              </T>
              <T size={12} color="#D8CEE9">
                {t}
              </T>
            </View>
          ))}
        </View>
        <T size={12} color="#E6DDF6">
          {a
            ? a.bugun
              ? 'Bugünkü okuma hedefine ulaştın.'
              : 'Bir bölümün %95’ini okuyarak bugünü tamamla.'
            : 'Okuma serini takip etmek için giriş yap.'}
        </T>
      </LinearGradient>
      <Rewards />
      {a && (
        <>
          <Section title="Rozetlerim" />
          <View style={u.block}>
            {(
              [
                ['İlk sayfa', a.bolum, 1],
                ['Üç gün üst üste', a.rekor, 3],
                ['Sıkı okur', a.bolum, 5],
                ['Tam hafta', a.rekor, 7],
              ] as const
            ).map(([name, n, target]) => (
              <View style={u.row} key={name}>
                <Gift size={18} color={n >= target ? C.gold : C.muted} />
                <T bold style={{ flex: 1 }}>
                  {name}
                </T>
                <T color={n >= target ? C.gold : C.muted}>{n >= target ? 'Kazanıldı' : n + ' / ' + target}</T>
              </View>
            ))}
          </View>
          {a.kod && (
            <View style={[u.block, { marginTop: 14 }]}>
              <T bold size={16}>
                Arkadaşını davet et
              </T>
              <T color={C.muted} style={{ lineHeight: 21 }}>
                Arkadaşın bağlantından kaydolup iki ayrı günde iki farklı bölüm bitirdiğinde 5 jeton
                kazanırsın.
              </T>
              <T size={12} color={C.accent}>
                {a.davet} tamamlandı · {a.bekleyen} bekliyor
              </T>
              <Button
                secondary
                label="Davet bağlantısını paylaş"
                icon={Share2}
                press={() =>
                  act(async () => {
                    await Share.share({ message: origin + '/davet/' + a.kod });
                  })
                }
              />
            </View>
          )}
        </>
      )}
      <View style={{ marginTop: 14 }}>
        <Line
          title="Jeton cüzdanı"
          detail={a ? a.jeton + ' jeton' : ''}
          icon={Coins}
          press={() => nav.route('wallet')}
        />
        <Line title="Bildirimler" icon={Bell} press={() => nav.route('notifications')} />
        <Line title="Kitaplığım" icon={Bookmark} press={() => nav.route('library')} />
        <Line title="Okuma ve depolama" icon={Settings} press={() => nav.route('settings')} />
        <Line title="Destek" icon={LifeBuoy} press={() => open('/mobil/destek')} />
        <Line title="Gizlilik ve KVKK" icon={Shield} press={() => open('/mobil/gizlilik')} />
        <Line title="Kullanım koşulları" icon={BookOpen} press={() => open('/sayfa/kosullar')} />
        {a && (
          <>
            <Line title="Hesabı yönet" icon={UserRound} press={() => open('/hesap')} />
            <Line title="Hesabımı sil" red icon={LockKeyhole} press={() => nav.route('delete')} />
            <Line title="Çıkış yap" red icon={LogOut} press={exit} />
          </>
        )}
      </View>
    </ScrollView>
  );
}
const reasons: Record<string, string> = {
  satin_alma: 'Jeton yükleme',
  bonus: 'Hediye',
  iade: 'İade',
  kilit: 'Bölüm açma',
  duzeltme: 'Düzeltme',
};
export function DeleteAccount({ nav }: Props) {
  const [password, setPassword] = useState('');
  const { busy, data } = useReader();
  const warning = 'Hesabını silmek App Store veya Google Play aboneliğini iptal etmez. Ücret alınmasını durdurmak için aboneliğini satın aldığın mağazadan iptal et.';
  const confirm = (proof: string | Identity = password) =>
    showAlert('Hesabın kalıcı olarak silinecek', [warning, 'Bu işlem geri alınamaz. Devam etmek istiyor musun?']
      .map((text) => translate(text, options().lang)).join('\n\n'), [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Hesabı sil',
        style: 'destructive',
        onPress: () =>
          act(async () => {
            await deleteAccount(proof);
            nav.route('home');
          }),
      },
    ]);
  return (
    <ScrollView keyboardShouldPersistTaps="handled">
      <Head title="Hesabımı sil" back={nav.back} />
      <View style={{ padding: 20, gap: 18 }}>
        <T bold size={18}>{data.hesap?.ad}</T>
        <T style={{ lineHeight: 23 }}>
          Vertales hesabın tüm cihazlarda silinecek. Okuma geçmişini, takiplerini, yorumlarını ve kalan jetonlarını kaybedeceksin.
        </T>
        <T bold color={C.gold}>{warning}</T>
        <View style={[u.row, { flexWrap: 'wrap' }]}>
          {(['ios', 'android'] as const).map((store) => (
            <Button
              key={store}
              secondary
              label={store === 'ios' ? 'App Store abonelikleri' : 'Google Play abonelikleri'}
              press={() => act(async () => { await Linking.openURL(subscriptions[store]); })}
            />
          ))}
        </View>
        <TextInput
          style={u.input}
          autoComplete="current-password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder={translate('Hesap şifren', options().lang)}
          placeholderTextColor={C.muted}
        />
        <Button
          label="Hesabı kalıcı olarak sil"
          disabled={busy || !password}
          press={() => confirm()}
          style={{ backgroundColor: '#A82F4C' }}
        />
        <IdentityButtons deleting submit={async (proof) => confirm(proof)} />
        <Pressable onPress={() => open('/hesap#sifre')}>
          <T color={C.accent}>Şifren yoksa önce hesabında şifre belirle.</T>
        </Pressable>
      </View>
    </ScrollView>
  );
}
export function Wallet({ nav }: Props) {
  const { data } = useReader(),
    a = data.hesap;
  return (
    <ScrollView refreshControl={<Pull />} contentContainerStyle={{ paddingBottom: 50 }}>
      <Head title="Jeton cüzdanı" back={nav.back} />
      <RewardTest />
      <LinearGradient colors={['#382564', '#25193C']} style={[u.block, { marginBottom: 17 }]}>
        <T color="#D8CEE9">Ortak bakiye</T>
        <View style={u.row}>
          <Coins size={30} color={C.gold} />
          <T heavy size={32}>
            {a?.jeton ?? 0} jeton
          </T>
        </View>
        <T color="#E5DDF9" style={{ lineHeight: 21 }}>
          Jetonlarınla erken erişimdeki bölümleri açabilirsin.
        </T>
        {!a && <Button label="Giriş yap" press={() => nav.route('login')} />}
      </LinearGradient>
      <Rewards />
      {a && (
        <>
          {a.magaza?.sistemler.includes(Platform.OS) && <MarketButtons market={a.magaza} />}
          {data.ozellik?.promo && <Promo />}
          <Section title="Son hareketler" />
          {!a.hareket.length && (
            <T color={C.muted} style={{ paddingHorizontal: 20 }}>
              Henüz işlem yok.
            </T>
          )}
          {a.hareket.map((h, i) => (
            <View key={i} style={[u.row, { paddingHorizontal: 20, paddingVertical: 12 }]}>
              <View style={{ flex: 1, gap: 4 }}>
                <T bold>{reasons[h.neden] || 'Hesap hareketi'}</T>
                <T size={12} color={C.muted}>
                  {new Date(h.olusturma).toLocaleDateString('tr-TR')}
                </T>
              </View>
              <T color={h.miktar > 0 ? C.gold : C.text} bold>
                {h.miktar > 0 ? '+' : ''}
                {h.miktar}
              </T>
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}
export function Notifications({ nav }: Props) {
  const { data, busy } = useReader(),
    a = data.hesap;
  const { hour } = usePrefs();
  const [daily, setDaily] = useState(false);
  useEffect(() => {
    void hasReminder()
      .then(setDaily)
      .catch(() => {});
  }, []);
  const row = (
    Icon: LucideIcon,
    title: string,
    desc: string,
    value: boolean,
    change: (v: boolean) => Promise<void>,
  ) => (
    <View style={[u.block, { marginBottom: 15 }]}>
      <View style={u.row}>
        <Icon size={21} color={C.accent} />
        <T bold size={16} style={{ flex: 1 }}>
          {title}
        </T>
        <Switch
          accessibilityLabel={title}
          value={value}
          disabled={busy}
          thumbColor="#FFFFFF"
          trackColor={{ true: C.purple }}
          onValueChange={(v) => act(() => change(v))}
        />
      </View>
      <T color={C.muted} style={{ lineHeight: 21 }}>
        {desc}
      </T>
    </View>
  );
  return (
    <ScrollView>
      <Head title="Bildirimler" back={nav.back} />
      {row(Clock3, 'Günlük hatırlatıcı', 'Her gün ' + hour + '.00’te okumayı hatırlat.', daily, async (v) => {
        await reminder(v, hour);
        setDaily(v);
      })}
      <View style={[u.row, { marginHorizontal: 20, marginBottom: 20, flexWrap: 'wrap' }]}>
        {[9, 13, 18, 20, 22].map((h) => (
          <Chip
            key={h}
            active={h === hour}
            label={String(h).padStart(2, '0') + '.00'}
            press={() =>
              act(async () => {
                if (daily) await reminder(true, h);
                change({ hour: h });
              })
            }
          />
        ))}
      </View>
      {row(
        Bell,
        'Yeni bölümler',
        'Takip ettiğin serilerde erken erişim ve ücretsiz yayın başladığında haber al.',
        !!a?.bildirim,
        async (v) => {
          if (!a) return nav.route('login');
          await togglePush(v); // Yalnızca bu oturumun cihazı
        },
      )}
    </ScrollView>
  );
}
