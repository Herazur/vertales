import React, { useEffect, useState } from 'react';
import { ScrollView, View, Share } from 'react-native';
import { useNav } from '../navigation';
import { updateJournal, useReader, mutation,act } from '../store';
import { report, remaining } from '../activity';
import { Bar, Button, C, Chip, Head, Section, T, styles as u } from '../ui';
export function Countdown({ date }: { date?: number }) {
  const [now, set] = useState(() => Date.now());
  useEffect(() => {
    if (date) {
      const timer = setInterval(() => set(Date.now()), 30000);
      return () => clearInterval(timer);
    }
  }, [date]);
  if (!date || date <= now) return null;
  return <T color={C.gold}>Yeni bölüme {remaining(date, now)}</T>;
}
export default function Journey() {
  const nav = useNav(),
    { journal: j, data, follows,cloud,out } = useReader(),
    r = report(j);
  const tracked = data.hesap?.takip ?? follows;
  const feed = data.katalog
    .filter((s) => tracked.includes(s.id))
    .flatMap((s) => s.bolumler.map((b) => ({ s, b })))
    .sort((a, b) => b.b.yayin - a.b.yayin);
  const seenThrough = Math.max(j.seen, out.seen || 0);
  const unread = ({ b }: typeof feed[number]) => b.yayin > seenThrough && !cloud?.read.includes(b.id);
  return (
    <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 48 }}>
      <Head title="Okuma günlüğü" back={nav.back} />
      <View style={u.block}>
        <T size={22} heavy>
          Seviye {r.level} · {r.minutes} dk
        </T>
        <T color={C.muted}>{cloud?'Hesabındaki etkin okuma süren.':'Bu cihazda etkin okuma süren.'} Her 60 dakikada bir seviye kazanırsın.</T>
        <Bar ratio={(r.minutes % 60) / 60} />
        <Button secondary label="Haftamı paylaş" press={()=>void Share.share({message:'Vertales’te bu hafta '+r.week+' dakika okudum. https://vertales.com'})}/>
        {cloud&&<><T bold>Günlük hedef · {cloud.hedef} bölüm</T>
        <View style={[u.row,{flexWrap:'wrap'}]}>{[1,2,3,5,10].map(n=><Chip key={n} label={String(n)} active={cloud.hedef===n} press={()=>act(()=>mutation('hedef',{hedef:n}))}/>)}</View></>}
        <T bold>Bugün · {r.daily} dk</T>
        {r.goals.map(([name, ok]) => (
          <T key={name} color={ok ? C.gold : C.muted}>
            {ok ? '✓  ' : '○  '}
            {name}
          </T>
        ))}
      </View>
      {(['week', 'month'] as const).map((key) => (
        <View style={u.block} key={key}>
          <T bold size={17}>
            {key === 'week' ? 'Haftalık' : 'Aylık'} hedef · {r[key]} / {j[key]} dk
          </T>
          <Bar ratio={Math.min(1, r[key] / j[key])} />
          <View style={[u.row, { flexWrap: 'wrap' }]}>
            {(key === 'week' ? [30, 60, 120, 240] : [120, 240, 480, 960]).map((n) => (
              <Chip
                key={n}
                label={n + ' dk'}
                active={n === j[key]}
                press={() => updateJournal({ [key]: n })}
              />
            ))}
          </View>
          {key === 'week' && (
            <T color={C.muted}>
              Geçen hafta {r.previous} dk. Bu hafta {Math.abs(r.week - r.previous)} dk{' '}
              {r.week >= r.previous ? 'fazla' : 'az'} okudun.
            </T>
          )}
        </View>
      ))}
      <View style={u.block}>
        <T bold>Rozetlerim</T>
        {r.badges.map(([name, ok]) => (
          <T key={name} color={ok ? C.gold : C.muted}>
            {ok ? '★  ' : '☆  '}
            {name}
          </T>
        ))}
      </View>
      <Section title="Bildirim merkezi" />
      <View style={u.block}>
        {!feed.length && <T>Bir seriyi takip ettiğinde yeni bölümleri burada görünür.</T>}
        {feed.some(unread) && (
          <Button label="Tümünü okundu işaretle" press={() => updateJournal({ seen: Date.now() })} />
        )}
        {feed.slice(0, 50).map(({ s, b }) => (
          <Button
            key={b.id}
            secondary
            label={(unread({s,b}) ? '● ' : '') + s.ad + ' · ' + b.no}
            press={() => nav.read(s, b)}
          />
        ))}
      </View>
    </ScrollView>
  );
}
