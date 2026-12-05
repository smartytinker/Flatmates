import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Loading, Muted, colors, styles } from '@/components/ui';
import { useUserId } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { Conversation, Message, Profile } from '@/lib/types';

const SCAM_HINT = /(token amount|advance|pay (first|now)|upi|gpay|paytm|phonepe|booking fee|brokerage)/i;

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useUserId();
  const [other, setOther] = useState<Profile | null>(null);
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList<Message>>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data: conv } = await supabase.from('conversations').select('*').eq('id', id).maybeSingle();
      const c = conv as Conversation | null;
      if (!c) return;
      const otherId = c.user_a === me ? c.user_b : c.user_a;
      const [{ data: p }, { data: msgs }] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', otherId).maybeSingle(),
        supabase.from('messages').select('*').eq('conversation_id', id).order('created_at', { ascending: true }).limit(500),
      ]);
      if (!active) return;
      setOther(p as Profile | null);
      setMessages((msgs ?? []) as Message[]);
    })();

    // Live updates for new messages in this conversation.
    const channel = supabase
      .channel(`chat:${id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${id}` }, (payload) => {
        const m = payload.new as Message;
        setMessages((cur) => (cur && !cur.some((x) => x.id === m.id) ? [...cur, m] : cur));
      })
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [id, me]);

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setSending(true);
    const { data, error } = await supabase.from('messages').insert({ conversation_id: id, sender_id: me, body }).select().single();
    setSending(false);
    if (error) return Alert.alert('Message not sent', error.message);
    setText('');
    setMessages((cur) => (cur && !cur.some((x) => x.id === data.id) ? [...cur, data as Message] : cur));
  };

  if (messages === null) return <Loading />;

  const scamWarning = messages.some((m) => m.sender_id !== me && SCAM_HINT.test(m.body));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['bottom']}>
      <Stack.Screen
        options={{
          title: other?.full_name ?? 'Chat',
          headerRight: () =>
            other ? (
              <Pressable onPress={() => router.push({ pathname: '/person/[id]', params: { id: other.id } })} hitSlop={10}>
                <Text style={{ color: colors.primary, fontWeight: '600' }}>Profile</Text>
              </Pressable>
            ) : null,
        }}
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
        {scamWarning ? (
          <View style={{ backgroundColor: '#FFF4E5', padding: 12 }}>
            <Text style={{ color: colors.warn }}>
              ⚠ Never pay a token amount or deposit before you've visited the flat and met the people. Report anyone who pressures you.
            </Text>
          </View>
        ) : null}
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 16, gap: 8 }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={<Muted style={{ textAlign: 'center' }}>You're connected. Say hi and plan a visit!</Muted>}
          renderItem={({ item }) => {
            const mine = item.sender_id === me;
            return (
              <View
                style={{
                  alignSelf: mine ? 'flex-end' : 'flex-start',
                  maxWidth: '80%',
                  backgroundColor: mine ? colors.primary : colors.card,
                  borderWidth: mine ? 0 : 1,
                  borderColor: colors.border,
                  borderRadius: 14,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                }}
              >
                <Text style={{ color: mine ? '#fff' : colors.text, fontSize: 15 }}>{item.body}</Text>
              </View>
            );
          }}
        />
        <View style={{ flexDirection: 'row', gap: 8, padding: 12, borderTopWidth: 1, borderColor: colors.border, backgroundColor: colors.card }}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Message"
            placeholderTextColor={colors.muted}
            style={[styles.input, { flex: 1, paddingVertical: 8 }]}
            multiline
            maxLength={2000}
          />
          <Pressable
            onPress={send}
            disabled={sending || !text.trim()}
            style={{ justifyContent: 'center', paddingHorizontal: 14, borderRadius: 10, backgroundColor: colors.primary, opacity: sending || !text.trim() ? 0.5 : 1 }}
          >
            <Text style={{ color: '#fff', fontWeight: '600' }}>Send</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
