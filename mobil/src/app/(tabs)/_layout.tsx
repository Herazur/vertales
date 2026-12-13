import React from 'react';
import { Pressable, View } from 'react-native';
import { Tabs, router } from 'expo-router';
import { House, LibraryBig, Search, UserRound } from 'lucide-react-native';
import { C, styles as u, T } from '../../ui';

const tabs = [
  ['index', 'Ana sayfa', House],
  ['explore', 'Keşfet', Search],
  ['library', 'Kitaplık', LibraryBig],
  ['profile', 'Profil', UserRound],
] as const;

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.bg } }}
      tabBar={({ state, insets }) => (
        <View
          style={{
            flexDirection: 'row',
            paddingTop: 9,
            paddingBottom: insets.bottom + 9,
            backgroundColor: '#14121B',
            borderTopWidth: 1,
            borderTopColor: '#272430',
          }}
        >
          {tabs.map(([name, label, Icon]) => {
            const active = state.routes[state.index].name === name,
              color = active ? C.accent : '#9792A6';
            return (
              <Pressable
                key={name}
                onPress={() => router.navigate(name === 'index' ? '/' : `/${name}`)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[u.center, { flex: 1, gap: 5, minHeight: 45 }]}
              >
                <Icon
                  color={color}
                  size={23}
                  strokeWidth={active ? 2.5 : 2}
                  fill={active ? '#493471' : 'transparent'}
                />
                <T size={11} bold color={color}>
                  {label}
                </T>
              </Pressable>
            );
          })}
        </View>
      )}
    >
      {tabs.map(([key, label]) => (
        <Tabs.Screen name={key} key={key} options={{ title: label }} />
      ))}
    </Tabs>
  );
}
