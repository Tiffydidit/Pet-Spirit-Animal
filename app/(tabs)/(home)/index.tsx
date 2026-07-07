import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  AppState,
  AppStateStatus,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { COLORS } from '@/constants/SpiritColors';
import { StarField } from '@/components/StarField';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { getDeviceId } from '@/utils/device';
import { apiCall } from '@/utils/api';

const INSPIRATIONAL_QUOTES = [
  "\"The earth has music for those who listen.\" — Shakespeare",
  "\"In every walk with nature, one receives far more than he seeks.\" — John Muir",
  "\"Animals are such agreeable friends — they ask no questions, they pass no criticisms.\" — George Eliot",
  "\"The greatness of a nation can be judged by the way its animals are treated.\" — Gandhi",
  "\"Until one has loved an animal, a part of one's soul remains unawakened.\" — Anatole France",
  "\"An animal's eyes have the power to speak a great language.\" — Martin Buber",
  "\"The love for all living creatures is the most noble attribute of man.\" — Charles Darwin",
  "\"Not all those who wander are lost.\" — J.R.R. Tolkien",
  "\"In the middle of difficulty lies opportunity.\" — Albert Einstein",
  "\"The best time to plant a tree was 20 years ago. The second best time is now.\" — Chinese Proverb",
];

function getRandomQuote(): string {
  return INSPIRATIONAL_QUOTES[Math.floor(Math.random() * INSPIRATIONAL_QUOTES.length)];
}

interface SpiritAnimalData {
  animal_name: string;
  animal_emoji: string;
  hunger: number;
  hydration: number;
  happiness: number;
  growth_stage: number;
}

function getGrowthLabel(stage: number): string {
  if (stage <= 33) return 'Baby 🌱';
  if (stage <= 66) return 'Young 🌿';
  return 'Adult 🌳';
}

function getEmojiSize(stage: number): number {
  return 80 + (stage / 100) * 80;
}

interface FloatingPlusProps {
  visible: boolean;
  color: string;
}

function FloatingPlus({ visible, color }: FloatingPlusProps) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      opacity.setValue(1);
      translateY.setValue(0);
      Animated.parallel([
        Animated.timing(opacity, { toValue: 0, duration: 800, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: -50, duration: 800, useNativeDriver: true }),
      ]).start();
    }
  }, [visible]);

  return (
    <Animated.Text
      style={[
        styles.floatingPlus,
        { color, opacity, transform: [{ translateY }] },
      ]}
    >
      +20
    </Animated.Text>
  );
}

interface StatBarProps {
  icon: string;
  label: string;
  value: number;
  color: string;
  isLow: boolean;
}

function StatBar({ icon, label, value, color, isLow }: StatBarProps) {
  const widthAnim = useRef(new Animated.Value(value)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const safeValue = Math.max(0, Math.min(100, value));
  const displayValue = Math.round(safeValue);

  useEffect(() => {
    Animated.timing(widthAnim, {
      toValue: safeValue,
      duration: 600,
      useNativeDriver: false,
    }).start();
  }, [safeValue]);

  useEffect(() => {
    if (isLow) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, { toValue: 1, duration: 700, useNativeDriver: true }),
          Animated.timing(glowAnim, { toValue: 0, duration: 700, useNativeDriver: true }),
        ])
      ).start();
    } else {
      glowAnim.stopAnimation();
      glowAnim.setValue(0);
    }
  }, [isLow]);

  const barWidth = widthAnim.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.statRow}>
      <Text style={styles.statIcon}>{icon}</Text>
      <View style={styles.statInfo}>
        <View style={styles.statLabelRow}>
          <Text style={styles.statLabel}>{label}</Text>
          <Animated.Text
            style={[
              styles.statValue,
              { color, opacity: isLow ? glowAnim.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) : 1 },
            ]}
          >
            {displayValue}%
          </Animated.Text>
        </View>
        <View style={styles.statBarBg}>
          <Animated.View
            style={[
              styles.statBarFill,
              {
                width: barWidth,
                backgroundColor: color,
                boxShadow: isLow ? `0 0 8px ${color}` : undefined,
              },
            ]}
          />
        </View>
      </View>
    </View>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const [animal, setAnimal] = useState<SpiritAnimalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedPlus, setFeedPlus] = useState(false);
  const [waterPlus, setWaterPlus] = useState(false);
  const [playPlus, setPlayPlus] = useState(false);
  const [prevGrowthStage, setPrevGrowthStage] = useState(0);
  const [celebrating, setCelebrating] = useState(false);
  const [rateLimitMsg, setRateLimitMsg] = useState('');

  const floatAnim = useRef(new Animated.Value(0)).current;
  const bounceAnim = useRef(new Animated.Value(1)).current;
  const celebrateAnim = useRef(new Animated.Value(0)).current;
  const screenFade = useRef(new Animated.Value(0)).current;
  const appStateRef = useRef(AppState.currentState);
  const decayIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    loadAnimal();
    startFloatAnimation();

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => {
      subscription.remove();
      if (decayIntervalRef.current) clearInterval(decayIntervalRef.current);
    };
  }, []);

  function startFloatAnimation() {
    Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, { toValue: -8, duration: 1000, useNativeDriver: true }),
        Animated.timing(floatAnim, { toValue: 8, duration: 1000, useNativeDriver: true }),
      ])
    ).start();
  }

  function handleAppStateChange(nextState: AppStateStatus) {
    if (appStateRef.current.match(/inactive|background/) && nextState === 'active') {
      console.log('[Home] App came to foreground, running decay');
      runDecay();
      startDecayInterval();
    } else if (nextState.match(/inactive|background/)) {
      console.log('[Home] App went to background, stopping decay interval');
      if (decayIntervalRef.current) clearInterval(decayIntervalRef.current);
    }
    appStateRef.current = nextState;
  }

  function startDecayInterval() {
    if (decayIntervalRef.current) clearInterval(decayIntervalRef.current);
    decayIntervalRef.current = setInterval(() => {
      console.log('[Home] Running periodic decay');
      runDecay();
    }, 60000);
  }

  async function runDecay() {
    try {
      const deviceId = await getDeviceId();
      const data = await apiCall('/api/spirit-animal/decay', {
        method: 'POST',
        body: JSON.stringify({ device_id: deviceId }),
      });
      if (data) updateAnimalData(data);
    } catch (e) {
      console.error('[Home] Decay failed:', e);
    }
  }

  async function loadAnimal() {
    console.log('[Home] Loading spirit animal');
    try {
      const deviceId = await getDeviceId();
      const [animalData] = await Promise.all([
        apiCall(`/api/spirit-animal?device_id=${deviceId}`),
        runDecay(),
      ]);
      console.log('[Home] Spirit animal loaded:', animalData);
      const parsed = animalData?.spirit_animal ?? animalData;
      // Treat empty object (no animal_name) as null so the "no animal" state shows
      const validAnimal = parsed?.animal_name ? parsed : null;
      console.log('[Home] Parsed animal:', validAnimal);
      setAnimal(validAnimal);
      setPrevGrowthStage(parsed?.growth_stage ?? 0);
      startDecayInterval();
    } catch (e) {
      console.error('[Home] Failed to load spirit animal:', e);
    } finally {
      setLoading(false);
      Animated.timing(screenFade, { toValue: 1, duration: 500, useNativeDriver: true }).start();
    }
  }

  function updateAnimalData(data: SpiritAnimalData) {
    setAnimal((prev) => {
      if (!prev) return data;
      const newStage = data.growth_stage ?? prev.growth_stage;
      const oldStage = prev.growth_stage;
      if (
        (oldStage <= 33 && newStage > 33) ||
        (oldStage <= 66 && newStage > 66)
      ) {
        triggerCelebration();
      }
      return { ...prev, ...data };
    });
  }

  function triggerCelebration() {
    console.log('[Home] Growth stage milestone reached! Celebrating!');
    setCelebrating(true);
    celebrateAnim.setValue(0);
    Animated.sequence([
      Animated.spring(celebrateAnim, { toValue: 1.3, useNativeDriver: true, damping: 6 }),
      Animated.spring(celebrateAnim, { toValue: 1, useNativeDriver: true, damping: 10 }),
    ]).start(() => setCelebrating(false));
  }

  function tapAnimal() {
    console.log('[Home] Animal tapped!');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Animated.sequence([
      Animated.spring(bounceAnim, { toValue: 1.3, useNativeDriver: true, damping: 6, stiffness: 200 }),
      Animated.spring(bounceAnim, { toValue: 1, useNativeDriver: true, damping: 10 }),
    ]).start();
  }

  async function handleFeed() {
    console.log('[Home] Feed button pressed');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setFeedPlus(false);
    setTimeout(() => setFeedPlus(true), 10);
    try {
      const deviceId = await getDeviceId();
      const { BACKEND_URL, getBearerToken } = await import('@/utils/api');
      const token = await getBearerToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      console.log('[Home] POST /api/spirit-animal/feed', { device_id: deviceId });
      const res = await fetch(`${BACKEND_URL}/api/spirit-animal/feed`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ device_id: deviceId }),
      });
      console.log('[Home] Feed response status:', res.status);
      if (res.status === 429) {
        const body = await res.json().catch(() => ({}));
        console.log('[Home] Feed rate limited:', body.error);
        setRateLimitMsg(`Thank you. That's enough yum, yums for now.\n\n${getRandomQuote()}`);
        return;
      }
      setRateLimitMsg('');
      const data = await res.json();
      console.log('[Home] Feed response:', data);
      if (data) updateAnimalData(data?.spirit_animal ?? data);
    } catch (e) {
      console.error('[Home] Feed failed:', e);
    }
  }

  async function handleWater() {
    console.log('[Home] Water button pressed');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setWaterPlus(false);
    setTimeout(() => setWaterPlus(true), 10);
    try {
      const deviceId = await getDeviceId();
      const { BACKEND_URL, getBearerToken } = await import('@/utils/api');
      const token = await getBearerToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      console.log('[Home] POST /api/spirit-animal/hydrate', { device_id: deviceId });
      const res = await fetch(`${BACKEND_URL}/api/spirit-animal/hydrate`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ device_id: deviceId }),
      });
      console.log('[Home] Water response status:', res.status);
      if (res.status === 429) {
        const body = await res.json().catch(() => ({}));
        console.log('[Home] Water rate limited:', body.error);
        setRateLimitMsg(`That's enough water for now. Thanks!\n\n${getRandomQuote()}`);
        return;
      }
      setRateLimitMsg('');
      const data = await res.json();
      console.log('[Home] Water response:', data);
      if (data) updateAnimalData(data?.spirit_animal ?? data);
    } catch (e) {
      console.error('[Home] Water failed:', e);
    }
  }

  async function handlePlay() {
    console.log('[Home] Play button pressed');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPlayPlus(false);
    setTimeout(() => setPlayPlus(true), 10);
    try {
      const deviceId = await getDeviceId();
      const { BACKEND_URL, getBearerToken } = await import('@/utils/api');
      const token = await getBearerToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      console.log('[Home] POST /api/spirit-animal/play', { device_id: deviceId });
      const res = await fetch(`${BACKEND_URL}/api/spirit-animal/play`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ device_id: deviceId }),
      });
      console.log('[Home] Play response status:', res.status);
      if (res.status === 429) {
        const body = await res.json().catch(() => ({}));
        console.log('[Home] Play rate limited:', body.error);
        setRateLimitMsg(`Thank you for playing with me. Let's have more fun together later.\n\n${getRandomQuote()}`);
        return;
      }
      setRateLimitMsg('');
      const data = await res.json();
      console.log('[Home] Play response:', data);
      if (data) updateAnimalData(data?.spirit_animal ?? data);
    } catch (e) {
      console.error('[Home] Play failed:', e);
    }
  }

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <StarField count={40} />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingEmoji}>🔮</Text>
          <Text style={styles.loadingText}>Summoning your companion...</Text>
        </View>
      </View>
    );
  }

  if (!animal) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <StarField count={40} />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingEmoji}>🌙</Text>
          <Text style={styles.loadingText}>No spirit animal found</Text>
          <Text style={styles.loadingSubtext}>Complete the onboarding to meet your companion</Text>
        </View>
      </View>
    );
  }

  const hunger = Number(animal.hunger ?? 0);
  const hydration = Number(animal.hydration ?? 0);
  const happiness = Number(animal.happiness ?? 0);
  const growthStage = Number(animal.growth_stage ?? 0);
  const isHungry = hunger < 30;
  const isThirsty = hydration < 30;
  const isSad = happiness < 30;
  const isDistressed = isHungry || isThirsty || isSad;
  const emojiSize = getEmojiSize(growthStage);
  const growthLabel = getGrowthLabel(growthStage);
  const growthPercent = Math.round(growthStage);

  return (
    <Animated.View style={[styles.container, { opacity: screenFade }]}>
      <StarField count={40} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 120 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.animalName}>{animal.animal_name}</Text>
          <View style={styles.stageBadge}>
            <Text style={styles.stageBadgeText}>{growthLabel}</Text>
          </View>
        </View>

        {/* Animal */}
        <View style={styles.animalContainer}>
          {/* Distress glow */}
          {isDistressed && (
            <Animated.View
              style={[
                styles.distressGlow,
                {
                  opacity: floatAnim.interpolate({
                    inputRange: [-8, 8],
                    outputRange: [0.3, 0.7],
                  }),
                },
              ]}
            />
          )}

          {/* Floating plus indicators */}
          <View style={styles.plusContainer}>
            <FloatingPlus visible={feedPlus} color={COLORS.orange} />
            <FloatingPlus visible={waterPlus} color={COLORS.blue} />
            <FloatingPlus visible={playPlus} color={COLORS.accentGold} />
          </View>

          <AnimatedPressable onPress={tapAnimal} style={styles.animalPressable}>
            <Animated.Text
              style={[
                styles.animalEmoji,
                {
                  fontSize: emojiSize,
                  transform: [
                    { translateY: floatAnim },
                    { scale: celebrating ? celebrateAnim : bounceAnim },
                  ],
                },
              ]}
            >
              {animal.animal_emoji}
            </Animated.Text>
          </AnimatedPressable>
        </View>

        {/* Stats */}
        <View style={styles.statsCard}>
          <StatBar icon="🍽" label="Hunger" value={hunger} color={COLORS.orange} isLow={isHungry} />
          <View style={styles.statDivider} />
          <StatBar icon="💧" label="Hydration" value={hydration} color={COLORS.blue} isLow={isThirsty} />
          <View style={styles.statDivider} />
          <StatBar icon="✨" label="Happiness" value={happiness} color={COLORS.accentGold} isLow={isSad} />
        </View>

        {/* Growth */}
        <View style={styles.growthCard}>
          <View style={styles.growthHeader}>
            <Text style={styles.growthLabel}>Growth</Text>
            <Text style={styles.growthValue}>{growthPercent}%</Text>
          </View>
          <View style={styles.growthBarBg}>
            <Animated.View
              style={[
                styles.growthBarFill,
                { width: `${growthPercent}%` },
              ]}
            />
          </View>
          <Text style={styles.growthStageText}>{growthLabel}</Text>
        </View>

        {rateLimitMsg ? (
          <View style={styles.rateLimitBanner}>
            <Text style={styles.rateLimitText}>{rateLimitMsg.split('\n\n')[0]}</Text>
            <Text style={styles.rateLimitQuote}>{rateLimitMsg.split('\n\n')[1]}</Text>
          </View>
        ) : null}
      </ScrollView>

      {/* Action buttons */}
      <View style={[styles.actionBar, { paddingBottom: insets.bottom + 80 }]}>
        <AnimatedPressable onPress={handleFeed} style={styles.actionButton}>
          <Text style={styles.actionButtonEmoji}>🍽</Text>
          <Text style={styles.actionButtonLabel}>Feed</Text>
        </AnimatedPressable>

        <AnimatedPressable onPress={handleWater} style={[styles.actionButton, styles.actionButtonWater]}>
          <Text style={styles.actionButtonEmoji}>💧</Text>
          <Text style={styles.actionButtonLabel}>Water</Text>
        </AnimatedPressable>

        <AnimatedPressable onPress={handlePlay} style={[styles.actionButton, styles.actionButtonPlay]}>
          <Text style={styles.actionButtonEmoji}>✨</Text>
          <Text style={styles.actionButtonLabel}>Play</Text>
        </AnimatedPressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    paddingHorizontal: 20,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingEmoji: {
    fontSize: 48,
  },
  loadingText: {
    fontSize: 16,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textSecondary,
  },
  loadingSubtext: {
    fontSize: 14,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textTertiary,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  animalName: {
    fontSize: 28,
    fontFamily: 'Cinzel_700Bold',
    color: COLORS.text,
    letterSpacing: 0.5,
  },
  stageBadge: {
    backgroundColor: COLORS.primaryMuted,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  stageBadgeText: {
    fontSize: 13,
    fontFamily: 'Nunito_600SemiBold',
    color: COLORS.primary,
  },
  animalContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 220,
    marginVertical: 8,
  },
  distressGlow: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'transparent',
    boxShadow: '0 0 40px 20px rgba(248, 113, 113, 0.3)',
  },
  plusContainer: {
    position: 'absolute',
    top: 0,
    flexDirection: 'row',
    gap: 8,
    zIndex: 10,
  },
  animalPressable: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  animalEmoji: {
    textAlign: 'center',
  },
  floatingPlus: {
    fontSize: 18,
    fontFamily: 'Nunito_700Bold',
    fontWeight: '700',
  },
  statsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
    boxShadow: '0 4px 20px rgba(192, 132, 252, 0.08)',
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statIcon: {
    fontSize: 22,
    width: 28,
    textAlign: 'center',
  },
  statInfo: {
    flex: 1,
  },
  statLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  statLabel: {
    fontSize: 13,
    fontFamily: 'Nunito_600SemiBold',
    color: COLORS.textSecondary,
  },
  statValue: {
    fontSize: 13,
    fontFamily: 'Nunito_700Bold',
  },
  statBarBg: {
    height: 8,
    backgroundColor: COLORS.surfaceSecondary,
    borderRadius: 4,
    overflow: 'hidden',
  },
  statBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  statDivider: {
    height: 1,
    backgroundColor: COLORS.divider,
    marginVertical: 14,
  },
  growthCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    boxShadow: '0 4px 20px rgba(192, 132, 252, 0.08)',
  },
  growthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  growthLabel: {
    fontSize: 14,
    fontFamily: 'Nunito_600SemiBold',
    color: COLORS.textSecondary,
  },
  growthValue: {
    fontSize: 14,
    fontFamily: 'Nunito_700Bold',
    color: COLORS.primary,
  },
  growthBarBg: {
    height: 10,
    backgroundColor: COLORS.surfaceSecondary,
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: 8,
  },
  growthBarFill: {
    height: '100%',
    borderRadius: 5,
    backgroundColor: COLORS.primary,
    boxShadow: '0 0 8px rgba(192, 132, 252, 0.5)',
  },
  growthStageText: {
    fontSize: 12,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textTertiary,
    textAlign: 'right',
  },
  actionBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 12,
    backgroundColor: COLORS.background,
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
  },
  actionButton: {
    flex: 1,
    backgroundColor: 'rgba(251, 146, 60, 0.15)',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(251, 146, 60, 0.3)',
    gap: 4,
  },
  actionButtonWater: {
    backgroundColor: 'rgba(96, 165, 250, 0.15)',
    borderColor: 'rgba(96, 165, 250, 0.3)',
  },
  actionButtonPlay: {
    backgroundColor: 'rgba(252, 211, 77, 0.15)',
    borderColor: 'rgba(252, 211, 77, 0.3)',
  },
  actionButtonEmoji: {
    fontSize: 24,
  },
  actionButtonLabel: {
    fontSize: 12,
    fontFamily: 'Nunito_600SemiBold',
    color: COLORS.textSecondary,
  },
  rateLimitBanner: {
    backgroundColor: 'rgba(252, 211, 77, 0.12)',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginTop: 12,
    borderWidth: 1,
    borderColor: 'rgba(252, 211, 77, 0.3)',
    alignItems: 'center',
  },
  rateLimitText: {
    fontSize: 13,
    fontFamily: 'Nunito_600SemiBold',
    color: COLORS.accentGold,
    textAlign: 'center',
  },
  rateLimitQuote: {
    fontSize: 12,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textTertiary,
    textAlign: 'center',
    fontStyle: 'italic',
    marginTop: 6,
  },
});
