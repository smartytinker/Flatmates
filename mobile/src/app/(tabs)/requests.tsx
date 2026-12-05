import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, RefreshControl, ScrollView, Text, View } from 'react-native';

import { Avatar, Badge, Button, Card, Chip, Empty, Loading, Muted, colors, styles } from '@/components/ui';
import { useUserId } from '@/lib/auth';
import { timeAgo } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Interest, Profile } from '@/lib/types';

type Row = Interest & { from: Profile; to: Profile };

export default function Requests() {
  const me = useUserId();
  const [tab, setTab] = useState<'received' | 'sent'>('received');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('interests')
      .select('*, from:profiles!interests_from_user_fkey(*), to:profiles!interests_to_user_fkey(*)')
      .or(`from_user.eq.${me},to_user.eq.${me}`)
      .order('created_at', { ascending: false });
    setRows((data ?? []) as Row[]);
  }, [me]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const respond = async (row: Row, status: 'accepted' | 'declined') => {
    const { error } = await supabase.from('interests').update({ status }).eq('id', row.id);
    if (error) return Alert.alert('Something went wrong', error.message);
    if (status === 'accepted') {
      const [a, b] = [row.from_user, row.to_user].sort();
      const { data } = await supabase.from('conversations').select('id').eq('user_a', a).eq('user_b', b).maybeSingle();
      if (data) return router.push({ pathname: '/chat/[id]', params: { id: data.id } });
    }
    load();
  };

  const visible = (rows ?? []).filter((r) => (tab === 'received' ? r.to_user === me : r.from_user === me));
  const pendingCount = (rows ?? []).filter((r) => r.to_user === me && r.status === 'pending').length;

  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, gap: 12 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={colors.primary}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }
    >
      <View style={styles.row}>
        <Chip label={`Received${pendingCount ? ` (${pendingCount})` : ''}`} selected={tab === 'received'} onPress={() => setTab('received')} />
        <Chip label="Sent" selected={tab === 'sent'} onPress={() => setTab('sent')} />
      </View>

      {rows === null ? (
        <Loading />
      ) : visible.length === 0 ? (
        <Empty
          title={tab === 'received' ? 'No requests yet' : 'You haven’t sent any requests'}
          body={tab === 'received' ? 'Complete your profile and post a room to get noticed.' : 'Find someone on Discover and say hi.'}
        />
      ) : (
        visible.map((r) => {
          const other = tab === 'received' ? r.from : r.to;
          return (
            <Card key={r.id} onPress={() => router.push({ pathname: '/person/[id]', params: { id: other.id } })}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Avatar uri={other.avatar_url} name={other.full_name} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.h2}>{other.full_name}</Text>
                  <Muted>
                    {other.occupation === 'student' ? 'Student' : 'Professional'}
                    {other.org_name ? ` · ${other.org_name}` : ''} · {timeAgo(r.created_at)}
                  </Muted>
                </View>
                <Badge label={r.status} tone={r.status === 'accepted' ? 'green' : 'grey'} />
              </View>
              {r.message ? <Text style={{ color: colors.text }}>“{r.message}”</Text> : null}
              {tab === 'received' && r.status === 'pending' ? (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button title="Accept" style={{ flex: 1 }} onPress={() => respond(r, 'accepted')} />
                  <Button title="Decline" variant="secondary" style={{ flex: 1 }} onPress={() => respond(r, 'declined')} />
                </View>
              ) : null}
            </Card>
          );
        })
      )}
    </ScrollView>
  );
}
