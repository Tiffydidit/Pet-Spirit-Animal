import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '@/constants/SpiritColors';
import { StarField } from '@/components/StarField';
import { getDeviceId } from '@/utils/device';
import { apiCall } from '@/utils/api';
import { useAuth } from '@/contexts/AuthContext';

export default function EntryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, loading: authLoading } = useAuth();
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleScale = useRef(new Animated.Value(0.8)).current;
  const subtitleOpacity = useRef(new Animated.Value(0)).current;
  const orbGlow = useRef(new Animated.Value(0.4)).current;
  const hasNavigated = useRef(false);

  useEffect(() => {
    // Entrance animation
    Animated.sequence([
      Animated.parallel([
        Animated.timing(titleOpacity, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.spring(titleScale, { toValue: 1, useNativeDriver: true, damping: 12, stiffness: 80 }),
      ]),
      Animated.timing(subtitleOpacity, { toValue: 1, duration: 600, useNativeDriver: true }),
    ]).start();

    // Orb pulse
    Animated.loop(
      Animated.sequence([
        Animated.timing(orbGlow, { toValue: 1, duration: 2000, useNativeDriver: true }),
        Animated.timing(orbGlow, { toValue: 0.4, duration: 2000, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (hasNavigated.current) return;

    if (!user) {
      console.log('[App] No authenticated user, navigating to auth screen');
      hasNavigated.current = true;
      setTimeout(() => router.replace('/auth-screen'), 800);
      return;
    }

    console.log('[App] User authenticated:', user.email, '— initializing app');
    initApp();
  }, [authLoading, user]);

  async function initApp() {
    try {
      const deviceId = await getDeviceId();
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      console.log('[App] Initializing with device_id:', deviceId, 'timezone:', timezone, 'auth_user_id:', user?.id ?? null);
      const data = await apiCall('/api/users/init', {
        method: 'POST',
        body: JSON.stringify({ device_id: deviceId, timezone, auth_user_id: user?.id ?? null }),
      });
      console.log('[App] Init response:', data);
      hasNavigated.current = true;
      setTimeout(() => {
        if (data?.has_spirit_animal) {
          console.log('[App] User has spirit animal, navigating to home');
          router.replace('/(tabs)/(home)');
        } else {
          console.log('[App] No spirit animal, navigating to onboarding');
          router.replace('/onboarding/birth-date');
        }
      }, 1200);
    } catch (e) {
      console.error('[App] Init failed:', e);
      hasNavigated.current = true;
      setTimeout(() => {
        router.replace('/onboarding/birth-date');
      }, 1500);
    }
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StarField count={60} />

      {/* Central orb */}
      <Animated.View
        style={[
          styles.orb,
          {
            opacity: orbGlow,
            transform: [{ scale: orbGlow.interpolate({ inputRange: [0.4, 1], outputRange: [0.95, 1.05] }) }],
          },
        ]}
      />

      <Animated.View
        style={{
          opacity: titleOpacity,
          transform: [{ scale: titleScale }],
          alignItems: 'center',
        }}
      >
        <Text style={styles.emoji}>🔮</Text>
        <Text style={styles.title}>Pet Spirit Animal</Text>
        <Animated.Text style={[styles.subtitle, { opacity: subtitleOpacity }]}>
          Discover your cosmic companion
        </Animated.Text>
      </Animated.View>

      <Animated.View style={[styles.loadingDots, { opacity: subtitleOpacity }]}>
        {[0, 1, 2].map((i) => (
          <LoadingDot key={i} delay={i * 200} />
        ))}
      </Animated.View>
    </View>
  );
}

function LoadingDot({ delay }: { delay: number }) {
  const opacity = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 500, delay, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.3, duration: 500, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  return (
    <Animated.View
      style={{
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: COLORS.primary,
        marginHorizontal: 4,
        opacity,
      }}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orb: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'transparent',
    boxShadow: '0 0 80px 40px rgba(192, 132, 252, 0.25)',
  },
  emoji: {
    fontSize: 64,
    marginBottom: 16,
  },
  title: {
    fontSize: 42,
    fontFamily: 'Cinzel_700Bold',
    color: COLORS.text,
    letterSpacing: 2,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textSecondary,
    marginTop: 8,
    letterSpacing: 0.5,
  },
  loadingDots: {
    flexDirection: 'row',
    position: 'absolute',
    bottom: 80,
    alignItems: 'center',
  },
});
