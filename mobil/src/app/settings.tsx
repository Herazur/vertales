import { showAlert } from '../alerts';
import React, { useState, useEffect } from 'react';
import { ScrollView, View, Switch } from 'react-native';
import { useNav } from '../navigation';
import { Button, Chip, C, Head, Section, styles as u, T } from '../ui';
import { changeReader, act, currentSession, removeAll, showError, useReader, clearHistory } from '../store';
import { storageBytes } from '../downloads';
import { change, usePrefs } from '../preferences';
import { request } from '../api';
type Blocked = { id: number; ad: string };
export default function Settings() {
  const nav = useNav();
  const { data, downloads, transfer, waiting } = useReader(),
    a = data.hesap;
  const prefs = usePrefs();
  const [devices,setDevices]=useState<{benim:number;etiket:string|null;kanal:string|null;olusturma:number}[]>([]);
  const sessions=async(kapat?:string)=>{
    const owner=currentSession();if(!owner)return;
    const r=await request<{oturumlar:typeof devices}>('oturumlar',owner,{kapat});
    if(owner===currentSession())setDevices(r.oturumlar);
  };
  const [blocked, set] = useState<Blocked[]>([]);
  const [bytes, size] = useState(0);
  useEffect(() => {
    const handle = requestAnimationFrame(() => size(storageBytes(currentSession())));
    return () => cancelAnimationFrame(handle);
  }, [downloads, transfer?.id, a?.id]);
  useEffect(() => {
    let active = true;
    if (a)
      void request<{ engeller: Blocked[] }>('engeller', currentSession())
        .then((v) => {
          if (active) set(v.engeller);
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [a]);
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
      <Head title="Okuma ve depolama" back={nav.back} />
      <View style={u.block}>
        <T bold>Dil / Language</T>
        <View style={u.row}>
          <Chip active={prefs.lang === 'tr'} label="Türkçe" press={() => change({ lang: 'tr' })} />
          <Chip active={prefs.lang === 'en'} label="English" press={() => change({ lang: 'en' })} />
        </View>
        <Button secondary label="Tanıtımı yeniden göster" press={() => change({ intro: false })} />
      </View>
      <View style={u.block}>
        {(
          [
            ['wifi', 'Yalnızca Wi-Fi ile indir'],
            ['continuous', 'Açık bölümleri art arda oku'],
            ['awake', 'Okurken ekranı açık tut'],
          ] as const
        ).map(([key, label]) => (
          <View style={u.row} key={key}>
            <T style={u.fill}>{label}</T>
            <Switch
              accessibilityLabel={label}
              value={prefs[key]}
              onValueChange={(v) => key==='continuous'?changeReader({continuous:v}):change({ [key]: v })}
              trackColor={{ true: C.purple }}
            />
          </View>
        ))}
        <T size={12} color={C.muted}>
          Duraklatılan indirmeyi aynı bölümden sürdür. Okurken iki parmakla veya çift dokunarak yakınlaştır.
        </T>
      </View>
      <View style={u.block}>
        <T bold size={17}>
          Okuyucu teması
        </T>
        <View style={u.row}>
          {['Doğal', 'Sıcak', 'Gece'].map((label, tone) => (
            <Chip key={tone} active={prefs.tone === tone} press={() => changeReader({ tone })} label={label} />
          ))}
        </View>
        <T bold size={17}>
          Otomatik kaydırma
        </T>
        <View style={u.row}>
          {[24, 42, 72].map((speed, i) => (
            <Chip
              key={speed}
              active={prefs.speed === speed}
              press={() => changeReader({ speed })}
              label={['Yavaş', 'Orta', 'Hızlı'][i]}
            />
          ))}
        </View>
        <T color={C.muted} size={13}>
          Okuyucuda oynat simgesine dokun. Elle kaydırdığında otomatik okuma durur.
        </T>
        <View style={u.row}>
          <T style={{ flex: 1 }}>Okumalarıma göre öner</T>
          <Switch
            accessibilityLabel="Kişisel öneriler"
            value={prefs.suggest}
            onValueChange={(suggest) => change({ suggest })}
          />
        </View>
      </View>
      {a&&data.ozellik?.esitle&&<View style={u.block}>
        <Button secondary label="Açık oturumları göster" press={()=>act(()=>sessions())}/>
        {devices.map(x=><T key={x.etiket||String(x.olusturma)}>{x.kanal||'Önceki oturum'} · {new Date(x.olusturma).toLocaleDateString('tr-TR')}{x.benim?' · Bu cihaz':''}</T>)}
        {devices.length>1&&<Button secondary label="Diğer cihazlardan çıkış yap" press={()=>showAlert('Diğer tüm oturumlar kapatılsın mı?',undefined,[{text:'Vazgeç'},{text:'Kapat',onPress:()=>act(()=>sessions('diger'))}])}/>}
      </View>}
      <Section title="Cihazdaki bölümler" />
      <View style={u.block}>
        {a&&<View style={u.row}><T style={u.fill}>Takip edilen yeni bölümleri Wi-Fi ile indir</T><Switch accessibilityLabel="Otomatik indirme" value={prefs.automatic} onValueChange={automatic=>change({automatic})}/></View>}
        <T>{prefs.lang === 'en'
          ? `Download limit · Queued chapters: ${waiting.length}`
          : `İndirme sınırı · Sırada ${waiting.length} bölüm`}</T>
        <View style={[u.row,{flexWrap:'wrap'}]}>{[256,512,1024,2048].map(limit=><Chip key={limit} label={limit+' MB'} active={prefs.limit===limit} press={()=>change({limit})}/>)}</View>
      </View>
      <View style={u.block}>
        <T bold>
          {downloads.length} bölüm · {(bytes / 1048576).toFixed(1)} MB
        </T>
        <Button
          secondary
          label="İndirilenleri kaldır"
          disabled={(!downloads.length && !bytes) || !!transfer}
          press={() =>
            showAlert(
              'İndirilenleri kaldır',
              'Cihazdaki bu hesaba ait tüm bölümler silinecek. Okuma konumların korunacak.',
              [{ text: 'Vazgeç' }, { text: 'Kaldır', style: 'destructive', onPress: removeAll }],
            )
          }
        />
        <Button
          secondary
          label="Okuma geçmişini temizle"
          press={() =>
            showAlert(
              'Geçmişi temizle',
              prefs.lang === 'en'
                ? `Clear reading positions ${a ? 'on your account' : 'on this device'}? Rewards and statistics will be kept.`
                : (a ? 'Hesabındaki' : 'Cihazdaki') +
                  ' tüm kayıtlı okuma konumları silinecek. Kazanılmış ödüller ve istatistikler korunacak.',
              [
                { text: 'Vazgeç' },
                { text: 'Temizle', style: 'destructive', onPress: () => act(() => clearHistory()) },
              ],
            )
          }
        />
      </View>
      {a && blocked.length > 0 && (
        <>
          <Section title="Engellenenler" />
          <View style={u.block}>
            {blocked.map((k) => (
              <Button
                secondary
                key={k.id}
                label={k.ad + ' · Engeli kaldır'}
                press={() =>
                  void request('engel-kaldir', currentSession(), { okur: k.id })
                    .then(() => set(blocked.filter((x) => x.id !== k.id)))
                    .catch(showError)
                }
              />
            ))}
          </View>
        </>
      )}
      <Section title="Gizlilik" />
      <View style={u.block}>
        <View style={u.row}>
          <T style={{ flex: 1 }}>Kullanım ve hata ölçümü</T>
          <Switch
            accessibilityLabel="Kullanım ve hata ölçümü"
            value={prefs.metrics}
            onValueChange={(metrics) => change({ metrics })}
          />
        </View>
        <T size={13} color={C.muted} style={{ lineHeight: 20 }}>
          İzin verirsen açılış, okuma, indirme ve hata sayılarını gün, işletim sistemi ve sürüme göre
          toplarız. Ölçümlere hesap, kitap adı veya cihaz kimliği eklenmez.
        </T>
      </View>
    </ScrollView>
  );
}
