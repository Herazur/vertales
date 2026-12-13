import { translate } from './language';
import { usePrefs } from './preferences';
import React from 'react';
import {
  Pressable,
  Text as Label,
  View,
  StyleSheet,
  type TextProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, ChevronRight, type LucideIcon } from 'lucide-react-native';
import { media } from './api';
import type { Series } from './model';
import catalog from '../assets/catalog.json';

export const C = {
  bg: '#0D0C12',
  panel: '#1B1923',
  muted: '#AAA6B8',
  text: '#FAF9FE',
  line: '#2A2834',
  accent: '#AD8AFF',
  purple: '#8150E6',
  gold: '#FFCC68',
};
export const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: C.bg },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  center: { alignItems: 'center', justifyContent: 'center' },
  block: { marginHorizontal: 20, padding: 18, borderRadius: 19, backgroundColor: C.panel, gap: 12 },
  input: {
    backgroundColor: C.panel,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.line,
    color: C.text,
    paddingHorizontal: 16,
    height: 54,
    fontFamily: 'Medium',
    fontSize: 15,
  },
  section: {
    paddingHorizontal: 20,
    paddingBottom: 15,
    paddingTop: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  separator: { height: 1, backgroundColor: C.line },
  tile: { borderRadius: 12, backgroundColor: C.panel, overflow: 'hidden' },
});
export function T({
  size = 14,
  color = C.text,
  bold = false,
  heavy = false,
  style,
  ...props
}: TextProps & { size?: number; color?: string; bold?: boolean; heavy?: boolean }) {
  const { lang } = usePrefs();
  const render = (v: React.ReactNode) => (typeof v === 'string' ? translate(v, lang) : v);
  return (
    <Label
      {...props}
      style={[
        {
          fontSize: size,
          color,
          fontFamily: heavy ? 'Heavy' : bold ? 'Bold' : 'Medium',
          letterSpacing: size > 19 ? -0.6 : 0,
        },
        style,
      ]}
    >
      {Array.isArray(props.children) ? props.children.map(render) : render(props.children)}
    </Label>
  );
}
type Btn = {
  press: () => void;
  icon?: LucideIcon;
  label: string;
  secondary?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};
export function Button({ press, label, icon: Icon, secondary, style, disabled }: Btn) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={press}
      style={({ pressed }) => [
        styles.row,
        styles.center,
        {
          minHeight: 49,
          borderRadius: 15,
          paddingHorizontal: 18,
          gap: 9,
          backgroundColor: secondary ? C.panel : C.purple,
          opacity: disabled ? 0.45 : pressed ? 0.76 : 1,
        },
        style,
      ]}
    >
      {Icon && <Icon color="white" size={20} strokeWidth={2.3} />}
      <T bold size={15} style={{ flexShrink: 1, textAlign: 'center' }}>
        {label}
      </T>
    </Pressable>
  );
}
export function IconBtn({
  press,
  label,
  icon: Icon,
  color = C.text,
  bg = 'transparent',
  size = 23,
  filled,
}: Btn & { color?: string; bg?: string; size?: number; filled?: boolean }) {
  const { lang } = usePrefs();
  return (
    Icon && (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={translate(label, lang)}
        hitSlop={4}
        onPress={press}
        style={({ pressed }) => [
          styles.center,
          { width: 46, height: 46, borderRadius: 22, backgroundColor: bg, opacity: pressed ? 0.6 : 1 },
        ]}
      >
        <Icon size={size} strokeWidth={2.1} color={color} fill={filled ? color : 'transparent'} />
      </Pressable>
    )
  );
}
export function Head({ title, back, right }: { title: string; back?: () => void; right?: React.ReactNode }) {
  const edges = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.row,
        {
          paddingTop: edges.top + 9,
          paddingBottom: 14,
          paddingLeft: back ? 9 : 20,
          paddingRight: 16,
          minHeight: edges.top + 68,
          gap: 4,
        },
      ]}
    >
      {back && <IconBtn icon={ArrowLeft} press={back} label="Geri" />}
      <T heavy size={back ? 20 : 26} style={{ flex: 1 }} numberOfLines={1}>
        {title}
      </T>
      {right}
    </View>
  );
}
export function Section({ title, press }: { title: string; press?: () => void }) {
  return (
    <View style={styles.section}>
      <T heavy size={20}>
        {title}
      </T>
      {press && (
        <Pressable hitSlop={12} accessibilityRole="button" onPress={press} style={[styles.row, { gap: 1 }]}>
          <T bold size={13} color={C.accent}>
            Tümü
          </T>
          <ChevronRight color={C.accent} size={15} />
        </Pressable>
      )}
    </View>
  );
}
export function Empty({
  title,
  desc,
  icon: Icon,
  cta,
  press,
}: {
  title: string;
  desc: string;
  icon: LucideIcon;
  cta?: string;
  press?: () => void;
}) {
  return (
    <View style={[styles.center, { paddingHorizontal: 38, paddingVertical: 65, gap: 12 }]}>
      <View
        style={[
          styles.center,
          { backgroundColor: '#2B2144', height: 68, width: 68, borderRadius: 24, marginBottom: 5 },
        ]}
      >
        <Icon color={C.accent} size={31} />
      </View>
      <T size={20} heavy style={{ textAlign: 'center' }}>
        {title}
      </T>
      <T size={14} color={C.muted} style={{ textAlign: 'center', lineHeight: 22 }}>
        {desc}
      </T>
      {press && cta && <Button label={cta} press={press} style={{ marginTop: 10 }} />}
    </View>
  );
}
export function Chip({ label, active, press }: { label: string; active: boolean; press: () => void }) {
  return (
    <Pressable
      onPress={press}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[
        styles.center,
        {
          backgroundColor: active ? '#352650' : C.panel,
          borderRadius: 22,
          paddingHorizontal: 16,
          minHeight: 44,
          borderWidth: 1,
          borderColor: active ? '#7950C5' : C.line,
        },
      ]}
    >
      <T size={13} bold color={active ? '#D5C0FF' : C.muted}>
        {label}
      </T>
    </Pressable>
  );
}
const covers = [
  require('../assets/1.jpg'),
  require('../assets/2.jpg'),
  require('../assets/3.webp'),
  require('../assets/4.jpg'),
  require('../assets/5.jpg'),
];
export function art(s: Series) {
  const index = catalog.katalog.findIndex((item) => item.kapak === s.kapak);
  return index < 0 ? { uri: media(s.kapak || s.afis || '') } : covers[index];
}
export function Cover({ s, width, ratio = 1.44 }: { s: Series; width: number; ratio?: number }) {
  return (
    <Image
      accessibilityLabel={s.ad}
      source={art(s)}
      contentFit="cover"
      style={[styles.tile, { width, height: width * ratio }]}
    />
  );
}
export function Bar({ ratio }: { ratio: number }) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(100 * ratio) }}
      style={{ height: 4, borderRadius: 2, backgroundColor: '#393444', overflow: 'hidden' }}
    >
      <View
        style={{
          height: 4,
          borderRadius: 2,
          width: (ratio * 100 + '%') as `${number}%`,
          backgroundColor: C.accent,
        }}
      />
    </View>
  );
}
