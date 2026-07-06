import React from 'react';
import { View } from 'react-native';
import { Stack, usePathname } from 'expo-router';
import FloatingTabBar from '@/components/FloatingTabBar';
import { COLORS } from '@/constants/SpiritColors';

const TABS = [
  {
    name: '(home)',
    route: '/(tabs)/(home)' as const,
    icon: 'pets' as const,
    label: 'Companion',
  },
  {
    name: 'profile',
    route: '/(tabs)/profile' as const,
    icon: 'star' as const,
    label: 'Profile',
  },
];

export default function TabLayout() {
  const pathname = usePathname();
  const isOnboarding = pathname.includes('onboarding');

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'none',
          contentStyle: { backgroundColor: COLORS.background },
        }}
      >
        <Stack.Screen name="(home)" />
        <Stack.Screen name="profile" />
      </Stack>
      {!isOnboarding && (
        <FloatingTabBar
          tabs={TABS}
          containerWidth={220}
          borderRadius={35}
          bottomMargin={20}
        />
      )}
    </View>
  );
}
