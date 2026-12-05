import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { Avatar, Badge, Card, Muted, Score, styles } from '@/components/ui';
import { budget } from '@/lib/format';
import type { Profile } from '@/lib/types';

export function PersonCard({ person, score }: { person: Profile; score?: number }) {
  const looking = person.mode === 'has_room' ? 'Has a room' : 'Needs a room';
  return (
    <Card onPress={() => router.push({ pathname: '/person/[id]', params: { id: person.id } })}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <Avatar uri={person.avatar_url} name={person.full_name} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.h2}>
            {person.full_name}
            {person.age ? <Text style={styles.muted}>, {person.age}</Text> : null}
          </Text>
          <Muted>
            {person.occupation === 'student' ? 'Student' : 'Professional'}
            {person.org_name ? ` · ${person.org_name}` : ''}
          </Muted>
        </View>
        {score !== undefined ? <Score value={score} /> : null}
      </View>
      <View style={styles.row}>
        {person.org_verified ? <Badge label="✓ Verified org email" /> : null}
        <Badge label={looking} tone="grey" />
        <Badge label={budget(person.budget_min, person.budget_max)} tone="grey" />
      </View>
      {person.areas.length ? <Muted>Areas: {person.areas.join(', ')}</Muted> : null}
    </Card>
  );
}
