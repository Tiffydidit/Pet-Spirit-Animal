import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import { COLORS } from '@/constants/SpiritColors';
import { StarField } from '@/components/StarField';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { getDeviceId } from '@/utils/device';
import { apiCall } from '@/utils/api';

interface SpiritAnimal {
  animal_name: string;
  animal_emoji: string;
  symbolism: string;
  personal_connection: string;
  growth_stage: number;
}

async function scheduleNotifications(animalName: string) {
  console.log('[Notifications] Requesting permissions for:', animalName);
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted') {
    console.log('[Notifications] Permission denied');
    return;
  }
  console.log('[Notifications] Permission granted, scheduling notifications');
  await Notifications.cancelAllScheduledNotificationsAsync();

  // Schedule every 4 hours between 10am and 7pm
  const hours = [10, 14, 18];
  for (const hour of hours) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `Your spirit animal is hungry! 🔔`,
        body: `Time to feed and care for ${animalName}`,
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute: 0,
      },
    });
    console.log('[Notifications] Scheduled notification at', hour, ':00');
  }
}

export default function RevealScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [animal, setAnimal] = useState<SpiritAnimal | null>(null);
  const [loading, setLoading] = useState(true);
  const [symbolismExpanded, setSymbolismExpanded] = useState(false);

  const emojiScale = useRef(new Animated.Value(0)).current;
  const emojiOpacity = useRef(new Animated.Value(0)).current;
  const contentOpacity = useRef(new Animated.Value(0)).current;
  const sparkle1 = useRef(new Animated.Value(0)).current;
  const sparkle2 = useRef(new Animated.Value(0)).current;
  const sparkle3 = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    loadAnimal();
  }, []);

  async function loadAnimal() {
    console.log('[Reveal] Loading spirit animal data');
    try {
      const deviceId = await getDeviceId();
      const data = await apiCall(`/api/spirit-animal?device_id=${deviceId}`);
      console.log('[Reveal] Spirit animal data:', data);
      const parsed = data?.spirit_animal ?? data;
      // Treat empty object (no animal_name) as missing — fall through to placeholder
      if (!parsed?.animal_name) {
        console.warn('[Reveal] Spirit animal data is empty or missing animal_name, using placeholder');
        throw new Error('Empty spirit animal data');
      }
      const animalData: SpiritAnimal = parsed;
      setAnimal(animalData);
      await scheduleNotifications(animalData.animal_name);
      startRevealAnimation();
    } catch (e) {
      console.error('[Reveal] Failed to load spirit animal:', e);
      // Use placeholder data so the screen still works
      const placeholder: SpiritAnimal = {
        animal_name: 'Spirit Animal',
        animal_emoji: '🦋',
        symbolism: 'Transformation, freedom, and the beauty of change.',
        personal_connection: 'Your spirit animal reflects your unique cosmic energy.',
        growth_stage: 0,
      };
      setAnimal(placeholder);
      startRevealAnimation();
    } finally {
      setLoading(false);
    }
  }

  function startRevealAnimation() {
    // Emoji burst in
    Animated.sequence([
      Animated.delay(300),
      Animated.parallel([
        Animated.spring(emojiScale, {
          toValue: 1.2,
          useNativeDriver: true,
          damping: 8,
          stiffness: 100,
        }),
        Animated.timing(emojiOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
      ]),
      Animated.spring(emojiScale, {
        toValue: 1,
        useNativeDriver: true,
        damping: 12,
        stiffness: 120,
      }),
    ]).start();

    // Sparkles
    [sparkle1, sparkle2, sparkle3].forEach((s, i) => {
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 300),
          Animated.timing(s, { toValue: 1, duration: 600, useNativeDriver: true }),
          Animated.timing(s, { toValue: 0, duration: 600, useNativeDriver: true }),
        ])
      ).start();
    });

    // Content fade in
    Animated.timing(contentOpacity, {
      toValue: 1,
      duration: 600,
      delay: 800,
      useNativeDriver: true,
    }).start();

    // Glow pulse
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, { toValue: 1, duration: 2000, useNativeDriver: true }),
        Animated.timing(glowAnim, { toValue: 0.5, duration: 2000, useNativeDriver: true }),
      ])
    ).start();
  }

  function handleMeetCompanion() {
    console.log('[Reveal] Meet companion pressed, navigating to home');
    router.replace('/(tabs)/(home)');
  }

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <StarField count={50} />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingEmoji}>✨</Text>
          <Text style={styles.loadingText}>Unveiling your spirit animal...</Text>
        </View>
      </View>
    );
  }

  if (!animal) return null;

  const sparkle1Opacity = sparkle1.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  const sparkle2Opacity = sparkle2.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  const sparkle3Opacity = sparkle3.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StarField count={60} />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Progress */}
        <View style={styles.progressRow}>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={[styles.progressDot, i === 3 && styles.progressDotActive]} />
          ))}
        </View>

        <Text style={styles.stepLabel}>Step 4 of 4</Text>
        <Text style={styles.subtitle}>Your Spirit Animal</Text>

        {/* Emoji reveal */}
        <View style={styles.emojiContainer}>
          {/* Glow */}
          <Animated.View
            style={[
              styles.emojiGlow,
              {
                opacity: glowAnim.interpolate({ inputRange: [0.5, 1], outputRange: [0.3, 0.7] }),
              },
            ]}
          />

          {/* Sparkles */}
          <Animated.Text style={[styles.sparkle, styles.sparkle1, { opacity: sparkle1Opacity }]}>✨</Animated.Text>
          <Animated.Text style={[styles.sparkle, styles.sparkle2, { opacity: sparkle2Opacity }]}>⭐</Animated.Text>
          <Animated.Text style={[styles.sparkle, styles.sparkle3, { opacity: sparkle3Opacity }]}>✨</Animated.Text>

          <Animated.Text
            style={[
              styles.animalEmoji,
              {
                opacity: emojiOpacity,
                transform: [{ scale: emojiScale }],
              },
            ]}
          >
            {animal.animal_emoji}
          </Animated.Text>
        </View>

        <Animated.View style={{ opacity: contentOpacity, alignItems: 'center' }}>
          <Text style={styles.animalName}>{animal.animal_name}</Text>
          <Text style={styles.animalSubtitle}>has chosen you</Text>
        </Animated.View>

        {/* Info cards */}
        <Animated.View style={[styles.cardsContainer, { opacity: contentOpacity }]}>
          <View style={styles.infoCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardIcon}>🌟</Text>
              <Text style={styles.cardTitle}>Symbolism</Text>
            </View>
            <Text style={styles.cardText}>{animal.symbolism}</Text>
          </View>

          <View style={styles.infoCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardIcon}>💫</Text>
              <Text style={styles.cardTitle}>Your Connection</Text>
            </View>
            <Text style={styles.cardText}>{animal.personal_connection}</Text>
          </View>
        </Animated.View>

        <Animated.View style={{ opacity: contentOpacity }}>
          <AnimatedPressable onPress={handleMeetCompanion} style={styles.meetButton}>
            <Text style={styles.meetButtonText}>Meet Your Companion 🐾</Text>
          </AnimatedPressable>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 16,
    alignItems: 'center',
  },
  progressRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
    alignSelf: 'flex-start',
  },
  progressDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.surfaceSecondary,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  progressDotActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  stepLabel: {
    fontSize: 13,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textTertiary,
    letterSpacing: 1,
    textTransform: 'uppercase',
    alignSelf: 'flex-start',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textSecondary,
    marginBottom: 32,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  emojiContainer: {
    width: 180,
    height: 180,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  emojiGlow: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'transparent',
    boxShadow: '0 0 60px 30px rgba(192, 132, 252, 0.4)',
  },
  sparkle: {
    position: 'absolute',
    fontSize: 20,
  },
  sparkle1: {
    top: 10,
    right: 20,
  },
  sparkle2: {
    bottom: 20,
    left: 10,
  },
  sparkle3: {
    top: 30,
    left: 20,
  },
  animalEmoji: {
    fontSize: 120,
    textAlign: 'center',
  },
  animalName: {
    fontSize: 36,
    fontFamily: 'Cinzel_700Bold',
    color: COLORS.text,
    textAlign: 'center',
    letterSpacing: 1,
    marginBottom: 4,
  },
  animalSubtitle: {
    fontSize: 15,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textSecondary,
    marginBottom: 32,
    letterSpacing: 1,
  },
  cardsContainer: {
    width: '100%',
    gap: 16,
    marginBottom: 32,
  },
  infoCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    boxShadow: '0 4px 20px rgba(192, 132, 252, 0.08)',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  cardIcon: {
    fontSize: 20,
  },
  cardTitle: {
    fontSize: 16,
    fontFamily: 'Cinzel_700Bold',
    color: COLORS.primary,
  },
  cardText: {
    fontSize: 15,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textSecondary,
    lineHeight: 24,
  },
  meetButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    paddingVertical: 18,
    paddingHorizontal: 40,
    alignItems: 'center',
    boxShadow: '0 4px 24px rgba(192, 132, 252, 0.4)',
  },
  meetButtonText: {
    fontSize: 18,
    fontFamily: 'Nunito_700Bold',
    color: '#0D0B1E',
    letterSpacing: 0.3,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  loadingEmoji: {
    fontSize: 48,
  },
  loadingText: {
    fontSize: 16,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textSecondary,
  },
});
