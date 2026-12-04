import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../services/api';
import { useMobileTheme } from '../theme';
import { emailError, lengthError, required } from '../utils/validation';

export function ContactScreen() {
  const { colors, styles } = useMobileTheme();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('Academic support request');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [sending, setSending] = useState(false);

  async function submit() {
    const validation = required(name, 'Full name')
      || lengthError(name, 'Full name', 2, 120)
      || emailError(email)
      || required(subject, 'Subject')
      || lengthError(subject, 'Subject', 2, 160)
      || required(message, 'Message')
      || lengthError(message, 'Message', 10, 2000);
    if (validation) {
      setError(validation);
      setConfirmation('');
      return;
    }

    setSending(true);
    setError('');
    setConfirmation('');
    try {
      const result = await api.contact({ name: name.trim(), email: email.trim(), subject: subject.trim(), message: message.trim() });
      setName('');
      setEmail('');
      setMessage('');
      setConfirmation(result.message || 'Your request has been submitted. Our academic team will follow up shortly.');
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to send your message. Please try again.');
    } finally {
      setSending(false);
    }
  }

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>Academic support</Text>
        <Text style={styles.title}>Contact StudyLink</Text>
        <Text style={[styles.subtitle, { marginTop: 8, marginBottom: 20 }]}>
          Get help with study groups, course resources, or connecting with classmates.
        </Text>

        <Text style={styles.label}>Full name</Text>
        <TextInput
          accessibilityLabel="Full name"
          style={styles.input}
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
          maxLength={120}
          returnKeyType="next"
        />
        <Text style={styles.label}>Email address</Text>
        <TextInput
          accessibilityLabel="Email address"
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          maxLength={254}
          returnKeyType="next"
        />
        <Text style={styles.label}>Subject</Text>
        <TextInput
          accessibilityLabel="Subject"
          style={styles.input}
          value={subject}
          onChangeText={setSubject}
          maxLength={160}
          returnKeyType="next"
        />
        <Text style={styles.label}>Message</Text>
        <TextInput
          accessibilityLabel="Message"
          style={[styles.input, { minHeight: 128, textAlignVertical: 'top' }]}
          value={message}
          onChangeText={setMessage}
          placeholder="Share your request or study support needs"
          placeholderTextColor={colors.muted}
          multiline
          maxLength={2000}
        />
        {error ? <Text accessibilityRole="alert" style={[styles.subtitle, { color: colors.danger, marginBottom: 12 }]}>{error}</Text> : null}
        {confirmation ? <Text accessibilityRole="text" style={[styles.subtitle, { color: colors.success, marginBottom: 12 }]}>{confirmation}</Text> : null}
        <Pressable
          accessibilityRole="button"
          style={[styles.button, sending && { opacity: 0.6 }]}
          onPress={() => void submit()}
          disabled={sending}
        >
          <Text style={styles.buttonText}>{sending ? 'Sending...' : 'Send message'}</Text>
        </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
