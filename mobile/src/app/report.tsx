import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { Button, Choice, Field, Muted, Screen } from '@/components/ui';
import { useUserId } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { ReportReason } from '@/lib/types';

const REASONS: { value: ReportReason; label: string }[] = [
  { value: 'fake', label: 'Fake profile or listing' },
  { value: 'broker', label: 'Broker / charging a fee' },
  { value: 'scam', label: 'Asked for money upfront' },
  { value: 'harassment', label: 'Harassment' },
  { value: 'inappropriate', label: 'Inappropriate content' },
  { value: 'other', label: 'Other' },
];

export default function Report() {
  const { userId, listingId } = useLocalSearchParams<{ userId?: string; listingId?: string }>();
  const me = useUserId();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!reason) return Alert.alert('Pick a reason');
    setBusy(true);
    const { error } = await supabase.from('reports').insert({
      reporter_id: me,
      reported_user: userId ?? null,
      listing_id: listingId ?? null,
      reason,
      details: details.trim() || null,
    });
    setBusy(false);
    if (error) return Alert.alert('Could not send report', error.message);
    Alert.alert('Thanks for reporting', 'We review every report. You can also block this person from their profile.');
    router.back();
  };

  return (
    <Screen>
      <Muted>Reports are confidential. The other person won't know who reported them.</Muted>
      <Choice label="What's wrong?" options={REASONS} value={reason} onChange={setReason} />
      <Field label="Details (optional)" value={details} onChangeText={setDetails} multiline maxLength={1000} />
      <Button title="Send report" variant="danger" onPress={submit} loading={busy} />
    </Screen>
  );
}
