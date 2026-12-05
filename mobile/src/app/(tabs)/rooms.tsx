import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';

import { ListingCard } from '@/components/ListingCard';
import { Button, Chip, Empty, Field, Loading, colors, styles } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { toInt } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Listing } from '@/lib/types';

export default function Rooms() {
  const { profile } = useAuth();
  const [city, setCity] = useState(profile?.city ?? '');
  const [maxRent, setMaxRent] = useState(profile?.budget_max ? String(profile.budget_max) : '');
  const [genderOk, setGenderOk] = useState(true);
  const [listings, setListings] = useState<Listing[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    let q = supabase.from('listings').select('*').eq('is_active', true).order('created_at', { ascending: false }).limit(100);
    if (city.trim()) q = q.ilike('city', city.trim());
    const max = toInt(maxRent);
    if (max) q = q.lte('rent', max);
    if (genderOk && profile?.gender && profile.gender !== 'other') q = q.in('gender_pref', ['any', profile.gender]);
    const { data } = await q;
    setListings((data ?? []) as Listing[]);
  }, [city, maxRent, genderOk, profile?.gender]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <FlatList
      data={listings ?? []}
      keyExtractor={(l) => l.id}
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
          <Button title="+ Post a room" onPress={() => router.push('/listing/new')} />
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Field label="City" value={city} onChangeText={setCity} onSubmitEditing={load} placeholder="Any" returnKeyType="search" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Max rent (₹)" value={maxRent} onChangeText={setMaxRent} onSubmitEditing={load} keyboardType="number-pad" placeholder="Any" />
            </View>
          </View>
          <View style={styles.row}>
            <Chip label="Open to my gender" selected={genderOk} onPress={() => setGenderOk(!genderOk)} />
          </View>
        </View>
      }
      ListEmptyComponent={listings === null ? <Loading /> : <Empty title="No rooms found" body="Try a higher budget or another city." />}
      renderItem={({ item }) => <ListingCard listing={item} />}
    />
  );
}
