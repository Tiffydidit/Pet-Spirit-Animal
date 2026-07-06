import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '@/constants/SpiritColors';
import { StarField } from '@/components/StarField';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { getDeviceId } from '@/utils/device';
import { apiCall } from '@/utils/api';

interface Question {
  id: number;
  question: string;
  option_a: string;
  option_b: string;
}

export default function MBTIQuizScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, 'A' | 'B'>>({});
  const [selectedOption, setSelectedOption] = useState<'A' | 'B' | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    loadQuestions();
  }, []);

  useEffect(() => {
    if (questions.length > 0) {
      animateIn();
      const progress = currentIndex / questions.length;
      Animated.timing(progressAnim, {
        toValue: progress,
        duration: 400,
        useNativeDriver: false,
      }).start();
    }
  }, [currentIndex, questions.length]);

  function animateIn() {
    fadeAnim.setValue(0);
    slideAnim.setValue(30);
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 350, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 350, useNativeDriver: true }),
    ]).start();
  }

  async function loadQuestions() {
    console.log('[MBTI] Loading questions');
    try {
      const data = await apiCall('/api/mbti/questions');
      console.log('[MBTI] Loaded', data?.questions?.length ?? data?.length, 'questions');
      const qs: Question[] = Array.isArray(data) ? data : (data.questions ?? []);
      setQuestions(qs);
    } catch (e) {
      console.error('[MBTI] Failed to load questions:', e);
      setError('Could not load questions. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function handleSelectOption(option: 'A' | 'B') {
    const question = questions[currentIndex];
    console.log('[MBTI] Selected option', option, 'for question', question?.id);
    setSelectedOption(option);
    setAnswers((prev) => ({ ...prev, [question.id]: option }));

    // Auto-advance after 0.5s
    setTimeout(() => {
      if (currentIndex < questions.length - 1) {
        setCurrentIndex((i) => i + 1);
        setSelectedOption(null);
      } else {
        submitAnswers({ ...answers, [question.id]: option });
      }
    }, 500);
  }

  async function submitAnswers(finalAnswers: Record<number, 'A' | 'B'>) {
    console.log('[MBTI] Submitting answers:', finalAnswers);
    setSubmitting(true);
    try {
      const deviceId = await getDeviceId();
      const answersArray = Object.entries(finalAnswers).map(([id, answer]) => ({
        question_id: Number(id),
        answer,
      }));
      await apiCall('/api/mbti/submit', {
        method: 'POST',
        body: JSON.stringify({ device_id: deviceId, answers: answersArray }),
      });
      console.log('[MBTI] Answers submitted, navigating to analyzing');
      router.push('/onboarding/analyzing');
    } catch (e) {
      console.error('[MBTI] Submit failed:', e);
      setError('Could not submit answers. Please try again.');
      setSubmitting(false);
    }
  }

  function handleNext() {
    if (!selectedOption) return;
    console.log('[MBTI] Next pressed at question', currentIndex + 1);
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((i) => i + 1);
      setSelectedOption(null);
    } else {
      submitAnswers(answers);
    }
  }

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <StarField count={30} />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingEmoji}>🔮</Text>
          <Text style={styles.loadingText}>Preparing your cosmic quiz...</Text>
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <StarField count={30} />
        <View style={styles.loadingContainer}>
          <Text style={styles.errorText}>{error}</Text>
          <AnimatedPressable onPress={loadQuestions} style={styles.retryButton}>
            <Text style={styles.retryButtonText}>Try Again</Text>
          </AnimatedPressable>
        </View>
      </View>
    );
  }

  if (questions.length === 0) return null;

  const question = questions[currentIndex];
  const totalQuestions = questions.length;
  const questionNumber = currentIndex + 1;
  const progressPercent = Math.round((currentIndex / totalQuestions) * 100);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StarField count={30} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.progressRow}>
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={[styles.progressDot, i === 1 && styles.progressDotActive]} />
            ))}
          </View>
          <Text style={styles.stepLabel}>Step 2 of 4</Text>
        </View>

        {/* Progress bar */}
        <View style={styles.progressBarContainer}>
          <Animated.View
            style={[
              styles.progressBarFill,
              {
                width: progressAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0%', '100%'],
                }),
              },
            ]}
          />
        </View>
        <Text style={styles.questionCounter}>
          Question {questionNumber} of {totalQuestions}
        </Text>

        {/* Question Card */}
        <Animated.View
          style={[
            styles.questionCard,
            { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
          ]}
        >
          <Text style={styles.questionText}>{question.question}</Text>
        </Animated.View>

        {/* Options */}
        <Animated.View style={{ opacity: fadeAnim, gap: 12 }}>
          <AnimatedPressable
            onPress={() => handleSelectOption('A')}
            style={[
              styles.optionButton,
              selectedOption === 'A' && styles.optionButtonSelected,
            ]}
          >
            <View style={styles.optionLetter}>
              <Text style={[styles.optionLetterText, selectedOption === 'A' && styles.optionLetterTextSelected]}>A</Text>
            </View>
            <Text style={[styles.optionText, selectedOption === 'A' && styles.optionTextSelected]}>
              {question.option_a}
            </Text>
          </AnimatedPressable>

          <AnimatedPressable
            onPress={() => handleSelectOption('B')}
            style={[
              styles.optionButton,
              selectedOption === 'B' && styles.optionButtonSelected,
            ]}
          >
            <View style={styles.optionLetter}>
              <Text style={[styles.optionLetterText, selectedOption === 'B' && styles.optionLetterTextSelected]}>B</Text>
            </View>
            <Text style={[styles.optionText, selectedOption === 'B' && styles.optionTextSelected]}>
              {question.option_b}
            </Text>
          </AnimatedPressable>
        </Animated.View>

        {/* Next button (shown when option selected) */}
        {selectedOption && !submitting && (
          <Animated.View style={{ opacity: fadeAnim, marginTop: 24 }}>
            <AnimatedPressable onPress={handleNext} style={styles.nextButton}>
              <Text style={styles.nextButtonText}>
                {currentIndex === totalQuestions - 1 ? 'Finish ✨' : 'Next →'}
              </Text>
            </AnimatedPressable>
          </Animated.View>
        )}

        {submitting && (
          <View style={styles.submittingContainer}>
            <Text style={styles.submittingText}>Analyzing your answers...</Text>
          </View>
        )}

        <Text style={styles.progressPercent}>{progressPercent}% complete</Text>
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
  header: {
    marginBottom: 16,
  },
  progressRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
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
  },
  progressBarContainer: {
    height: 4,
    backgroundColor: COLORS.surfaceSecondary,
    borderRadius: 2,
    marginBottom: 12,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 2,
  },
  questionCounter: {
    fontSize: 13,
    fontFamily: 'Nunito_600SemiBold',
    color: COLORS.textTertiary,
    marginBottom: 20,
    textAlign: 'right',
  },
  questionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 20,
    boxShadow: '0 4px 20px rgba(192, 132, 252, 0.1)',
  },
  questionText: {
    fontSize: 20,
    fontFamily: 'Cinzel_700Bold',
    color: COLORS.text,
    lineHeight: 30,
    textAlign: 'center',
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  optionButtonSelected: {
    backgroundColor: COLORS.primaryMuted,
    borderColor: COLORS.primary,
    boxShadow: '0 0 16px rgba(192, 132, 252, 0.2)',
  },
  optionLetter: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionLetterText: {
    fontSize: 15,
    fontFamily: 'Cinzel_700Bold',
    color: COLORS.textSecondary,
  },
  optionLetterTextSelected: {
    color: COLORS.primary,
  },
  optionText: {
    flex: 1,
    fontSize: 15,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textSecondary,
    lineHeight: 22,
  },
  optionTextSelected: {
    color: COLORS.text,
  },
  nextButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    boxShadow: '0 4px 20px rgba(192, 132, 252, 0.35)',
  },
  nextButtonText: {
    fontSize: 17,
    fontFamily: 'Nunito_700Bold',
    color: '#0D0B1E',
  },
  progressPercent: {
    fontSize: 13,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textTertiary,
    textAlign: 'center',
    marginTop: 20,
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
  errorText: {
    fontSize: 15,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.danger,
    textAlign: 'center',
    paddingHorizontal: 24,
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
  submittingContainer: {
    alignItems: 'center',
    marginTop: 24,
  },
  submittingText: {
    fontSize: 15,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textSecondary,
  },
});
