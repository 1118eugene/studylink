import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { useAuth } from '../context/AuthContext';
import { useMobileTheme } from '../theme';
import { api } from '../services/api';
import { emailError, lengthError, required } from '../utils/validation';
import { platformAlert as Alert } from '../utils/dialogs';
import { loadSavedEmail, saveEmail } from '../services/storage';
import type { MainNavigation } from '../navigation/types';

WebBrowser.maybeCompleteAuthSession();

type GoogleSignInControlProps = {
  busy: boolean;
  label: string;
  onBeforePrompt: () => boolean;
  onBusyChange: (busy: boolean) => void;
  onCredential: (credential: string) => Promise<void>;
};

function GoogleSignInControl({
  busy,
  label,
  onBeforePrompt,
  onBusyChange,
  onCredential,
}: GoogleSignInControlProps) {
  const { colors, styles } = useMobileTheme();
  const responseHandled = useRef(false);
  const [googleRequest, googleResponse, promptGoogle] = Google.useIdTokenAuthRequest({
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  });

  useEffect(() => {
    if (!googleResponse) return;
    if (googleResponse.type !== 'success') {
      onBusyChange(false);
      if (googleResponse.type === 'error') {
        Alert.alert('Google sign-in unavailable', googleResponse.error?.message || 'Please try again or use email sign-in.');
      }
      return;
    }
    if (responseHandled.current) return;
    responseHandled.current = true;

    const credential = googleResponse.params.id_token;
    if (!credential) {
      onBusyChange(false);
      Alert.alert('Google sign-in failed', 'Google did not return an identity token. Please try again.');
      return;
    }

    onCredential(credential).finally(() => onBusyChange(false));
  }, [googleResponse, onBusyChange, onCredential]);

  async function continueWithGoogle() {
    if (!googleRequest) {
      Alert.alert('Google sign-in unavailable', 'Google sign-in is not configured for this app. Use email and password instead.');
      return;
    }
    if (!onBeforePrompt()) return;

    responseHandled.current = false;
    try {
      const result = await promptGoogle();
      if (result.type !== 'success') onBusyChange(false);
    } catch (error) {
      onBusyChange(false);
      Alert.alert('Google sign-in unavailable', error instanceof Error ? error.message : 'Please try again.');
    }
  }

  return (
    <Pressable
      accessibilityRole="button"
      style={[styles.secondaryButton, busy && { opacity: 0.6 }]}
      onPress={continueWithGoogle}
      disabled={busy || !googleRequest}
    >
      <Text style={styles.secondaryButtonText}>{label}</Text>
    </Pressable>
  );
}

export function AuthScreen() {
  const { colors, styles } = useMobileTheme();
  const navigation = useNavigation<MainNavigation>();
  const { authMessage, signIn, signUp, signInWithGoogle } = useAuth();
  const [registering, setRegistering] = useState(false);
  const [portal, setPortal] = useState<'student' | 'admin'>('student');
  const [fullName, setFullName] = useState('');
  const [university, setUniversity] = useState('');
  const [program, setProgram] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [recoveryMessage, setRecoveryMessage] = useState('');
  const emailEdited = useRef(false);
  const googleClientConfigured = Platform.OS === 'android'
    ? Boolean(process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID)
    : Platform.OS === 'ios'
      ? Boolean(process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID)
      : Boolean(process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID);
  const googleButtonLabel = busy
    ? 'Please wait...'
    : registering
      ? 'Sign up with Google'
      : portal === 'admin'
        ? 'Admin sign in with Google'
        : 'Sign in with Google';

  useEffect(() => {
    let active = true;
    loadSavedEmail().then((savedEmail) => {
      if (active && !emailEdited.current && savedEmail) setEmail(savedEmail);
    }).catch(() => {
      if (active) Alert.alert('Unable to load saved email', 'Please enter your email address again.');
    });
    return () => { active = false; };
  }, []);

  async function rememberEmail(value: string) {
    await saveEmail(value.trim());
  }

  async function submit() {
    try {
      await rememberEmail(email);
    } catch {
      Alert.alert('Unable to save email', 'Your email could not be saved on this device.');
      return;
    }

    const passwordIsStrong = password.length >= 12
      && /[a-z]/.test(password)
      && /[A-Z]/.test(password)
      && /[0-9]/.test(password)
      && /[^A-Za-z0-9]/.test(password);
    const validation = emailError(email)
      || required(password, 'Password')
      || (registering ? required(fullName, 'Full name') : '')
      || (registering ? required(university, 'University') : '')
      || (registering ? required(program, 'Programme') : '')
      || (registering && !passwordIsStrong ? 'Use at least 12 characters with uppercase and lowercase letters, a number, and a symbol.' : '')
      || (registering && !privacyAccepted ? 'Please confirm the privacy notice before creating your account.' : '');
    if (validation) {
      Alert.alert('Check your details', validation);
      return;
    }
    setBusy(true);
    try {
      if (registering) await signUp(fullName, email, password, university, program, privacyAccepted);
      else await signIn(email, password, portal);
    } catch (error) {
      Alert.alert('Unable to continue', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const beginGoogleSignIn = useCallback(() => {
    if (registering) {
      const validation = required(university, 'University')
        || required(program, 'Programme')
        || (!privacyAccepted ? 'Please confirm the privacy notice before creating your account.' : '');
      if (validation) {
        Alert.alert('Check your details', validation);
        return false;
      }
    }

    setBusy(true);
    return true;
  }, [privacyAccepted, program, registering, university]);

  const finishGoogleSignIn = useCallback(async (credential: string) => {
    const profile = registering
      ? { university: university.trim(), program: program.trim(), privacyAccepted }
      : undefined;
    try {
      await signInWithGoogle(credential, portal, profile);
    } catch (error) {
      Alert.alert('Unable to continue', error instanceof Error ? error.message : 'Please try again.');
    }
  }, [portal, privacyAccepted, program, registering, signInWithGoogle, university]);

  async function requestPasswordReset() {
    const validation = emailError(email);
    if (validation) {
      Alert.alert('Check your email', validation);
      return;
    }

    setBusy(true);
    setRecoveryMessage('');
    try {
      const result = await api.requestPasswordReset(email.trim());
      setRecoveryMessage(result.message);
    } catch (error) {
      Alert.alert('Unable to request a reset', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[styles.content, { flexGrow: 1, justifyContent: 'center' }]} keyboardShouldPersistTaps="handled">
        <Text style={{ color: colors.teal, fontWeight: '800', letterSpacing: 1, marginBottom: 10 }}>STUDYLINK MOBILE</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 18 }}>
          {(['student', 'admin'] as const).map((option) => (
            <Pressable
              key={option}
              accessibilityRole="tab"
              accessibilityState={{ selected: portal === option }}
              onPress={() => {
                setPortal(option);
                if (option === 'admin') setRegistering(false);
                setPassword('');
                setPasswordVisible(false);
                setRecovering(false);
                setRecoveryMessage('');
                setBusy(false);
              }}
              style={{
                flex: 1,
                minHeight: 44,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 22,
                backgroundColor: portal === option ? colors.navy : colors.surface,
                borderWidth: 1,
                borderColor: portal === option ? colors.navy : colors.border,
              }}
            >
              <Text style={{ color: portal === option ? '#FFFFFF' : colors.navy, fontWeight: '800' }}>
                {option === 'student' ? 'Student' : 'Administrator'}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.title}>{registering ? 'Create your account' : 'Welcome back'}</Text>
        <Text style={[styles.subtitle, { marginTop: 8, marginBottom: 28 }]}>
          {recovering
            ? 'Enter your account email and we will send a one-time password reset link if it matches.'
            : portal === 'admin'
              ? 'Sign in to manage users, reports, audit events, and workspace health.'
              : 'Coordinate study groups, sessions, courses, and resources from anywhere.'}
        </Text>
        {authMessage ? <Text accessibilityRole="alert" style={[styles.subtitle, { color: colors.danger, marginBottom: 16 }]}>{authMessage}</Text> : null}
        {registering && <><Text style={styles.label}>Full name</Text><TextInput style={styles.input} value={fullName} onChangeText={setFullName} autoCapitalize="words" /></>}
        {registering && <><Text style={styles.label}>University</Text><TextInput style={styles.input} value={university} onChangeText={setUniversity} /></>}
        {registering && <><Text style={styles.label}>Programme</Text><TextInput style={styles.input} value={program} onChangeText={setProgram} /></>}
        <Text style={styles.label}>Email</Text>
        <TextInput
          style={styles.input}
          accessibilityLabel={`${portal === 'admin' ? 'Administrator' : 'Student'} email address`}
          value={email}
          placeholder="Enter your email"
          onChangeText={(value) => {
            emailEdited.current = true;
            setEmail(value);
          }}
          onBlur={() => {
            rememberEmail(email).catch(() => {
              Alert.alert('Unable to save email', 'Your email could not be saved on this device.');
            });
          }}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
        />
        {!recovering ? (
          <>
            <Text style={[styles.subtitle, { marginTop: -6, marginBottom: 10 }]}>Your email is remembered on this device. Your password is never saved.</Text>
            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              accessibilityLabel={`${portal === 'admin' ? 'Administrator' : 'Student'} password`}
              value={password}
              onChangeText={setPassword}
              placeholder="Enter your password"
              secureTextEntry={!passwordVisible}
              autoComplete={registering ? 'new-password' : 'password'}
              returnKeyType="done"
              onSubmitEditing={() => { void submit(); }}
              maxLength={128}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={passwordVisible ? 'Hide password' : 'Show password'}
              accessibilityState={{ selected: passwordVisible }}
              onPress={() => setPasswordVisible((visible) => !visible)}
              style={{ alignSelf: 'flex-end', paddingVertical: 8 }}
            >
              <Text style={{ color: colors.navy, fontWeight: '700' }}>
                {passwordVisible ? 'Hide password' : 'Show password'}
              </Text>
            </Pressable>
          </>
        ) : recoveryMessage ? (
          <Text style={[styles.subtitle, { marginBottom: 16 }]}>{recoveryMessage}</Text>
        ) : null}
        {registering && !recovering ? (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: privacyAccepted }}
            onPress={() => setPrivacyAccepted((accepted) => !accepted)}
            style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 12 }}
          >
            <Text style={{ color: colors.navy, fontWeight: '800' }}>{privacyAccepted ? '☑' : '☐'}</Text>
            <Text style={[styles.subtitle, { flex: 1 }]}>
              I understand StudyLink stores my profile, course activity, and shared academic materials for study coordination. I can update, export, or delete my account data from my profile.
            </Text>
          </Pressable>
        ) : null}
        {recovering ? (
          <>
            <Pressable style={[styles.button, busy && { opacity: 0.6 }]} onPress={requestPasswordReset} disabled={busy}>
              <Text style={styles.buttonText}>{busy ? 'Please wait...' : 'Send reset link'}</Text>
            </Pressable>
            <Pressable onPress={() => { setRecovering(false); setRecoveryMessage(''); }} disabled={busy} style={{ alignItems: 'center', padding: 18 }}>
              <Text style={{ color: colors.navy, fontWeight: '700' }}>Back to sign in</Text>
            </Pressable>
          </>
        ) : (
          <>
            {!registering ? (
              <Pressable onPress={() => setRecovering(true)} disabled={busy} style={{ alignItems: 'flex-end', paddingVertical: 8 }}>
                <Text style={{ color: colors.navy, fontWeight: '700' }}>Forgot your password?</Text>
              </Pressable>
            ) : null}
            <Pressable style={[styles.button, busy && { opacity: 0.6 }]} onPress={submit} disabled={busy}>
              <Text style={styles.buttonText}>{busy ? 'Please wait...' : registering ? 'Create account' : 'Sign in'}</Text>
            </Pressable>
            <Text style={[styles.subtitle, { textAlign: 'center', marginVertical: 16 }]}>OR</Text>
            {googleClientConfigured ? (
              <GoogleSignInControl
                busy={busy}
                label={googleButtonLabel}
                onBeforePrompt={beginGoogleSignIn}
                onBusyChange={setBusy}
                onCredential={finishGoogleSignIn}
              />
            ) : (
              <>
                <Pressable
                  accessibilityRole="button"
                  style={[styles.secondaryButton, busy && { opacity: 0.6 }]}
                  disabled
                >
                  <Text style={styles.secondaryButtonText}>{googleButtonLabel}</Text>
                </Pressable>
                <Text style={[styles.subtitle, { textAlign: 'center', marginTop: 8 }]}>Google sign-in is not configured in this build. Email sign-in is available.</Text>
              </>
            )}
            {portal === 'student' ? (
              <Pressable onPress={() => setRegistering((value) => !value)} disabled={busy} style={{ alignItems: 'center', padding: 18 }}>
                <Text style={{ color: colors.navy, fontWeight: '700' }}>{registering ? 'Already have an account? Sign in' : 'Need an account? Register'}</Text>
              </Pressable>
            ) : null}
          </>
        )}
        <Pressable onPress={() => navigation.navigate('Contact')} style={{ alignItems: 'center', minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ color: colors.navy, fontWeight: '700' }}>Contact student support</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
