import { useState } from 'react';
import { ScrollView, View, Pressable } from 'react-native';
import { useReader } from '../store';
import { useNav } from '../navigation';
import { C, Head, Cover, Section, styles as u, T } from '../ui';
import { ChevronRight } from 'lucide-react-native';
export default function Schedule() {
  const nav = useNav(),
    list = useReader().data.katalog;
  const [today] = useState(() => new Date(Date.now() + 10800000).getUTCDay());
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
      <Head title="Yayın takvimi" back={nav.back} />
      <T color={C.muted} style={{ paddingHorizontal: 20 }}>
        Türkiye saatine göre haftalık yayın günleri
      </T>
      {Array.from({ length: 7 }, (_, i) => (i + today) % 7).map((d) => {
        const items = list.filter((s) => s.gun === d);
        return (
          <View key={d}>
            <Section
              title={
                ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'][d] +
                (today === d ? ' · Bugün' : '')
              }
            />
            {!items.length && (
              <T color={C.muted} style={{ marginHorizontal: 20 }}>
                Planlanan seri yok.
              </T>
            )}
            {items.map((s) => (
              <Pressable
                key={s.id}
                style={[u.row, { paddingHorizontal: 20, gap: 14, marginBottom: 8 }]}
                onPress={() => nav.detail(s)}
              >
                <Cover s={s} width={56} />
                <View style={{ flex: 1, gap: 5 }}>
                  <T bold size={15}>
                    {s.ad}
                  </T>
                  <T color={C.accent} size={12}>
                    {s.turler.join(' · ')}
                  </T>
                </View>
                <ChevronRight size={18} color={C.muted} />
              </Pressable>
            ))}
          </View>
        );
      })}
    </ScrollView>
  );
}
