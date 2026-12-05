import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';

import { PersonCard } from '@/components/PersonCard';
import { Chip, Empty, Field, Loading, Muted, colors } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { Profile } from '@/lib/types';

type Row = { profile: Profile; score: number };

export default function Discover() {
  const { profile } = useAuth();
  const [city, setCity] = useState(profile?.city ?? '');
  const [lookingFor, setLookingFor] = useState<'all' | 'has_room' | 'needs_room'>('all');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('discover_people', { p_city: city.trim() || null, p_limit: 100 });
    if (!error) setRows((data ?? []) as Row[]);
  }, [city]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const visible = (rows ?? []).filter(
    (r) => (lookingFor === 'all' || r.profile.mode === lookingFor) && (!verifiedOnly || r.profile.org_verified),
  );

  return (
    <FlatList
      data={visible}
      keyExtractor={(r) => r.profile.id}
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
      ListHeaderComponent={
        <View style={{ gap: 10, marginBottom: 4 }}>
          <Field label="City" value={city} onChangeText={setCity} onSubmitEditing={load} returnKeyType="search" placeholder="Any city" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Chip label="Everyone" selected={lookingFor === 'all'} onPress={() => setLookingFor('all')} />
            <Chip label="Has a room" selected={lookingFor === 'has_room'} onPress={() => setLookingFor('has_room')} />
            <Chip label="Needs a room" selected={lookingFor === 'needs_room'} onPress={() => setLookingFor('needs_room')} />
            <Chip label="✓ Verified only" selected={verifiedOnly} onPress={() => setVerifiedOnly(!verifiedOnly)} />
          </View>
          <Muted>Best matches first, based on your lifestyle answers, budget and gender preference.</Muted>
        </View>
      }
      ListEmptyComponent={rows === null ? <Loading /> : <Empty title="No matches yet" body="Try another city or clear filters. New people join every day." />}
      renderItem={({ item }) => <PersonCard person={item.profile} score={item.score} />}
    />
  );
}
