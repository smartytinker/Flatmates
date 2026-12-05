import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, View } from 'react-native';

import { Button, Field, Muted } from '@/components/ui';
import { useUserId } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { Interest } from '@/lib/types';

/**
 * Send interest to another user, or open the chat once they've accepted.
 * Chat only opens after mutual consent, which keeps spam and harassment down.
 */
export function ConnectButton({ otherId, listingId }: { otherId: string; listingId?: string }) {
  const me = useUserId();
  const [sent, setSent] = useState<Interest | null>(null);
  const [received, setReceived] = useState<Interest | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const [{ data: interests }, { data: conv }] = await Promise.all([
      supabase
        .from('interests')
        .select('*')
        .or(`and(from_user.eq.${me},to_user.eq.${otherId}),and(from_user.eq.${otherId},to_user.eq.${me})`),
      supabase
        .from('conversations')
        .select('id')
        .eq('user_a', me < otherId ? me : otherId)
        .eq('user_b', me < otherId ? otherId : me)
        .maybeSingle(),
    ]);
    const list = (interests ?? []) as Interest[];
    setSent(list.find((i) => i.from_user === me) ?? null);
    setReceived(list.find((i) => i.to_user === me) ?? null);
    setConversationId(conv?.id ?? null);
    setLoaded(true);
  }, [me, otherId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (!loaded || otherId === me) return null;

  if (conversationId) {
    return <Button title="Message" onPress={() => router.push({ pathname: '/chat/[id]', params: { id: conversationId } })} />;
  }

  if (received?.status === 'pending') {
    const respond = async (status: 'accepted' | 'declined') => {
      setBusy(true);
      const { error } = await supabase.from('interests').update({ status }).eq('id', received.id);
      setBusy(false);
      if (error) return Alert.alert('Something went wrong', error.message);
      load();
    };
    return (
      <View style={{ gap: 8 }}>
        <Muted>They want to connect{received.message ? `: “${received.message}”` : '.'}</Muted>
        <Button title="Accept and chat" onPress={() => respond('accepted')} loading={busy} />
        <Button title="Decline" variant="secondary" onPress={() => respond('declined')} disabled={busy} />
      </View>
    );
  }

  if (sent) {
    return (
      <Button
        title={sent.status === 'declined' ? 'Not a match this time' : 'Request sent: waiting for reply'}
        variant="secondary"
        disabled
        onPress={() => {}}
      />
    );
  }

  const send = async () => {
    setBusy(true);
    const { error } = await supabase
      .from('interests')
      .insert({ from_user: me, to_user: otherId, listing_id: listingId ?? null, message: note.trim() || null });
    setBusy(false);
    if (error) return Alert.alert('Could not send', error.message);
    load();
  };

  return (
    <View style={{ gap: 8 }}>
      <Field label="Say hi (optional)" value={note} onChangeText={setNote} maxLength={300} placeholder="Hi! I work nearby and I'm moving in January." />
      <Button title="Send request to connect" onPress={send} loading={busy} />
      <Muted>You can chat once they accept. Your email and phone stay private.</Muted>
    </View>
  );
}
