import { ProfileForm } from '@/components/ProfileForm';
import { Button, Muted, Screen } from '@/components/ui';
import { supabase } from '@/lib/supabase';

export default function Onboarding() {
  // On save the profile becomes onboarded and the root layout opens the app.
  return (
    <Screen>
      <Muted>Takes about two minutes. Your answers power your match scores.</Muted>
      <ProfileForm />
      <Button title="Sign out" variant="secondary" onPress={() => supabase.auth.signOut()} />
    </Screen>
  );
}
