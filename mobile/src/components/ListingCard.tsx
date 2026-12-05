import { router } from 'expo-router';
import { Image, Text, View } from 'react-native';

import { Badge, Card, Muted, colors, styles } from '@/components/ui';
import { rupees, shortDate } from '@/lib/format';
import type { Listing } from '@/lib/types';

export function ListingCard({ listing }: { listing: Listing }) {
  return (
    <Card onPress={() => router.push({ pathname: '/listing/[id]', params: { id: listing.id } })} style={{ padding: 0, overflow: 'hidden' }}>
      {listing.photos[0] ? (
        <Image source={{ uri: listing.photos[0] }} style={{ width: '100%', height: 170 }} resizeMode="cover" />
      ) : null}
      <View style={{ padding: 14, gap: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <Text style={[styles.h2, { flex: 1 }]} numberOfLines={1}>
            {listing.title}
          </Text>
          <Text style={[styles.h2, { color: colors.primary }]}>{rupees(listing.rent)}</Text>
        </View>
        <Muted>
          {listing.area}, {listing.city} · {listing.room_type === 'private' ? 'Private room' : 'Shared room'}
          {listing.bhk ? ` in ${listing.bhk}BHK` : ''}
        </Muted>
        <View style={styles.row}>
          <Badge label={`From ${shortDate(listing.available_from)}`} tone="grey" />
          {listing.gender_pref !== 'any' ? <Badge label={`${listing.gender_pref === 'female' ? 'Female' : 'Male'} only`} tone="grey" /> : null}
          {!listing.is_active ? <Badge label="Hidden" tone="grey" /> : null}
        </View>
      </View>
    </Card>
  );
}
