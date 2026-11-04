import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useMobileTheme } from '../theme';
import { emailError, lengthError, required } from '../utils/validation';
import { platformAlert as Alert } from '../utils/dialogs';

export function AuthScreen() {
  const { colors, styles } = useMobileTheme();
  const { authMessage, signIn, signUp } = useAuth();
  const [registering, setRegistering] = useState(false);
  const [fullName, setFullName] = useState('');
  const [university, setUniversity] = useState('');
  const [program, setProgram] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit() {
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
      if (registering) await signUp(fullName, email, password, university, program);
      else await signIn(email, password);
    } catch (error) {
      Alert.alert('Unable to continue', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[styles.content, { flexGrow: 1, justifyContent: 'center' }]} keyboardShouldPersistTaps="handled">
        <Text style={{ color: colors.teal, fontWeight: '800', letterSpacing: 1, marginBottom: 10 }}>STUDYLINK MOBILE</Text>
        <Text style={styles.title}>{registering ? 'Create your account' : 'Welcome back'}</Text>
        <Text style={[styles.subtitle, { marginTop: 8, marginBottom: 28 }]}>Coordinate study groups, sessions, courses, and resources from anywhere.</Text>
        {authMessage ? <Text accessibilityRole="alert" style={[styles.subtitle, { color: colors.danger, marginBottom: 16 }]}>{authMessage}</Text> : null}
        {registering && <><Text style={styles.label}>Full name</Text><TextInput style={styles.input} value={fullName} onChangeText={setFullName} autoCapitalize="words" /></>}
        {registering && <><Text style={styles.label}>University</Text><TextInput style={styles.input} value={university} onChangeText={setUniversity} /></>}
        {registering && <><Text style={styles.label}>Programme</Text><TextInput style={styles.input} value={program} onChangeText={setProgram} /></>}
        <Text style={styles.label}>Email</Text>
        <TextInput style={styles.input} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
        <Text style={styles.label}>Password</Text>
        <TextInput style={styles.input} value={password} onChangeText={setPassword} secureTextEntry autoComplete={registering ? 'new-password' : 'password'} maxLength={128} />
        {registering ? (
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
        <Pressable style={[styles.button, busy && { opacity: 0.6 }]} onPress={submit} disabled={busy}>
          <Text style={styles.buttonText}>{busy ? 'Please wait...' : registering ? 'Create account' : 'Sign in'}</Text>
        </Pressable>
        <Pressable onPress={() => setRegistering((value) => !value)} style={{ alignItems: 'center', padding: 18 }}>
          <Text style={{ color: colors.navy, fontWeight: '700' }}>{registering ? 'Already have an account? Sign in' : 'Need an account? Register'}</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
