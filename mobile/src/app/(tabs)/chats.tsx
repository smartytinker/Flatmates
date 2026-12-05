import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, Text, View } from 'react-native';

import { Avatar, Card, Empty, Loading, Muted, colors, styles } from '@/components/ui';
import { useUserId } from '@/lib/auth';
import { timeAgo } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Conversation, Profile } from '@/lib/types';

type Row = Conversation & { a: Profile; b: Profile };

export default function Chats() {
  const me = useUserId();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('conversations')
      .select('*, a:profiles!conversations_user_a_fkey(*), b:profiles!conversations_user_b_fkey(*)')
      .order('last_message_at', { ascending: false });
    setRows((data ?? []) as Row[]);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <FlatList
      data={rows ?? []}
      keyExtractor={(r) => r.id}
      contentContainerStyle={{ padding: 16, gap: 10 }}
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
      ListEmptyComponent={rows === null ? <Loading /> : <Empty title="No chats yet" body="Chats open when someone accepts your request, or you accept theirs." />}
      renderItem={({ item }) => {
        const other = item.user_a === me ? item.b : item.a;
        return (
          <Card onPress={() => router.push({ pathname: '/chat/[id]', params: { id: item.id } })}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar uri={other.avatar_url} name={other.full_name} />
              <View style={{ flex: 1 }}>
                <Text style={styles.h2}>{other.full_name}</Text>
                <Muted>{other.org_name ?? (other.occupation === 'student' ? 'Student' : 'Professional')}</Muted>
              </View>
              <Muted>{timeAgo(item.last_message_at)}</Muted>
            </View>
          </Card>
        );
      }}
    />
  );
}
