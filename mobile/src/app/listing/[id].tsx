import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Dimensions, Image, ScrollView, Text, View } from 'react-native';

import { ConnectButton } from '@/components/ConnectButton';
import { PersonCard } from '@/components/PersonCard';
import { Badge, Button, Card, Empty, H1, H2, Loading, Muted, Screen, colors, styles } from '@/components/ui';
import { useUserId } from '@/lib/auth';
import { rupees, shortDate } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Listing, Profile } from '@/lib/types';

const FURNISHING = { unfurnished: 'Unfurnished', semi: 'Semi-furnished', full: 'Fully furnished' } as const;

export default function ListingDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useUserId();
  const [listing, setListing] = useState<Listing | null | undefined>(undefined);
  const [owner, setOwner] = useState<Profile | null>(null);
  const [score, setScore] = useState<number | undefined>();

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('listings').select('*').eq('id', id).maybeSingle();
      const l = data as Listing | null;
      setListing(l);
      if (!l) return;
      const [{ data: o }, { data: s }] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', l.owner_id).maybeSingle(),
        l.owner_id === me ? Promise.resolve({ data: undefined }) : supabase.rpc('my_compatibility', { other: l.owner_id }),
      ]);
      setOwner(o as Profile | null);
      setScore(typeof s === 'number' ? s : undefined);
    })();
  }, [id, me]);

  if (listing === undefined) return <Loading />;
  if (listing === null) return <Empty title="Room not found" body="It may have been taken down." />;

  const mine = listing.owner_id === me;
  const width = Dimensions.get('window').width;

  const toggleActive = async () => {
    const { error } = await supabase.from('listings').update({ is_active: !listing.is_active }).eq('id', listing.id);
    if (error) return Alert.alert('Could not update', error.message);
    setListing({ ...listing, is_active: !listing.is_active });
  };

  const remove = () =>
    Alert.alert('Delete this room?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase.from('listings').delete().eq('id', listing.id);
          if (error) return Alert.alert('Could not delete', error.message);
          router.back();
        },
      },
    ]);

  return (
    <Screen>
      {listing.photos.length ? (
        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }}>
          {listing.photos.map((uri) => (
            <Image key={uri} source={{ uri }} style={{ width, height: 260 }} resizeMode="cover" />
          ))}
        </ScrollView>
      ) : null}

      <View style={{ gap: 6 }}>
        <H1>{listing.title}</H1>
        <Muted>
          {listing.area}, {listing.city}
        </Muted>
        <Text style={[styles.h2, { color: colors.primary }]}>
          {rupees(listing.rent)}/month{listing.deposit ? <Text style={styles.muted}> · deposit {rupees(listing.deposit)}</Text> : null}
        </Text>
      </View>

      <View style={styles.row}>
        <Badge label={listing.room_type === 'private' ? 'Private room' : 'Shared room'} tone="grey" />
        {listing.bhk ? <Badge label={`${listing.bhk}BHK`} tone="grey" /> : null}
        <Badge label={FURNISHING[listing.furnishing]} tone="grey" />
        <Badge label={`Available ${shortDate(listing.available_from)}`} tone="grey" />
        <Badge label={listing.gender_pref === 'any' ? 'Open to all' : `${listing.gender_pref === 'female' ? 'Female' : 'Male'} only`} tone="grey" />
      </View>

      {listing.amenities.length ? (
        <Card>
          <H2>Amenities</H2>
          <Muted>{listing.amenities.join(' · ')}</Muted>
        </Card>
      ) : null}

      {listing.description ? (
        <Card>
          <H2>About this place</H2>
          <Text style={{ fontSize: 15, lineHeight: 22, color: colors.text }}>{listing.description}</Text>
        </Card>
      ) : null}

      {mine ? (
        <View style={{ gap: 8 }}>
          <Button title={listing.is_active ? 'Hide listing (room taken)' : 'Show listing again'} variant="secondary" onPress={toggleActive} />
          <Button title="Delete listing" variant="danger" onPress={remove} />
        </View>
      ) : (
        <>
          <H2>Listed by</H2>
          {owner ? <PersonCard person={owner} score={score} /> : null}
          <ConnectButton otherId={listing.owner_id} listingId={listing.id} />
          <Button
            title="Report this listing"
            variant="secondary"
            onPress={() => router.push({ pathname: '/report', params: { listingId: listing.id, userId: listing.owner_id } })}
          />
        </>
      )}
    </Screen>
  );
}
