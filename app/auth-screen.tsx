import React, { useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Animated,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Eye, EyeOff } from 'lucide-react-native';
import { COLORS } from '@/constants/SpiritColors';
import { StarField } from '@/components/StarField';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useAuth } from '@/contexts/AuthContext';
import { apiGet } from '@/utils/api';

type Mode = 'signin' | 'signup';

export default function AuthScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { signInWithEmail, signUpWithEmail } = useAuth();

  const [mode, setMode] = useState<Mode>('signin');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Sign in fields
  const [signInIdentifier, setSignInIdentifier] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [showSignInPassword, setShowSignInPassword] = useState(false);

  // Sign up fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Tab animation
  const tabAnim = useRef(new Animated.Value(0)).current;

  const switchMode = useCallback((newMode: Mode) => {
    console.log('[AuthScreen] Switching mode to:', newMode);
    setError('');
    setMode(newMode);
    Animated.spring(tabAnim, {
      toValue: newMode === 'signin' ? 0 : 1,
      useNativeDriver: false,
      damping: 15,
      stiffness: 120,
    }).start();
  }, [tabAnim]);

  const tabIndicatorLeft = tabAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['2%', '50%'],
  });

  async function handleSignIn() {
    console.log('[AuthScreen] Sign in button pressed, identifier:', signInIdentifier);
    if (!signInIdentifier.trim() || !signInPassword.trim()) {
      setError('Please fill in all fields.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      let emailToUse = signInIdentifier.trim();

      // If no "@" treat as username — look up email
      if (!emailToUse.includes('@')) {
        console.log('[AuthScreen] Identifier looks like username, resolving email for:', emailToUse);
        try {
          const result = await apiGet<{ email: string }>(
            `/api/auth-utils/email-by-username?username=${encodeURIComponent(emailToUse)}`
          );
          console.log('[AuthScreen] Resolved email from username:', result.email);
          emailToUse = result.email;
        } catch (lookupErr) {
          console.warn('[AuthScreen] Username lookup failed, attempting sign in with raw value:', lookupErr);
          // Fall through — attempt sign in with raw value
        }
      }

      console.log('[AuthScreen] Calling signInWithEmail for:', emailToUse);
      await signInWithEmail(emailToUse, signInPassword);
      console.log('[AuthScreen] Sign in successful, navigating to index');
      router.replace('/');
    } catch (err: any) {
      console.error('[AuthScreen] Sign in failed:', err);
      const msg = err?.message || '';
      if (msg.includes('401') || msg.toLowerCase().includes('invalid') || msg.toLowerCase().includes('credentials')) {
        setError('Invalid email/username or password.');
      } else {
        setError('Sign in failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleSignUp() {
    console.log('[AuthScreen] Sign up button pressed, email:', email, 'username:', username);
    setError('');

    if (!name.trim() || !email.trim() || !username.trim() || !password || !confirmPassword) {
      setError('Please fill in all fields.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!/^[a-z0-9_]+$/.test(username.trim())) {
      setError('Username may only contain lowercase letters, numbers, and underscores.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      console.log('[AuthScreen] Calling signUpWithEmail');
      await signUpWithEmail(email.trim(), password, name.trim());
      console.log('[AuthScreen] Sign up successful, navigating to onboarding');
      router.replace('/onboarding/birth-date');
    } catch (err: any) {
      console.error('[AuthScreen] Sign up failed:', err);
      const msg = err?.message || '';
      if (msg.toLowerCase().includes('email') && msg.toLowerCase().includes('exist')) {
        setError('An account with this email already exists.');
      } else {
        setError('Sign up failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }

  const isSignIn = mode === 'signin';
  const buttonLabel = loading ? '...' : isSignIn ? 'Sign In' : 'Create Account';

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StarField count={60} />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.emoji}>🔮</Text>
            <Text style={styles.title}>Pet Spirit Animal</Text>
            <Text style={styles.subtitle}>Discover your cosmic companion</Text>
          </View>

          {/* Tab Toggle */}
          <View style={styles.tabContainer}>
            <Animated.View style={[styles.tabIndicator, { left: tabIndicatorLeft }]} />
            <TouchableOpacity
              style={styles.tab}
              onPress={() => switchMode('signin')}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabText, isSignIn && styles.tabTextActive]}>Sign In</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.tab}
              onPress={() => switchMode('signup')}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabText, !isSignIn && styles.tabTextActive]}>Create Account</Text>
            </TouchableOpacity>
          </View>

          {/* Form */}
          <View style={styles.form}>
            {isSignIn ? (
              <>
                <InputField
                  label="Email or Username"
                  value={signInIdentifier}
                  onChangeText={setSignInIdentifier}
                  placeholder="your@email.com or username"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                />
                <PasswordField
                  label="Password"
                  value={signInPassword}
                  onChangeText={setSignInPassword}
                  placeholder="Your password"
                  show={showSignInPassword}
                  onToggleShow={() => {
                    console.log('[AuthScreen] Toggle sign-in password visibility');
                    setShowSignInPassword((v) => !v);
                  }}
                />
                <AnimatedPressable
                  onPress={() => {
                    console.log('[AuthScreen] Forgot password pressed');
                    router.push('/forgot-password');
                  }}
                  style={styles.forgotLink}
                >
                  <Text style={styles.forgotText}>Forgot Password?</Text>
                </AnimatedPressable>
              </>
            ) : (
              <>
                <InputField
                  label="Full Name"
                  value={name}
                  onChangeText={setName}
                  placeholder="Your full name"
                  autoCapitalize="words"
                  autoComplete="name"
                />
                <InputField
                  label="Email"
                  value={email}
                  onChangeText={setEmail}
                  placeholder="your@email.com"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                />
                <InputField
                  label="Username"
                  value={username}
                  onChangeText={(t) => setUsername(t.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                  placeholder="cosmic_wanderer"
                  autoCapitalize="none"
                  autoComplete="username"
                />
                <PasswordField
                  label="Password"
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Min. 8 characters"
                  show={showPassword}
                  onToggleShow={() => {
                    console.log('[AuthScreen] Toggle password visibility');
                    setShowPassword((v) => !v);
                  }}
                />
                <PasswordField
                  label="Confirm Password"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Repeat your password"
                  show={showConfirmPassword}
                  onToggleShow={() => {
                    console.log('[AuthScreen] Toggle confirm password visibility');
                    setShowConfirmPassword((v) => !v);
                  }}
                />
              </>
            )}

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <AnimatedPressable
              onPress={isSignIn ? handleSignIn : handleSignUp}
              disabled={loading}
              style={[styles.primaryButton, loading && styles.primaryButtonDisabled]}
            >
              <Text style={styles.primaryButtonText}>{buttonLabel}</Text>
            </AnimatedPressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

// ─── Sub-components ──────────────────────────────────────────────────────────

interface InputFieldProps {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  keyboardType?: 'default' | 'email-address' | 'numeric';
  autoComplete?: string;
}

function InputField({ label, value, onChangeText, placeholder, autoCapitalize, keyboardType, autoComplete }: InputFieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.fieldContainer}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={[styles.input, focused && styles.inputFocused]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={COLORS.textTertiary}
        autoCapitalize={autoCapitalize}
        keyboardType={keyboardType}
        autoComplete={autoComplete as any}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />
    </View>
  );
}

interface PasswordFieldProps {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  show: boolean;
  onToggleShow: () => void;
}

function PasswordField({ label, value, onChangeText, placeholder, show, onToggleShow }: PasswordFieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.fieldContainer}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={[styles.passwordRow, focused && styles.inputFocused]}>
        <TextInput
          style={styles.passwordInput}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={COLORS.textTertiary}
          secureTextEntry={!show}
          autoCapitalize="none"
          autoComplete="password"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        <TouchableOpacity onPress={onToggleShow} style={styles.eyeButton} activeOpacity={0.7}>
          {show ? (
            <EyeOff size={18} color={COLORS.textTertiary} />
          ) : (
            <Eye size={18} color={COLORS.textTertiary} />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  emoji: {
    fontSize: 56,
    marginBottom: 12,
  },
  title: {
    fontSize: 36,
    fontFamily: 'Cinzel_700Bold',
    color: COLORS.text,
    letterSpacing: 2,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.textSecondary,
    marginTop: 6,
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 4,
    marginBottom: 28,
    position: 'relative',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabIndicator: {
    position: 'absolute',
    top: 4,
    width: '48%',
    bottom: 4,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    zIndex: 1,
  },
  tabText: {
    fontSize: 14,
    fontFamily: 'Nunito_600SemiBold',
    color: COLORS.textSecondary,
  },
  tabTextActive: {
    color: '#0D0B1E',
  },
  form: {
    gap: 4,
  },
  fieldContainer: {
    marginBottom: 14,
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
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
  },
  passwordInput: {
    flex: 1,
    paddingVertical: 13,
    fontSize: 15,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.text,
  },
  eyeButton: {
    padding: 4,
  },
  forgotLink: {
    alignSelf: 'flex-end',
    marginTop: -6,
    marginBottom: 8,
  },
  forgotText: {
    fontSize: 13,
    fontFamily: 'Nunito_600SemiBold',
    color: COLORS.primary,
  },
  errorText: {
    fontSize: 13,
    fontFamily: 'Nunito_400Regular',
    color: COLORS.danger,
    textAlign: 'center',
    marginBottom: 8,
    lineHeight: 18,
  },
  primaryButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 8,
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
});
