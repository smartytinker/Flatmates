import { useState } from 'react';
import { Alert, View } from 'react-native';

import { Button, Field, H1, Muted, Screen } from '@/components/ui';
import { supabase } from '@/lib/supabase';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const sendCode = async () => {
    const value = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(value)) return Alert.alert('Enter a valid email address');
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({ email: value, options: { shouldCreateUser: true } });
    setBusy(false);
    if (error) return Alert.alert('Could not send code', error.message);
    setEmail(value);
    setSent(true);
  };

  const verify = async () => {
    setBusy(true);
    const { error } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: 'email' });
    setBusy(false);
    if (error) Alert.alert('Wrong or expired code', error.message);
    // On success the root layout switches to onboarding or the app.
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={{ gap: 8, marginTop: 48 }}>
        <H1>Flatmates</H1>
        <Muted>Find verified students and professionals to share a home with. No brokers, and you never pay to say hi.</Muted>
      </View>

      {!sent ? (
        <>
          <Field
            label="Email"
            hint="Use your college or work email to get a Verified badge."
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="you@college.edu.in"
          />
          <Button title="Send login code" onPress={sendCode} loading={busy} />
        </>
      ) : (
        <>
          <Muted>We sent a 6-digit code to {email}.</Muted>
          <Field
            label="Code"
            value={code}
            onChangeText={setCode}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            maxLength={8}
            placeholder="123456"
          />
          <Button title="Verify and continue" onPress={verify} loading={busy} disabled={code.trim().length < 6} />
          <Button title="Use a different email" variant="secondary" onPress={() => { setSent(false); setCode(''); }} />
        </>
      )}
    </Screen>
  );
}
