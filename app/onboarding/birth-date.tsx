import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  Animated,
  Pressable,
  FlatList,
  Modal,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '@/constants/SpiritColors';
import { StarField } from '@/components/StarField';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { getDeviceId } from '@/utils/device';
import { apiCall } from '@/utils/api';

const DAY_HEADERS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const TODAY = new Date();
TODAY.setHours(0, 0, 0, 0);

const MIN_YEAR = 1900;
const MAX_YEAR = TODAY.getFullYear();

function buildYearList(): number[] {
  const years: number[] = [];
  for (let y = MAX_YEAR; y >= MIN_YEAR; y--) years.push(y);
  return years;
}

const YEAR_LIST = buildYearList();

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfWeek(year: number, month: number): number {
  return new Date(year, month, 1).getDay();
}

interface CalendarCell {
  day: number;
  inMonth: boolean;
  date: Date | null;
  disabled: boolean;
}

function buildCalendarGrid(year: number, month: number): CalendarCell[][] {
  const daysInMonth = getDaysInMonth(year, month);
  const firstDow = getFirstDayOfWeek(year, month);
  const prevMonthDays = getDaysInMonth(year, month - 1 < 0 ? 11 : month - 1);

  const cells: CalendarCell[] = [];

  // Leading days from previous month
  for (let i = firstDow - 1; i >= 0; i--) {
    cells.push({ day: prevMonthDays - i, inMonth: false, date: null, disabled: true });
  }

  // Current month days
  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, month, d);
    date.setHours(0, 0, 0, 0);
    cells.push({ day: d, inMonth: true, date, disabled: date > TODAY });
  }

  // Trailing days to fill 6 rows (42 cells)
  const remaining = 42 - cells.length;
  for (let d = 1; d <= remaining; d++) {
    cells.push({ day: d, inMonth: false, date: null, disabled: true });
  }

  // Split into rows of 7
  const rows: CalendarCell[][] = [];
  for (let r = 0; r < 6; r++) {
    rows.push(cells.slice(r * 7, r * 7 + 7));
  }
  return rows;
}

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
}

interface InlineCalendarProps {
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
}

function InlineCalendar({ selectedDate, onSelectDate }: InlineCalendarProps) {
  const [viewYear, setViewYear] = useState(selectedDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(selectedDate.getMonth());
  const [showYearPicker, setShowYearPicker] = useState(false);

  const rows = buildCalendarGrid(viewYear, viewMonth);

  const goToPrevMonth = useCallback(() => {
    console.log('[Calendar] Navigate to previous month');
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear(y => y - 1);
    } else {
      setViewMonth(m => m - 1);
    }
  }, [viewMonth]);

  const goToNextMonth = useCallback(() => {
    const nextIsAfterToday =
      viewYear > TODAY.getFullYear() ||
      (viewYear === TODAY.getFullYear() && viewMonth >= TODAY.getMonth());
    if (nextIsAfterToday) return;
    console.log('[Calendar] Navigate to next month');
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(y => y + 1);
    } else {
      setViewMonth(m => m + 1);
    }
  }, [viewMonth, viewYear]);

  const nextDisabled =
    viewYear > TODAY.getFullYear() ||
    (viewYear === TODAY.getFullYear() && viewMonth >= TODAY.getMonth());

  const headerLabel = `${MONTH_NAMES[viewMonth]} ${viewYear}`;

  return (
    <View style={calStyles.container}>
      {/* Header row */}
      <View style={calStyles.header}>
        <AnimatedPressable onPress={goToPrevMonth} style={calStyles.arrowBtn}>
          <Text style={calStyles.arrowText}>‹</Text>
        </AnimatedPressable>

        <AnimatedPressable
          onPress={() => {
            console.log('[Calendar] Open year picker');
            setShowYearPicker(true);
          }}
          style={calStyles.monthYearBtn}
        >
          <Text style={calStyles.monthYearText}>{headerLabel}</Text>
          <Text style={calStyles.monthYearCaret}> ▾</Text>
        </AnimatedPressable>

        <AnimatedPressable
          onPress={goToNextMonth}
          style={[calStyles.arrowBtn, nextDisabled && calStyles.arrowDisabled]}
        >
          <Text style={[calStyles.arrowText, nextDisabled && calStyles.arrowTextDisabled]}>›</Text>
        </AnimatedPressable>
      </View>

      {/* Day-of-week headers */}
      <View style={calStyles.dowRow}>
        {DAY_HEADERS.map(h => (
          <View key={h} style={calStyles.dowCell}>
            <Text style={calStyles.dowText}>{h}</Text>
          </View>
        ))}
      </View>

      {/* Day grid */}
      {rows.map((row, ri) => (
        <View key={ri} style={calStyles.weekRow}>
          {row.map((cell, ci) => {
            const isSelected = cell.date !== null && isSameDay(cell.date, selectedDate);
            const isToday = cell.date !== null && isSameDay(cell.date, TODAY);

            return (
              <Pressable
                key={ci}
                style={calStyles.dayCell}
                disabled={cell.disabled || !cell.inMonth}
                onPress={() => {
                  if (cell.date) {
                    console.log('[Calendar] Day selected:', cell.date.toISOString().split('T')[0]);
                    onSelectDate(cell.date);
                  }
                }}
              >
                <View style={[
                  calStyles.dayInner,
                  isSelected && calStyles.daySelected,
                  isToday && !isSelected && calStyles.dayToday,
                ]}>
                  <Text style={[
                    calStyles.dayText,
                    !cell.inMonth && calStyles.dayTextDimmed,
                    isSelected && calStyles.dayTextSelected,
                    isToday && !isSelected && calStyles.dayTextToday,
                    cell.disabled && cell.inMonth && calStyles.dayTextDisabled,
                  ]}>
                    {cell.day}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}

      {/* Year picker modal */}
      <Modal
        visible={showYearPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowYearPicker(false)}
      >
        <Pressable
          style={calStyles.modalOverlay}
          onPress={() => setShowYearPicker(false)}
        >
          <View style={calStyles.yearPickerContainer}>
            <Text style={calStyles.yearPickerTitle}>Select Year</Text>
            <FlatList
              data={YEAR_LIST}
              keyExtractor={item => String(item)}
              showsVerticalScrollIndicator={false}
              style={calStyles.yearList}
              getItemLayout={(_, index) => ({ length: 44, offset: 44 * index, index })}
              initialScrollIndex={Math.max(0, YEAR_LIST.indexOf(viewYear))}
              renderItem={({ item }) => {
                const isActive = item === viewYear;
                return (
                  <Pressable
                    style={[calStyles.yearItem, isActive && calStyles.yearItemActive]}
                    onPress={() => {
                      console.log('[Calendar] Year selected:', item);
                      setViewYear(item);
                      // Clamp month if jumping to current year past current month
                      if (item === TODAY.getFullYear() && viewMonth > TODAY.getMonth()) {
                        setViewMonth(TODAY.getMonth());
                      }
                      setShowYearPicker(false);
                    }}
                  >
                    <Text style={[calStyles.yearItemText, isActive && calStyles.yearItemTextActive]}>
                      {item}
                    </Text>
                  </Pressable>
                );
              }}
            />
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const calStyles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  arrowBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: COLORS.surfaceSecondary,
  },
  arrowDisabled: {
    opacity: 0.3,
  },
  arrowText: {
    fontSize: 22,
    color: COLORS.text,
    lineHeight: 26,
  },
  arrowTextDisabled: {
    color: COLORS.textTertiary,
  },
  monthYearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceSecondary,
  },
  monthYearText: {
    fontSize: 15,
    fontFamily: 'Cinzel_700Bold',
    color: COLORS.text,
    letterSpacing: 0.3,
  },
  monthYearCaret: {
    fontSize: 11,
    color: COLORS.primary,
  },
  dowRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  dowCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
  },
  dowText: {
    fontSize: 11,
    fontFamily: 'Nunito_600SemiBold',
    color: COLORS.textTertiary,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  weekRow: {
    flexDirection: 'row',
  },
  dayCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 2,
  },
  dayInner: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  daySelected: {
    backgroundColor: COLORS.primary,
  },
  dayToday: {
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  dayText: {
    fontSize: 14,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.text,
  },
  dayTextDimmed: {
    color: COLORS.textTertiary,
    opacity: 0.4,
  },
  dayTextSelected: {
    color: '#0D0B1E',
    fontFamily: 'Nunito_700Bold',
  },
  dayTextToday: {
    color: COLORS.primary,
    fontFamily: 'Nunito_700Bold',
  },
  dayTextDisabled: {
    color: COLORS.textTertiary,
    opacity: 0.35,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(13, 11, 30, 0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearPickerContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    width: 220,
    maxHeight: 360,
    overflow: 'hidden',
  },
  yearPickerTitle: {
    fontSize: 13,
    fontFamily: 'Nunito_600SemiBold',
    color: COLORS.textTertiary,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    textAlign: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  yearList: {
    maxHeight: 308,
  },
  yearItem: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearItemActive: {
    backgroundColor: COLORS.primaryMuted,
  },
  yearItemText: {
    fontSize: 16,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textSecondary,
  },
  yearItemTextActive: {
    color: COLORS.primary,
    fontFamily: 'Nunito_700Bold',
  },
});

export default function BirthDateScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [date, setDate] = useState(new Date(1995, 5, 15));
  const [birthTime, setBirthTime] = useState('');
  const [birthLocation, setBirthLocation] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fadeIn = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeIn, { toValue: 1, duration: 600, useNativeDriver: true }).start();
  }, []);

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

          {/* Calendar */}
          <View style={styles.pickerCard}>
            <Text style={styles.fieldLabel}>Birth Date</Text>
            <InlineCalendar
              selectedDate={date}
              onSelectDate={(d) => {
                console.log('[BirthDate] Date changed to:', d.toISOString());
                setDate(d);
              }}
            />
          </View>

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
    marginBottom: 24,
  },
  fieldLabel: {
    fontSize: 12,
    fontFamily: 'Nunito_600SemiBold',
    color: COLORS.textTertiary,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 8,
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
