import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Animated,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '@/constants/SpiritColors';
import { StarField } from '@/components/StarField';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { getDeviceId } from '@/utils/device';
import { useAuth } from '@/contexts/AuthContext';
import { authClient } from '@/lib/auth';

interface BirthChart {
  sun_sign: string;
  moon_sign: string;
  rising_sign: string;
  venus_sign: string;
}

interface MBTIData {
  type: string;
  ei_score: number;
  sn_score: number;
  tf_score: number;
  jp_score: number;
}

interface ProfileData {
  spirit_animal: {
    animal_name: string;
    animal_emoji: string;
    growth_stage: number;
    symbolism: string;
    personal_connection: string;
  } | null;
  birth_chart: BirthChart | null;
  mbti: MBTIData | null;
}

function getGrowthLabel(stage: number): string {
  if (stage <= 33) return 'Baby 🌱';
  if (stage <= 66) return 'Young 🌿';
  return 'Adult 🌳';
}

interface DimensionBarProps {
  leftLabel: string;
  rightLabel: string;
  score: number;
  index: number;
}

function DimensionBar({ leftLabel, rightLabel, score, index }: DimensionBarProps) {
  const barAnim = useRef(new Animated.Value(50)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const safeScore = Math.max(0, Math.min(100, Number(score) || 50));
  const leftPercent = Math.round(safeScore);
  const rightPercent = 100 - leftPercent;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(barAnim, {
        toValue: safeScore,
        duration: 600,
        delay: index * 100,
        useNativeDriver: false,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 400,
        delay: index * 100,
        useNativeDriver: true,
      }),
    ]).start();
  }, [safeScore]);

  const leftWidth = barAnim.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  });

  const dominantLeft = safeScore >= 50;

  return (
    <Animated.View style={[styles.dimensionRow, { opacity: fadeAnim }]}>
      <Text style={[styles.dimensionLabel, dominantLeft && styles.dimensionLabelActive]}>
        {leftLabel}
      </Text>
      <View style={styles.dimensionBarContainer}>
        <View style={styles.dimensionBarBg}>
          <Animated.View
            style={[
              styles.dimensionBarFill,
              { width: leftWidth },
            ]}
          />
        </View>
        <View style={styles.dimensionPercentRow}>
          <Text style={styles.dimensionPercent}>{leftPercent}%</Text>
          <Text style={styles.dimensionPercent}>{rightPercent}%</Text>
        </View>
      </View>
      <Text style={[styles.dimensionLabel, !dominantLeft && styles.dimensionLabelActive]}>
        {rightLabel}
      </Text>
    </Animated.View>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [symbolismExpanded, setSymbolismExpanded] = useState(false);
  const [connectionExpanded, setConnectionExpanded] = useState(false);
  const [error, setError] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    loadProfile();
  }, []);

  async function loadProfile() {
    console.log('[Profile] Loading profile data');
    setError('');
    try {
      const deviceId = await getDeviceId();
      console.log('[Profile] Fetching /api/users/profile for device_id:', deviceId);
      const { BACKEND_URL, getBearerToken } = await import('@/utils/api');
      const token = await getBearerToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const response = await fetch(
        `${BACKEND_URL}/api/users/profile?device_id=${deviceId}`,
        { headers }
      );
      console.log('[Profile] Profile response status:', response.status);
      if (response.status === 404 || response.status === 204) {
        console.log('[Profile] No profile found — user needs to complete onboarding');
        setError('incomplete');
        return;
      }
      if (!response.ok) {
        const text = await response.text();
        console.error('[Profile] Profile API error:', response.status, text);
        setError('error');
        return;
      }
      const data = await response.json();
      console.log('[Profile] Profile data loaded:', JSON.stringify(data));
      if (!data || (!data.spirit_animal && !data.birth_chart && !data.mbti)) {
        console.log('[Profile] Empty profile data — user needs to complete onboarding');
        setError('incomplete');
      } else {
        setProfile(data);
        Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }).start();
      }
    } catch (e) {
      console.error('[Profile] Failed to load profile:', e);
      setError('error');
    } finally {
      setLoading(false);
    }
  }

  function toggleSymbolism() {
    console.log('[Profile] Symbolism section toggled, expanded:', !symbolismExpanded);
    setSymbolismExpanded((v) => !v);
  }

  function toggleConnection() {
    console.log('[Profile] Your Connection section toggled, expanded:', !connectionExpanded);
    setConnectionExpanded((v) => !v);
  }

  async function handleSignOut() {
    console.log('[Profile] Sign out button pressed');
    setSigningOut(true);
    try {
      await signOut();
      console.log('[Profile] Sign out successful, navigating to auth screen');
      router.replace('/auth-screen');
    } catch (err) {
      console.error('[Profile] Sign out failed:', err);
      router.replace('/auth-screen');
    } finally {
      setSigningOut(false);
    }
  }

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <StarField count={30} />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingEmoji}>🌙</Text>
          <Text style={styles.loadingText}>Reading your cosmic profile...</Text>
        </View>
      </View>
    );
  }

  if (error === 'incomplete' || (!error && !profile)) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <StarField count={30} />
        <View style={styles.loadingContainer}>
          <Text style={styles.errorEmoji}>🌙</Text>
          <Text style={styles.errorText}>Complete onboarding to see your cosmic profile</Text>
          <AnimatedPressable
            onPress={() => {
              console.log('[Profile] Start onboarding button pressed');
              router.push('/onboarding/birth-date');
            }}
            style={styles.retryButton}
          >
            <Text style={styles.retryButtonText}>Begin Journey</Text>
          </AnimatedPressable>
        </View>
      </View>
    );
  }

  if (error === 'error') {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <StarField count={30} />
        <View style={styles.loadingContainer}>
          <Text style={styles.errorEmoji}>✨</Text>
          <Text style={styles.errorText}>Could not load your cosmic profile. Please try again.</Text>
          <AnimatedPressable
            onPress={() => {
              console.log('[Profile] Retry button pressed');
              setLoading(true);
              loadProfile();
            }}
            style={styles.retryButton}
          >
            <Text style={styles.retryButtonText}>Try Again</Text>
          </AnimatedPressable>
        </View>
      </View>
    );
  }

  if (!profile) return null;

  const { spirit_animal, birth_chart, mbti } = profile;
  const growthStage = Number(spirit_animal?.growth_stage ?? 0);
  const growthLabel = getGrowthLabel(growthStage);
  const mbtiType = mbti?.type ?? '????';
  const animalName = spirit_animal?.animal_name ?? 'Spirit Animal';
  const animalEmoji = spirit_animal?.animal_emoji ?? '🔮';
  const animalSymbolism = spirit_animal?.symbolism ?? 'Your spirit animal carries deep cosmic meaning.';
  const personalConnection = spirit_animal?.personal_connection ?? '';

  const chartRows = [
    { symbol: '☀️', label: 'Sun Sign', value: birth_chart?.sun_sign },
    { symbol: '🌙', label: 'Moon Sign', value: birth_chart?.moon_sign },
    { symbol: '⬆️', label: 'Rising Sign', value: birth_chart?.rising_sign },
    { symbol: '♀️', label: 'Venus Sign', value: birth_chart?.venus_sign },
  ];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StarField count={30} />
      <Animated.ScrollView
        style={{ opacity: fadeAnim }}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 120 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.screenTitle}>Your Cosmic Profile</Text>

        {/* User Identity Card */}
        {user && (
          <View style={styles.userCard}>
            <View style={styles.userAvatarCircle}>
              <Text style={styles.userAvatarLetter}>
                {(user.name ?? user.email ?? '?').charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={styles.userInfo}>
              {user.name ? <Text style={styles.userName}>{user.name}</Text> : null}
              <Text style={styles.userEmail}>{user.email}</Text>
            </View>
            <AnimatedPressable
              onPress={handleSignOut}
              disabled={signingOut}
              style={[styles.signOutButton, signingOut && styles.signOutButtonDisabled]}
            >
              <Text style={styles.signOutText}>{signingOut ? '...' : 'Sign Out'}</Text>
            </AnimatedPressable>
          </View>
        )}

        {/* Spirit Animal Card */}
        <View style={styles.animalCard}>
          <Text style={styles.animalCardEmoji}>{animalEmoji}</Text>
          <View style={styles.animalCardInfo}>
            <Text style={styles.animalCardName}>{animalName}</Text>
            <View style={styles.stageBadge}>
              <Text style={styles.stageBadgeText}>{growthLabel}</Text>
            </View>
          </View>
          <View style={styles.growthMini}>
            <View style={styles.growthMiniBarBg}>
              <View style={[styles.growthMiniBarFill, { width: `${growthStage}%` }]} />
            </View>
            <Text style={styles.growthMiniText}>{Math.round(growthStage)}% grown</Text>
          </View>
        </View>

        {/* Birth Chart */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionIcon}>🌌</Text>
            <Text style={styles.sectionTitle}>Birth Chart</Text>
          </View>
          {chartRows.map((row, i) => (
            <View key={i} style={[styles.chartRow, i < chartRows.length - 1 && styles.chartRowBorder]}>
              <Text style={styles.chartSymbol}>{row.symbol}</Text>
              <Text style={styles.chartLabel}>{row.label}</Text>
              <Text style={styles.chartValue}>{row.value ?? '—'}</Text>
            </View>
          ))}
        </View>

        {/* MBTI */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionIcon}>🧠</Text>
            <Text style={styles.sectionTitle}>Personality Type</Text>
          </View>
          <View style={styles.mbtiTypeContainer}>
            {mbtiType.split('').map((letter, i) => (
              <View key={i} style={styles.mbtiLetterBox}>
                <Text style={styles.mbtiLetter}>{letter}</Text>
              </View>
            ))}
          </View>
          <View style={styles.dimensionsContainer}>
            <DimensionBar leftLabel="E" rightLabel="I" score={mbti?.ei_score ?? 50} index={0} />
            <DimensionBar leftLabel="S" rightLabel="N" score={mbti?.sn_score ?? 50} index={1} />
            <DimensionBar leftLabel="T" rightLabel="F" score={mbti?.tf_score ?? 50} index={2} />
            <DimensionBar leftLabel="J" rightLabel="P" score={mbti?.jp_score ?? 50} index={3} />
          </View>
        </View>

        {/* Symbolism expandable */}
        <AnimatedPressable onPress={toggleSymbolism} style={styles.symbolismCard}>
          <View style={styles.symbolismHeader}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionIcon}>✨</Text>
              <Text style={styles.sectionTitle}>Spirit Animal Symbolism</Text>
            </View>
            <Text style={styles.expandIcon}>{symbolismExpanded ? '▲' : '▼'}</Text>
          </View>
          {symbolismExpanded && (
            <Text style={styles.symbolismText}>
              {animalSymbolism}
            </Text>
          )}
        </AnimatedPressable>

        {/* Your Connection expandable */}
        {personalConnection ? (
          <AnimatedPressable onPress={toggleConnection} style={styles.symbolismCard}>
            <View style={styles.symbolismHeader}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionIcon}>💫</Text>
                <Text style={styles.connectionTitle}>Your Connection</Text>
              </View>
              <Text style={styles.expandIcon}>{connectionExpanded ? '▲' : '▼'}</Text>
            </View>
            {connectionExpanded && (
              <Text style={styles.symbolismText}>
                {personalConnection}
              </Text>
            )}
          </AnimatedPressable>
        ) : null}
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingEmoji: { fontSize: 48 },
  loadingText: {
    fontSize: 16,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textSecondary,
  },
  errorEmoji: { fontSize: 48 },
  errorText: {
    fontSize: 15,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.danger,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
  retryButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  retryButtonText: {
    fontSize: 15,
    fontFamily: 'Nunito_700Bold',
    color: '#0D0B1E',
  },
  screenTitle: {
    fontSize: 28,
    fontFamily: 'Cinzel_700Bold',
    color: COLORS.text,
    letterSpacing: 0.5,
    marginBottom: 20,
  },
  userCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    boxShadow: '0 4px 20px rgba(192, 132, 252, 0.10)',
  },
  userAvatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.primaryMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarLetter: {
    fontSize: 22,
    fontFamily: 'Cinzel_700Bold',
    color: COLORS.primary,
  },
  userInfo: {
    flex: 1,
    gap: 2,
  },
  userName: {
    fontSize: 15,
    fontFamily: 'Nunito_700Bold',
    color: COLORS.text,
  },
  userEmail: {
    fontSize: 12,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textSecondary,
  },
  signOutButton: {
    backgroundColor: COLORS.surfaceSecondary,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  signOutButtonDisabled: {
    opacity: 0.5,
  },
  signOutText: {
    fontSize: 13,
    fontFamily: 'Nunito_600SemiBold',
    color: COLORS.danger,
  },
  animalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
    boxShadow: '0 4px 20px rgba(192, 132, 252, 0.12)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    flexWrap: 'wrap',
  },
  animalCardEmoji: {
    fontSize: 56,
  },
  animalCardInfo: {
    flex: 1,
    gap: 8,
  },
  animalCardName: {
    fontSize: 22,
    fontFamily: 'Cinzel_700Bold',
    color: COLORS.text,
  },
  stageBadge: {
    backgroundColor: COLORS.primaryMuted,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  stageBadgeText: {
    fontSize: 12,
    fontFamily: 'Nunito_600SemiBold',
    color: COLORS.primary,
  },
  growthMini: {
    width: '100%',
    gap: 4,
  },
  growthMiniBarBg: {
    height: 6,
    backgroundColor: COLORS.surfaceSecondary,
    borderRadius: 3,
    overflow: 'hidden',
  },
  growthMiniBarFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: COLORS.primary,
  },
  growthMiniText: {
    fontSize: 11,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textTertiary,
    textAlign: 'right',
  },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
    boxShadow: '0 4px 20px rgba(192, 132, 252, 0.08)',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  sectionIcon: {
    fontSize: 20,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: 'Cinzel_700Bold',
    color: COLORS.text,
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  chartRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  chartSymbol: {
    fontSize: 20,
    width: 28,
    textAlign: 'center',
  },
  chartLabel: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textSecondary,
  },
  chartValue: {
    fontSize: 15,
    fontFamily: 'Cinzel_700Bold',
    color: COLORS.primary,
  },
  mbtiTypeContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 20,
    justifyContent: 'center',
  },
  mbtiLetterBox: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: COLORS.primaryMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mbtiLetter: {
    fontSize: 28,
    fontFamily: 'Cinzel_700Bold',
    color: COLORS.primary,
  },
  dimensionsContainer: {
    gap: 12,
  },
  dimensionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dimensionLabel: {
    fontSize: 14,
    fontFamily: 'Cinzel_700Bold',
    color: COLORS.textTertiary,
    width: 20,
    textAlign: 'center',
  },
  dimensionLabelActive: {
    color: COLORS.primary,
  },
  dimensionBarContainer: {
    flex: 1,
    gap: 2,
  },
  dimensionBarBg: {
    height: 8,
    backgroundColor: COLORS.surfaceSecondary,
    borderRadius: 4,
    overflow: 'hidden',
  },
  dimensionBarFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: COLORS.primary,
  },
  dimensionPercentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dimensionPercent: {
    fontSize: 10,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textTertiary,
  },
  symbolismCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
    boxShadow: '0 4px 20px rgba(192, 132, 252, 0.08)',
  },
  symbolismHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  expandIcon: {
    fontSize: 12,
    color: COLORS.textTertiary,
  },
  symbolismText: {
    fontSize: 15,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textSecondary,
    lineHeight: 24,
    marginTop: 12,
  },
  connectionTitle: {
    fontSize: 17,
    fontFamily: 'Cinzel_700Bold',
    color: COLORS.primary,
  },
});
