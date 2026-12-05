import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, View } from 'react-native';

import { ListingCard } from '@/components/ListingCard';
import { Avatar, Badge, Button, Card, H1, H2, Muted, Screen, styles } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { budget } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Listing } from '@/lib/types';

export default function Me() {
  const { profile, session } = useAuth();
  const [listings, setListings] = useState<Listing[]>([]);

  useFocusEffect(
    useCallback(() => {
      if (!profile) return;
      supabase
        .from('listings')
        .select('*')
        .eq('owner_id', profile.id)
        .order('created_at', { ascending: false })
        .then(({ data }) => setListings((data ?? []) as Listing[]));
    }, [profile]),
  );

  if (!profile) return null;

  const signOut = () =>
    Alert.alert('Sign out?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => supabase.auth.signOut() },
    ]);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Avatar uri={profile.avatar_url} name={profile.full_name} size={72} />
        <View style={{ flex: 1, gap: 4 }}>
          <H1>{profile.full_name}</H1>
          <Muted>{session?.user.email}</Muted>
        </View>
      </View>
      <View style={styles.row}>
        {profile.org_verified ? (
          <Badge label="✓ Verified org email" />
        ) : (
          <Badge label="Not verified: sign in with a college or work email" tone="grey" />
        )}
      </View>

      <Card>
        <H2>Your search</H2>
        <Muted>
          {profile.mode === 'has_room' ? 'You have a room and need a flatmate' : 'You need a room'} in {profile.city}
        </Muted>
        <Muted>Budget: {budget(profile.budget_min, profile.budget_max)}</Muted>
        <Button title="Edit profile and preferences" variant="secondary" onPress={() => router.push('/edit-profile')} />
      </Card>

      <H2>Your rooms</H2>
      {listings.length ? listings.map((l) => <ListingCard key={l.id} listing={l} />) : <Muted>You haven't posted a room.</Muted>}
      <Button title="+ Post a room" onPress={() => router.push('/listing/new')} />

      <Button title="Sign out" variant="secondary" onPress={signOut} />
    </Screen>
  );
}
