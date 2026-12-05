import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { ConnectButton } from '@/components/ConnectButton';
import { ListingCard } from '@/components/ListingCard';
import { Avatar, Badge, Button, Card, Empty, H1, H2, Loading, Muted, Score, Screen, colors, styles } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { budget, shortDate } from '@/lib/format';
import { QUIZ, explainMatch } from '@/lib/quiz';
import { supabase } from '@/lib/supabase';
import type { Listing, Profile } from '@/lib/types';

export default function PersonDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile: me } = useAuth();
  const [person, setPerson] = useState<Profile | null | undefined>(undefined);
  const [score, setScore] = useState<number | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);

  useEffect(() => {
    (async () => {
      const [{ data: p }, { data: s }, { data: l }] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', id).maybeSingle(),
        supabase.rpc('my_compatibility', { other: id }),
        supabase.from('listings').select('*').eq('owner_id', id).eq('is_active', true),
      ]);
      setPerson(p as Profile | null);
      setScore(typeof s === 'number' ? s : null);
      setListings((l ?? []) as Listing[]);
    })();
  }, [id]);

  if (person === undefined || !me) return <Loading />;
  if (person === null) return <Empty title="Profile not available" />;

  const { same, clash } = explainMatch(me.quiz, person.quiz);

  const block = () =>
    Alert.alert(`Block ${person.full_name}?`, 'They will not be able to message or find you, and you will not see them.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Block',
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase.from('blocks').insert({ blocker: me.id, blocked: person.id });
          if (error && error.code !== '23505') return Alert.alert('Could not block', error.message);
          router.back();
        },
      },
    ]);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Avatar uri={person.avatar_url} name={person.full_name} size={80} />
        <View style={{ flex: 1, gap: 4 }}>
          <H1>{person.full_name}</H1>
          <Muted>
            {[person.age, person.occupation === 'student' ? 'Student' : 'Professional', person.org_name].filter(Boolean).join(' · ')}
          </Muted>
        </View>
        {score !== null ? <Score value={score} /> : null}
      </View>

      <View style={styles.row}>
        {person.org_verified ? <Badge label="✓ Verified org email" /> : <Badge label="Email not from a college or company" tone="grey" />}
        <Badge label={person.mode === 'has_room' ? 'Has a room' : 'Needs a room'} tone="grey" />
      </View>

      {person.bio ? <Text style={{ fontSize: 15, lineHeight: 22, color: colors.text }}>{person.bio}</Text> : null}

      <Card>
        <H2>Looking for</H2>
        <Muted>City: {person.city ?? '—'}</Muted>
        {person.areas.length ? <Muted>Areas: {person.areas.join(', ')}</Muted> : null}
        <Muted>Budget: {budget(person.budget_min, person.budget_max)}</Muted>
        <Muted>Move-in: {shortDate(person.move_in)}</Muted>
      </Card>

      <Card>
        <H2>Why you match</H2>
        {same.length ? same.map((s) => <Text key={s} style={{ color: colors.primary }}>✓ {s}</Text>) : <Muted>No identical answers.</Muted>}
        {clash.map((c) => (
          <Text key={c} style={{ color: colors.warn }}>
            ⚠ {c}
          </Text>
        ))}
      </Card>

      <Card>
        <H2>Lifestyle</H2>
        {QUIZ.map((q) =>
          person.quiz[q.key] !== undefined ? (
            <View key={q.key} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Muted>
                {q.label}
                {person.priorities.includes(q.key) ? ' ★' : ''}
              </Muted>
              <Text style={{ color: colors.text }}>{q.options[person.quiz[q.key]]}</Text>
            </View>
          ) : null,
        )}
      </Card>

      {listings.length ? (
        <>
          <H2>Their rooms</H2>
          {listings.map((l) => (
            <ListingCard key={l.id} listing={l} />
          ))}
        </>
      ) : null}

      {person.id !== me.id ? (
        <>
          <ConnectButton otherId={person.id} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button
              title="Report"
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() => router.push({ pathname: '/report', params: { userId: person.id } })}
            />
            <Button title="Block" variant="secondary" style={{ flex: 1 }} onPress={block} />
          </View>
        </>
      ) : null}
    </Screen>
  );
}
