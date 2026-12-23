import { formatPrice } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Eye, Heart, MessageCircle, MoreVertical, Store } from 'lucide-react-native';
import { useState } from 'react';
import { ActionSheetIOS, Alert, FlatList, Platform, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthGate } from '@/components/AuthGate';
import { Media } from '@/components/Media';
import { Badge, Button, Empty, Loading, Row, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useMyListings, useMyStats, type MyListing } from '@/lib/queries';
import { radius, spacing, useColors } from '@/lib/theme';

const TABS = [['active', 'Đang hiển thị'], ['reserved', 'Đang giao dịch'], ['expired', 'Hết hạn'], ['sold', 'Đã bán'], ['hidden', 'Đã ẩn']] as const;
type Tab = (typeof TABS)[number][0];

export default function ManageScreen() {
  const c = useColors();
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bgSurface }}>
      <View style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.md }}>
        <T v="h1">Quản lý tin</T>
      </View>
      <AuthGate title="Đăng nhập để quản lý tin">
        <Manage />
      </AuthGate>
    </SafeAreaView>
  );
}

function Manage() {
  const c = useColors();
  const [tab, setTab] = useState<Tab>('active');
  const stats = useMyStats();
  const list = useMyListings(tab);
  return (
    <View style={{ flex: 1, backgroundColor: c.bgPage }}>
      <View style={{ backgroundColor: c.bgSurface }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.lg }}>
          {TABS.map(([key, label]) => {
            const active = tab === key;
            return (
              <Pressable key={key} onPress={() => setTab(key)} style={{ paddingHorizontal: 12, paddingVertical: 12, borderBottomWidth: 2, borderColor: active ? c.bgBrand : 'transparent' }}>
                <T v="smallM" tone={active ? 'brand' : 'secondary'}>{label} ({stats.data?.[key] ?? 0})</T>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      {list.isLoading ? (
        <Loading />
      ) : (
        <FlatList
          data={list.data ?? []}
          keyExtractor={(l) => l.id}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
          refreshControl={<RefreshControl refreshing={list.isRefetching} onRefresh={() => { void list.refetch(); void stats.refetch(); }} tintColor={c.bgBrand} />}
          ListHeaderComponent={
            stats.data ? (
              <Row style={{ backgroundColor: c.bgInverse, borderRadius: radius.lg, padding: spacing.lg, justifyContent: 'space-around' }}>
                {[['Tổng lượt xem', stats.data.totalViews], ['Đang bán', stats.data.active], ['Đã bán', stats.data.sold]].map(([k, v]) => (
                  <View key={k} style={{ alignItems: 'center' }}>
                    <T v="h2" style={{ color: c.textInverse }}>{Number(v).toLocaleString('vi-VN')}</T>
                    <T v="caption" tone="tertiary">{k}</T>
                  </View>
                ))}
              </Row>
            ) : undefined
          }
          ListEmptyComponent={<Empty icon={<Store size={28} color={c.textBrand} />} title="Chưa có tin nào ở mục này" action={<Button title="Đăng tin ngay" onPress={() => router.push('/post')} />} />}
          renderItem={({ item }) => <ManageRow l={item} tab={tab} />}
        />
      )}
    </View>
  );
}

function ManageRow({ l, tab }: { l: MyListing; tab: Tab }) {
  const c = useColors();
  const qc = useQueryClient();
  const act = useMutation({
    mutationFn: ({ path, method = 'POST', body }: { path: string; method?: string; body?: unknown }) => api(`/listings/${l.id}${path}`, { method, body }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['my-listings'] }),
  });
  const daysLeft = Math.ceil((new Date(l.expiresAt).getTime() - Date.now()) / 864e5);

  const actions: { label: string; run: () => void; destructive?: boolean }[] = [
    ...(tab === 'active' ? [{ label: 'Ẩn tin', run: () => act.mutate({ path: '/status', method: 'PATCH', body: { status: 'hidden' } }) }] : []),
    ...(tab === 'hidden' ? [{ label: 'Hiện lại tin', run: () => act.mutate({ path: '/status', method: 'PATCH', body: { status: 'active' } }) }] : []),
    ...(tab !== 'sold' && tab !== 'reserved' ? [{ label: 'Đánh dấu đã bán', run: () => act.mutate({ path: '/status', method: 'PATCH', body: { status: 'sold' } }) }] : []),
    { label: 'Xoá tin', destructive: true, run: () => act.mutate({ path: '', method: 'DELETE' }) },
  ];
  const openMenu = () => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { options: [...actions.map((a) => a.label), 'Huỷ'], cancelButtonIndex: actions.length, destructiveButtonIndex: actions.findIndex((a) => a.destructive) },
        (i) => actions[i]?.run(),
      );
    } else {
      Alert.alert(l.title, undefined, [...actions.map((a) => ({ text: a.label, onPress: a.run, style: a.destructive ? ('destructive' as const) : ('default' as const) })), { text: 'Huỷ', style: 'cancel' as const }]);
    }
  };

  return (
    <View style={{ backgroundColor: c.bgSurface, borderRadius: radius.lg, borderWidth: 1, borderColor: c.borderDefault, padding: spacing.md, gap: spacing.md }}>
      <Pressable onPress={() => router.push({ pathname: '/listing/[id]', params: { id: l.id } })} style={{ flexDirection: 'row', gap: spacing.md }}>
        <Media url={l.image} category={l.category} style={{ width: 84, height: 84, borderRadius: radius.md }} iconSize={24} />
        <View style={{ flex: 1, gap: 4 }}>
          <Row style={{ alignItems: 'flex-start' }}>
            <T v="smallM" numberOfLines={2} style={{ flex: 1 }}>{l.title}</T>
            <Pressable hitSlop={10} onPress={openMenu}><MoreVertical size={18} color={c.textTertiary} /></Pressable>
          </Row>
          <T v="price" tone="price">{formatPrice(l.price)}</T>
          <Row gap={12}>
            <Row gap={3}><Eye size={12} color={c.textTertiary} /><T v="caption" tone="tertiary">{l.views}</T></Row>
            <Row gap={3}><Heart size={12} color={c.textTertiary} /><T v="caption" tone="tertiary">{l.favoriteCount}</T></Row>
            <Row gap={3}><MessageCircle size={12} color={c.textTertiary} /><T v="caption" tone="tertiary">{l.chatCount}</T></Row>
            {tab === 'active' ? <T v="caption" tone={daysLeft <= 7 ? 'danger' : 'tertiary'}>Còn {daysLeft} ngày</T> : null}
          </Row>
        </View>
      </Pressable>
      <Row>
        {tab !== 'sold' && tab !== 'reserved' ? <Button title="Sửa tin" size="sm" variant="outline" onPress={() => router.push({ pathname: '/post', params: { edit: l.id } })} /> : null}
        {tab === 'active' || tab === 'expired' ? (
          <Button title={tab === 'expired' ? 'Gia hạn tin' : 'Đẩy tin'} size="sm" variant="secondary" loading={act.isPending} onPress={() => act.mutate({ path: '/renew' })} />
        ) : null}
        {l.isPriority ? <Badge label="Tin ưu tiên" /> : null}
      </Row>
    </View>
  );
}
