import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';
import { COLORS } from '@/constants/SpiritColors';
import { StarField } from '@/components/StarField';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { authClient } from '@/lib/auth';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [focused, setFocused] = useState(false);

  async function handleSendReset() {
    console.log('[ForgotPassword] Send reset email pressed, email:', email);
    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      console.log('[ForgotPassword] Calling authClient.requestPasswordReset for:', email.trim());
      await authClient.requestPasswordReset({
        email: email.trim(),
        redirectTo: 'spiritpal://reset-password',
      });
      console.log('[ForgotPassword] Password reset email sent successfully');
      setSuccess(true);
    } catch (err: any) {
      console.error('[ForgotPassword] Failed to send reset email:', err);
      setError('Failed to send reset email. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StarField count={40} />

      {/* Back button */}
      <TouchableOpacity
        style={[styles.backButton, { top: insets.top + 12 }]}
        onPress={() => {
          console.log('[ForgotPassword] Back button pressed');
          router.back();
        }}
        activeOpacity={0.7}
      >
        <ArrowLeft size={22} color={COLORS.textSecondary} />
      </TouchableOpacity>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={[styles.content, { paddingBottom: insets.bottom + 40 }]}>
          <Text style={styles.emoji}>🌙</Text>
          <Text style={styles.title}>Reset Password</Text>
          <Text style={styles.subtitle}>
            Enter your email and we'll send you a link to reset your password.
          </Text>

          {success ? (
            <View style={styles.successCard}>
              <Text style={styles.successEmoji}>✨</Text>
              <Text style={styles.successTitle}>Check your email</Text>
              <Text style={styles.successText}>
                A password reset link has been sent to{' '}
                <Text style={styles.successEmail}>{email}</Text>
              </Text>
              <AnimatedPressable
                onPress={() => {
                  console.log('[ForgotPassword] Back to sign in pressed');
                  router.back();
                }}
                style={styles.backToSignIn}
              >
                <Text style={styles.backToSignInText}>Back to Sign In</Text>
              </AnimatedPressable>
            </View>
          ) : (
            <View style={styles.form}>
              <View style={styles.fieldContainer}>
                <Text style={styles.fieldLabel}>Email Address</Text>
                <TextInput
                  style={[styles.input, focused && styles.inputFocused]}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="your@email.com"
                  placeholderTextColor={COLORS.textTertiary}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                />
              </View>

              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <AnimatedPressable
                onPress={handleSendReset}
                disabled={loading}
                style={[styles.primaryButton, loading && styles.primaryButtonDisabled]}
              >
                <Text style={styles.primaryButtonText}>
                  {loading ? '...' : 'Send Reset Email'}
                </Text>
              </AnimatedPressable>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  flex: {
    flex: 1,
  },
  backButton: {
    position: 'absolute',
    left: 20,
    zIndex: 10,
    padding: 8,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 56,
    marginBottom: 16,
  },
  title: {
    fontSize: 28,
    fontFamily: 'Cinzel_700Bold',
    color: COLORS.text,
    letterSpacing: 1,
    textAlign: 'center',
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 15,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 32,
    paddingHorizontal: 8,
  },
  form: {
    width: '100%',
    gap: 4,
  },
  fieldContainer: {
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 13,
    fontFamily: 'Nunito_600SemiBold',
    color: COLORS.textSecondary,
    marginBottom: 6,
    letterSpacing: 0.3,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 13,
    fontSize: 15,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.text,
  },
  inputFocused: {
    borderColor: COLORS.primary,
  },
  errorText: {
    fontSize: 13,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.danger,
    textAlign: 'center',
    marginBottom: 8,
  },
  primaryButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 4,
    boxShadow: '0 4px 20px rgba(192, 132, 252, 0.35)',
  },
  primaryButtonDisabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    fontSize: 16,
    fontFamily: 'Nunito_700Bold',
    color: '#0D0B1E',
    letterSpacing: 0.5,
  },
  successCard: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  successEmoji: {
    fontSize: 40,
  },
  successTitle: {
    fontSize: 20,
    fontFamily: 'Cinzel_700Bold',
    color: COLORS.text,
  },
  successText: {
    fontSize: 14,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  successEmail: {
    fontFamily: 'Nunito_700Bold',
    color: COLORS.primary,
  },
  backToSignIn: {
    marginTop: 8,
    backgroundColor: COLORS.primaryMuted,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  backToSignInText: {
    fontSize: 14,
    fontFamily: 'Nunito_700Bold',
    color: COLORS.primary,
  },
});
