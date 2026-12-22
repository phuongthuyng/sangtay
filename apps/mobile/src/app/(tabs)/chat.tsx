import { formatPrice, timeAgo } from '@sangtay/shared';
import { router } from 'expo-router';
import { MessageCircle } from 'lucide-react-native';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthGate } from '@/components/AuthGate';
import { Media } from '@/components/Media';
import { Avatar, Empty, Loading, Row, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useConversations } from '@/lib/queries';
import { radius, spacing, useColors } from '@/lib/theme';

export default function ChatList() {
  const c = useColors();
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bgSurface }}>
      <View style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.md }}>
        <T v="h1">Tin nhắn</T>
      </View>
      <AuthGate title="Đăng nhập để xem tin nhắn">
        <List />
      </AuthGate>
    </SafeAreaView>
  );
}

function List() {
  const c = useColors();
  const { user } = useAuth();
  const convs = useConversations();
  if (convs.isLoading) return <Loading />;
  return (
    <FlatList
      data={convs.data ?? []}
      keyExtractor={(cv) => cv.id}
      refreshControl={<RefreshControl refreshing={convs.isRefetching} onRefresh={() => void convs.refetch()} tintColor={c.bgBrand} />}
      ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: c.borderDefault, marginLeft: 76 }} />}
      ListEmptyComponent={<Empty icon={<MessageCircle size={28} color={c.textBrand} />} title="Chưa có cuộc trò chuyện" text="Nhắn cho người bán từ trang chi tiết tin đăng." />}
      renderItem={({ item: cv }) => {
        const unread = cv.unreadCount > 0;
        const mine = cv.lastMessage?.senderId === user?.id;
        return (
          <Pressable onPress={() => router.push({ pathname: '/chat/[id]', params: { id: cv.id } })} style={({ pressed }) => ({ flexDirection: 'row', gap: 12, padding: spacing.lg, backgroundColor: pressed ? c.bgSubtle : c.bgSurface })}>
            <Avatar name={cv.other.name} url={cv.other.avatarUrl} size={48} />
            <View style={{ flex: 1, gap: 2 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="h3" numberOfLines={1} style={{ flex: 1 }}>{cv.other.name}</T>
                <T v="caption" tone="tertiary">{timeAgo(cv.lastMessage?.createdAt ?? cv.updatedAt)}</T>
              </Row>
              <T v="caption" tone="brand" numberOfLines={1}>{cv.listing.title} · {formatPrice(cv.listing.price)}</T>
              <Row style={{ justifyContent: 'space-between' }}>
                <T v={unread ? 'smallM' : 'small'} tone={unread ? 'primary' : 'secondary'} numberOfLines={1} style={{ flex: 1 }}>
                  {cv.lastMessage ? `${mine ? 'Bạn: ' : ''}${cv.lastMessage.body}` : 'Bắt đầu trò chuyện'}
                </T>
                {unread ? (
                  <View style={{ minWidth: 20, height: 20, borderRadius: 10, backgroundColor: c.bgBrand, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}>
                    <T v="caption" tone="onBrand">{cv.unreadCount}</T>
                  </View>
                ) : null}
              </Row>
            </View>
            <Media url={cv.listing.image} style={{ width: 44, height: 44, borderRadius: radius.sm }} iconSize={18} />
          </Pressable>
        );
      }}
    />
  );
}
