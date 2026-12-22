import { formatPrice, formatTime, timeAgo, type Conversation, type Message } from '@sangtay/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { CheckCheck, SendHorizontal } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Media } from '@/components/Media';
import { Avatar, Loading, Row, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useMessages } from '@/lib/queries';
import { getSocket } from '@/lib/socket';
import { fonts, radius, spacing, useColors } from '@/lib/theme';

const SUGGESTIONS = ['Còn hàng không bạn?', 'Mình lấy giá này nhé', 'Hẹn xem hàng lúc nào được?', 'Cảm ơn bạn!'];

export default function ChatThread() {
  const c = useColors();
  const qc = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, token } = useAuth();
  const conv = useQuery({ queryKey: ['conversation', id], queryFn: () => api<Conversation>(`/conversations/${id}`), enabled: Boolean(id) });
  const msgs = useMessages(id);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const listRef = useRef<FlatList<Message>>(null);

  const send = useMutation({
    mutationFn: (body: string) => api<Message>(`/conversations/${id}/messages`, { body: { body } }),
    onSuccess: (m) => {
      qc.setQueryData<Message[]>(['messages', id], (old) => (old && !old.some((x) => x.id === m.id) ? [...old, m] : old));
      void qc.invalidateQueries({ queryKey: ['conversations'] });
    },
  });

  // Đánh dấu đã đọc + lắng nghe "đang nhập"
  useEffect(() => {
    if (!id || !token) return;
    void api(`/conversations/${id}/read`, { method: 'POST' }).then(() => {
      void qc.invalidateQueries({ queryKey: ['unread'] });
      void qc.invalidateQueries({ queryKey: ['conversations'] });
    });
    const s = getSocket(token);
    let timer: ReturnType<typeof setTimeout>;
    const onTyping = (p: { conversationId: string }) => {
      if (p.conversationId !== id) return;
      setTyping(true);
      clearTimeout(timer);
      timer = setTimeout(() => setTyping(false), 2500);
    };
    s.on('typing', onTyping);
    return () => {
      s.off('typing', onTyping);
      clearTimeout(timer);
    };
  }, [id, token, qc, msgs.data?.length]);

  const submit = (body = text) => {
    const b = body.trim();
    if (!b) return;
    send.mutate(b);
    setText('');
  };

  const other = conv.data?.other;
  const data = [...(msgs.data ?? [])].reverse();

  return (
    <View style={{ flex: 1, backgroundColor: c.bgPage }}>
      <Stack.Screen
        options={{
          headerTitle: () =>
            other ? (
              <Row gap={10}>
                <Avatar name={other.name} url={other.avatarUrl} size={32} />
                <View>
                  <T v="h3">{other.name}</T>
                  <T v="caption" tone={typing ? 'brand' : 'tertiary'}>{typing ? 'Đang nhập…' : `Hoạt động ${timeAgo(other.lastActiveAt)}`}</T>
                </View>
              </Row>
            ) : null,
        }}
      />
      {conv.data ? (
        <Pressable
          onPress={() => router.push({ pathname: '/listing/[id]', params: { id: conv.data.listing.id } })}
          style={{ flexDirection: 'row', gap: 10, alignItems: 'center', padding: spacing.md, backgroundColor: c.bgSurface, borderBottomWidth: 1, borderColor: c.borderDefault }}
        >
          <Media url={conv.data.listing.image} style={{ width: 44, height: 44, borderRadius: radius.sm }} iconSize={18} />
          <View style={{ flex: 1 }}>
            <T v="smallM" numberOfLines={1}>{conv.data.listing.title}</T>
            <T v="price" tone="price">{formatPrice(conv.data.listing.price)}</T>
          </View>
          {conv.data.role === 'buyer' && conv.data.listing.status === 'active' ? (
            <Pressable onPress={() => router.push({ pathname: '/checkout/[id]', params: { id: conv.data.listing.id } })} style={{ backgroundColor: c.bgBrand, borderRadius: radius.sm, paddingHorizontal: 12, height: 32, justifyContent: 'center' }}>
              <T v="smallM" tone="onBrand">Mua ngay</T>
            </Pressable>
          ) : null}
        </Pressable>
      ) : null}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={100}>
        {msgs.isLoading ? (
          <Loading />
        ) : (
          <FlatList
            ref={listRef}
            inverted
            data={data}
            keyExtractor={(m) => m.id}
            contentContainerStyle={{ padding: spacing.lg, gap: 6 }}
            renderItem={({ item: m, index }) => {
              const mine = m.senderId === user?.id;
              const isLastMine = mine && index === data.findIndex((x) => x.senderId === user?.id);
              return (
                <View style={{ alignItems: mine ? 'flex-end' : 'flex-start' }}>
                  <View style={{ maxWidth: '80%', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18, borderBottomRightRadius: mine ? 4 : 18, borderBottomLeftRadius: mine ? 18 : 4, backgroundColor: mine ? c.bgBrand : c.bgSurface, borderWidth: mine ? 0 : 1, borderColor: c.borderDefault }}>
                    <T v="body" tone={mine ? 'onBrand' : 'primary'}>{m.body}</T>
                  </View>
                  <Row gap={4} style={{ marginTop: 2 }}>
                    <T v="caption" tone="tertiary">{formatTime(m.createdAt)}</T>
                    {isLastMine && m.readAt ? <CheckCheck size={13} color={c.info} /> : null}
                  </Row>
                </View>
              );
            }}
          />
        )}
        <SafeAreaView edges={['bottom']} style={{ backgroundColor: c.bgSurface, borderTopWidth: 1, borderColor: c.borderDefault }}>
          {(msgs.data?.length ?? 0) < 4 ? (
            <FlatList
              horizontal
              data={SUGGESTIONS}
              keyExtractor={(s) => s}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: spacing.md, paddingTop: spacing.sm, gap: spacing.sm }}
              renderItem={({ item }) => (
                <Pressable onPress={() => submit(item)} style={{ borderRadius: radius.full, borderWidth: 1, borderColor: c.borderDefault, paddingHorizontal: 12, height: 30, justifyContent: 'center' }}>
                  <T v="small">{item}</T>
                </Pressable>
              )}
            />
          ) : null}
          <Row style={{ padding: spacing.md }}>
            <TextInput
              value={text}
              onChangeText={(t) => {
                setText(t);
                if (token && conv.data) getSocket(token).emit('typing', { conversationId: id, to: conv.data.other.id });
              }}
              placeholder="Nhập tin nhắn…"
              placeholderTextColor={c.textTertiary}
              multiline
              style={{ flex: 1, maxHeight: 110, minHeight: 42, borderRadius: 21, backgroundColor: c.bgSubtle, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 11, fontFamily: fonts.regular, fontSize: 15, color: c.textPrimary }}
            />
            <Pressable onPress={() => submit()} disabled={!text.trim()} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: text.trim() ? c.bgBrand : c.bgMuted, alignItems: 'center', justifyContent: 'center' }}>
              <SendHorizontal size={19} color="#fff" />
            </Pressable>
          </Row>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </View>
  );
}
