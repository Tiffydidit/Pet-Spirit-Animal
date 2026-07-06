import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  Animated,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '@/constants/SpiritColors';
import { StarField } from '@/components/StarField';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { getDeviceId } from '@/utils/device';
import { apiCall } from '@/utils/api';

const ZODIAC_SIGNS: { name: string; emoji: string; start: [number, number]; end: [number, number] }[] = [
  { name: 'Aries', emoji: '♈', start: [3, 21], end: [4, 19] },
  { name: 'Taurus', emoji: '♉', start: [4, 20], end: [5, 20] },
  { name: 'Gemini', emoji: '♊', start: [5, 21], end: [6, 20] },
  { name: 'Cancer', emoji: '♋', start: [6, 21], end: [7, 22] },
  { name: 'Leo', emoji: '♌', start: [7, 23], end: [8, 22] },
  { name: 'Virgo', emoji: '♍', start: [8, 23], end: [9, 22] },
  { name: 'Libra', emoji: '♎', start: [9, 23], end: [10, 22] },
  { name: 'Scorpio', emoji: '♏', start: [10, 23], end: [11, 21] },
  { name: 'Sagittarius', emoji: '♐', start: [11, 22], end: [12, 21] },
  { name: 'Capricorn', emoji: '♑', start: [12, 22], end: [1, 19] },
  { name: 'Aquarius', emoji: '♒', start: [1, 20], end: [2, 18] },
  { name: 'Pisces', emoji: '♓', start: [2, 19], end: [3, 20] },
];

function getSunSign(date: Date): { name: string; emoji: string } | null {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  for (const sign of ZODIAC_SIGNS) {
    const [sm, sd] = sign.start;
    const [em, ed] = sign.end;
    if (sm <= em) {
      if ((month === sm && day >= sd) || (month === em && day <= ed)) return sign;
    } else {
      if ((month === sm && day >= sd) || (month === em && day <= ed) || month > sm || month < em) return sign;
    }
  }
  return null;
}

export default function BirthDateScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [date, setDate] = useState(new Date(1995, 5, 15));
  const [birthTime, setBirthTime] = useState('');
  const [birthLocation, setBirthLocation] = useState('');
  const [loading, setLoading] = useState(false);
  const [sunSign, setSunSign] = useState<{ name: string; emoji: string } | null>(null);
  const [error, setError] = useState('');

  const fadeIn = useRef(new Animated.Value(0)).current;
  const signReveal = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeIn, { toValue: 1, duration: 600, useNativeDriver: true }).start();
  }, []);

  useEffect(() => {
    const sign = getSunSign(date);
    setSunSign(sign);
    if (sign) {
      signReveal.setValue(0);
      Animated.spring(signReveal, { toValue: 1, useNativeDriver: true, damping: 12 }).start();
    }
  }, [date]);

  async function handleContinue() {
    console.log('[BirthDate] Continue pressed, date:', date.toISOString(), 'time:', birthTime, 'location:', birthLocation);
    setLoading(true);
    setError('');
    try {
      const deviceId = await getDeviceId();
      const payload: Record<string, string> = {
        device_id: deviceId,
        birth_date: date.toISOString().split('T')[0],
      };
      if (birthTime) payload.birth_time = birthTime;
      if (birthLocation) payload.birth_location = birthLocation;

      await apiCall('/api/users/birth-info', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      console.log('[BirthDate] Birth info saved, navigating to MBTI quiz');
      router.push('/onboarding/mbti-quiz');
    } catch (e: unknown) {
      console.error('[BirthDate] Error saving birth info:', e);
      setError('Could not save your birth info. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const sunSignScale = signReveal.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] });

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StarField count={35} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={{ opacity: fadeIn }}>
          {/* Progress */}
          <View style={styles.progressRow}>
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={[styles.progressDot, i === 0 && styles.progressDotActive]} />
            ))}
          </View>

          <Text style={styles.stepLabel}>Step 1 of 4</Text>
          <Text style={styles.title}>When were{'\n'}you born?</Text>
          <Text style={styles.subtitle}>Your birth date reveals your cosmic blueprint</Text>

          {/* Date Picker */}
          <View style={styles.pickerCard}>
            <Text style={styles.fieldLabel}>Birth Date</Text>
            <DateTimePicker
              value={date}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={(_, selectedDate) => {
                if (selectedDate) {
                  console.log('[BirthDate] Date changed to:', selectedDate.toISOString());
                  setDate(selectedDate);
                }
              }}
              maximumDate={new Date()}
              minimumDate={new Date(1900, 0, 1)}
              themeVariant="dark"
              style={styles.datePicker}
            />
          </View>

          {/* Sun Sign Preview */}
          {sunSign && (
            <Animated.View
              style={[
                styles.sunSignCard,
                { opacity: signReveal, transform: [{ scale: sunSignScale }] },
              ]}
            >
              <Text style={styles.sunSignEmoji}>{sunSign.emoji}</Text>
              <View>
                <Text style={styles.sunSignLabel}>Your Sun Sign</Text>
                <Text style={styles.sunSignName}>{sunSign.name}</Text>
              </View>
            </Animated.View>
          )}

          {/* Optional Fields */}
          <Text style={styles.optionalHeader}>Optional Details</Text>
          <Text style={styles.optionalSubtitle}>For a more precise reading</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.fieldLabel}>Birth Time (HH:MM)</Text>
            <TextInput
              style={styles.input}
              value={birthTime}
              onChangeText={setBirthTime}
              placeholder="e.g. 14:30"
              placeholderTextColor={COLORS.textTertiary}
              keyboardType="numbers-and-punctuation"
              returnKeyType="next"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.fieldLabel}>Birth Location</Text>
            <TextInput
              style={styles.input}
              value={birthLocation}
              onChangeText={setBirthLocation}
              placeholder="e.g. New York, USA"
              placeholderTextColor={COLORS.textTertiary}
              returnKeyType="done"
            />
          </View>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <AnimatedPressable
            onPress={handleContinue}
            disabled={loading}
            style={[styles.continueButton, loading && { opacity: 0.7 }]}
          >
            <Text style={styles.continueButtonText}>
              {loading ? 'Saving...' : 'Continue ✨'}
            </Text>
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
  },
  progressRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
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
    marginBottom: 8,
  },
  title: {
    fontSize: 36,
    fontFamily: 'Cinzel_700Bold',
    color: COLORS.text,
    letterSpacing: 0.5,
    lineHeight: 46,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textSecondary,
    marginBottom: 28,
    lineHeight: 22,
  },
  pickerCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
    boxShadow: '0 4px 20px rgba(192, 132, 252, 0.08)',
  },
  fieldLabel: {
    fontSize: 12,
    fontFamily: 'Nunito_600SemiBold',
    color: COLORS.textTertiary,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  datePicker: {
    height: 160,
  },
  sunSignCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: COLORS.primaryMuted,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 24,
  },
  sunSignEmoji: {
    fontSize: 36,
  },
  sunSignLabel: {
    fontSize: 12,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textTertiary,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  sunSignName: {
    fontSize: 22,
    fontFamily: 'Cinzel_700Bold',
    color: COLORS.primary,
    marginTop: 2,
  },
  optionalHeader: {
    fontSize: 17,
    fontFamily: 'Cinzel_700Bold',
    color: COLORS.text,
    marginBottom: 4,
  },
  optionalSubtitle: {
    fontSize: 13,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textTertiary,
    marginBottom: 16,
  },
  inputGroup: {
    marginBottom: 16,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.text,
  },
  errorText: {
    fontSize: 14,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.danger,
    marginBottom: 12,
    textAlign: 'center',
  },
  continueButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
    boxShadow: '0 4px 20px rgba(192, 132, 252, 0.35)',
  },
  continueButtonText: {
    fontSize: 17,
    fontFamily: 'Nunito_700Bold',
    color: '#0D0B1E',
    letterSpacing: 0.3,
  },
});
