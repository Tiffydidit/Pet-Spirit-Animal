import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '@/constants/SpiritColors';
import { StarField } from '@/components/StarField';
import { getDeviceId } from '@/utils/device';
import { apiCall } from '@/utils/api';

const MESSAGES = [
  'Reading your birth chart...',
  'Consulting the stars...',
  'Analyzing your cosmic energy...',
  'Summoning your spirit animal...',
  'Almost ready...',
];

export default function AnalyzingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [messageIndex, setMessageIndex] = useState(0);
  const messageOpacity = useRef(new Animated.Value(1)).current;
  const orbScale = useRef(new Animated.Value(0.8)).current;
  const orbOpacity = useRef(new Animated.Value(0.5)).current;
  const ring1Rotate = useRef(new Animated.Value(0)).current;
  const ring2Rotate = useRef(new Animated.Value(0)).current;
  const ring3Rotate = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Orb pulse
    Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(orbScale, { toValue: 1.1, duration: 1500, useNativeDriver: true }),
          Animated.timing(orbOpacity, { toValue: 1, duration: 1500, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(orbScale, { toValue: 0.8, duration: 1500, useNativeDriver: true }),
          Animated.timing(orbOpacity, { toValue: 0.5, duration: 1500, useNativeDriver: true }),
        ]),
      ])
    ).start();

    // Orbiting rings
    Animated.loop(
      Animated.timing(ring1Rotate, { toValue: 1, duration: 4000, useNativeDriver: true })
    ).start();
    Animated.loop(
      Animated.timing(ring2Rotate, { toValue: 1, duration: 6000, useNativeDriver: true })
    ).start();
    Animated.loop(
      Animated.timing(ring3Rotate, { toValue: -1, duration: 8000, useNativeDriver: true })
    ).start();

    // Message cycling
    const cycleMessages = () => {
      Animated.sequence([
        Animated.timing(messageOpacity, { toValue: 0, duration: 400, useNativeDriver: true }),
      ]).start(() => {
        setMessageIndex((i) => (i + 1) % MESSAGES.length);
        Animated.timing(messageOpacity, { toValue: 1, duration: 400, useNativeDriver: true }).start();
      });
    };
    const interval = setInterval(cycleMessages, 2500);

    // Assign spirit animal
    assignSpiritAnimal();

    return () => clearInterval(interval);
  }, []);

  async function assignSpiritAnimal() {
    console.log('[Analyzing] Assigning spirit animal');
    try {
      const deviceId = await getDeviceId();
      const data = await apiCall('/api/spirit-animal/assign', {
        method: 'POST',
        body: JSON.stringify({ device_id: deviceId }),
      });
      console.log('[Analyzing] Spirit animal assigned:', data);
      // Wait at least 4 seconds for the animation to feel meaningful
      setTimeout(() => {
        router.replace('/onboarding/reveal');
      }, 4000);
    } catch (e) {
      console.error('[Analyzing] Failed to assign spirit animal:', e);
      setTimeout(() => {
        router.replace('/onboarding/reveal');
      }, 4000);
    }
  }

  const ring1Spin = ring1Rotate.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const ring2Spin = ring2Rotate.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const ring3Spin = ring3Rotate.interpolate({ inputRange: [0, -1], outputRange: ['0deg', '-360deg'] });

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StarField count={50} />

      {/* Orbiting rings */}
      <View style={styles.orbContainer}>
        <Animated.View style={[styles.ring, styles.ring1, { transform: [{ rotate: ring1Spin }] }]}>
          <View style={styles.ringDot} />
        </Animated.View>
        <Animated.View style={[styles.ring, styles.ring2, { transform: [{ rotate: ring2Spin }] }]}>
          <View style={[styles.ringDot, styles.ringDot2]} />
        </Animated.View>
        <Animated.View style={[styles.ring, styles.ring3, { transform: [{ rotate: ring3Spin }] }]}>
          <View style={[styles.ringDot, styles.ringDot3]} />
        </Animated.View>

        {/* Central orb */}
        <Animated.View
          style={[
            styles.orb,
            {
              transform: [{ scale: orbScale }],
              opacity: orbOpacity,
            },
          ]}
        >
          <Text style={styles.orbEmoji}>🔮</Text>
        </Animated.View>
      </View>

      {/* Messages */}
      <Animated.Text style={[styles.message, { opacity: messageOpacity }]}>
        {MESSAGES[messageIndex]}
      </Animated.Text>

      <Text style={styles.subMessage}>Your cosmic profile is being woven...</Text>

      {/* Progress dots */}
      <View style={styles.dotsRow}>
        {MESSAGES.map((_, i) => (
          <View
            key={i}
            style={[
              styles.dot,
              i === messageIndex && styles.dotActive,
            ]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbContainer: {
    width: 220,
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 48,
  },
  ring: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  ring1: {
    width: 140,
    height: 140,
    borderColor: 'rgba(192, 132, 252, 0.3)',
  },
  ring2: {
    width: 180,
    height: 180,
    borderColor: 'rgba(240, 171, 252, 0.2)',
  },
  ring3: {
    width: 220,
    height: 220,
    borderColor: 'rgba(252, 211, 77, 0.15)',
  },
  ringDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
    position: 'absolute',
    top: -4,
    left: '50%',
    marginLeft: -4,
  },
  ringDot2: {
    backgroundColor: COLORS.accent,
    width: 6,
    height: 6,
    borderRadius: 3,
    top: -3,
    marginLeft: -3,
  },
  ringDot3: {
    backgroundColor: COLORS.accentGold,
    width: 5,
    height: 5,
    borderRadius: 2.5,
    top: -2.5,
    marginLeft: -2.5,
  },
  orb: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 0 40px 20px rgba(192, 132, 252, 0.3)',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  orbEmoji: {
    fontSize: 48,
  },
  message: {
    fontSize: 20,
    fontFamily: 'Cinzel_700Bold',
    color: COLORS.text,
    textAlign: 'center',
    paddingHorizontal: 32,
    letterSpacing: 0.3,
    marginBottom: 12,
  },
  subMessage: {
    fontSize: 14,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textTertiary,
    textAlign: 'center',
    marginBottom: 32,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.surfaceSecondary,
  },
  dotActive: {
    backgroundColor: COLORS.primary,
    width: 18,
    borderRadius: 3,
  },
});
