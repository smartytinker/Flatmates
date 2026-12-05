import { router } from 'expo-router';

import { ProfileForm } from '@/components/ProfileForm';
import { Screen } from '@/components/ui';

export default function EditProfile() {
  return (
    <Screen>
      <ProfileForm onSaved={() => router.back()} />
    </Screen>
  );
}
