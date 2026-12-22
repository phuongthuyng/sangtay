import { CATEGORIES } from '@sangtay/shared';
import { router } from 'expo-router';
import { Bell, ChevronRight, LocateFixed, ShieldCheck, Truck, Zap } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CategoryIcon } from '@/components/CategoryIcon';
import { Logo } from '@/components/Logo';
import { ProductCard, ProductGrid } from '@/components/ProductCard';
import { Button, Chip, Loading, Row, SearchField, Section, T } from '@/components/ui';
import { usePosition } from '@/lib/location';
import { useHome, useSearch } from '@/lib/queries';
import { radius, spacing, useColors } from '@/lib/theme';

const QUICK = [
  { label: 'Tất cả', params: {} },
  { label: 'Hà Nội', params: { province: 'Hà Nội' } },
  { label: 'TP.HCM', params: { province: 'TP.HCM' } },
  { label: 'Đà Nẵng', params: { province: 'Đà Nẵng' } },
  { label: 'Giao hàng', params: { shipping: 'true' } },
] as const;

export default function Home() {
  const c = useColors();
  const geo = usePosition();
  const home = useHome(geo.pos);
  const [quick, setQuick] = useState(0);
  const feed = useSearch({ ...QUICK[quick].params, pageSize: '20', sort: 'newest' });

  const refresh = () => {
    void home.refetch();
    void feed.refetch();
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bgSurface }}>
      <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: spacing.md, backgroundColor: c.bgSurface }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Logo size={28} />
          <Pressable hitSlop={8} onPress={() => router.push('/orders')}>
            <Bell size={22} color={c.textPrimary} />
          </Pressable>
        </Row>
        <SearchField onPress={() => router.push('/search')} />
      </View>

      <ScrollView
        style={{ backgroundColor: c.bgPage }}
        contentContainerStyle={{ paddingBottom: 32, gap: spacing['2xl'] }}
        refreshControl={<RefreshControl refreshing={home.isRefetching} onRefresh={refresh} tintColor={c.bgBrand} />}
      >
        {/* Banner */}
        <View style={{ marginHorizontal: spacing.lg, marginTop: spacing.lg, borderRadius: radius.xl, padding: spacing.xl, backgroundColor: c.bgBrand, overflow: 'hidden' }}>
          <View style={{ position: 'absolute', right: -30, top: -30, width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(255,255,255,0.12)' }} />
          <View style={{ position: 'absolute', right: 30, bottom: -50, width: 110, height: 110, borderRadius: 55, backgroundColor: '#fdb022', opacity: 0.35 }} />
          <T v="caption" tone="onBrand" style={{ opacity: 0.9, letterSpacing: 1 }}>CHỢ ĐỒ CŨ CỦA NGƯỜI VIỆT</T>
          <T v="h1" tone="onBrand" style={{ marginTop: 6 }}>Đồ cũ sang tay,{'\n'}giá hời mỗi ngày</T>
          <Pressable
            onPress={() => router.push('/post')}
            style={{ marginTop: spacing.lg, alignSelf: 'flex-start', backgroundColor: '#fff', borderRadius: radius.md, paddingHorizontal: 16, height: 40, justifyContent: 'center' }}
          >
            <T v="smallM" tone="brand">Đăng tin miễn phí</T>
          </Pressable>
        </View>

        {/* Danh mục */}
        <Section title="Danh mục">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.md }}>
            {CATEGORIES.map((cat) => (
              <Pressable key={cat.slug} onPress={() => router.push({ pathname: '/search', params: { category: cat.slug } })} style={{ width: 72, alignItems: 'center', gap: 6 }}>
                <View style={{ width: 60, height: 60, borderRadius: radius.lg, backgroundColor: cat.tint[0], alignItems: 'center', justifyContent: 'center' }}>
                  <CategoryIcon name={cat.icon} size={26} color="#141925" strokeWidth={1.75} />
                </View>
                <T v="caption" numberOfLines={2} style={{ textAlign: 'center' }}>{cat.name}</T>
              </Pressable>
            ))}
          </ScrollView>
        </Section>

        {/* Tin ưu tiên */}
        {home.isLoading ? (
          <Loading />
        ) : home.data?.priority.length ? (
          <Section
            title="Tin ưu tiên"
            action={
              <Pressable onPress={() => router.push('/search')}>
                <Row gap={2}><T v="smallM" tone="brand">Xem tất cả</T><ChevronRight size={16} color={c.textBrand} /></Row>
              </Pressable>
            }
          >
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.md }}>
              {home.data.priority.map((it) => <ProductCard key={it.id} item={it} style={{ width: 160 }} />)}
            </ScrollView>
          </Section>
        ) : null}

        {/* Tin gần bạn */}
        <Section
          title="Tin gần bạn"
          action={geo.pos ? (
            <Pressable onPress={() => router.push({ pathname: '/search', params: { sort: 'nearest', lat: String(geo.pos!.lat), lng: String(geo.pos!.lng) } })}>
              <Row gap={2}><T v="smallM" tone="brand">Xem tất cả</T><ChevronRight size={16} color={c.textBrand} /></Row>
            </Pressable>
          ) : undefined}
        >
          {!geo.pos ? (
            <Row gap={12} style={{ marginHorizontal: spacing.lg, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: c.borderDefault, backgroundColor: c.bgSurface }}>
              <LocateFixed size={22} color={c.textBrand} />
              <T v="small" tone="secondary" style={{ flex: 1 }}>{geo.status === 'denied' ? 'Chưa có quyền vị trí. Bật trong Cài đặt rồi thử lại.' : 'Xem đồ cũ đang bán quanh bạn, sắp theo khoảng cách.'}</T>
              <Button title="Bật" size="sm" variant="secondary" loading={geo.status === 'loading'} onPress={() => void geo.request()} />
            </Row>
          ) : home.data?.nearby.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.md }}>
              {home.data.nearby.map((it) => <ProductCard key={it.id} item={it} style={{ width: 160 }} />)}
            </ScrollView>
          ) : <T v="small" tone="tertiary" style={{ marginHorizontal: spacing.lg }}>Chưa có tin nào trong bán kính 30 km.</T>}
        </Section>

        {/* Cam kết */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.md }}>
          {[
            { icon: ShieldCheck, title: 'Thanh toán đảm bảo', text: 'Tiền giữ đến khi nhận hàng' },
            { icon: Truck, title: 'Giao hàng toàn quốc', text: 'Phí đồng giá 30.000 đ' },
            { icon: Zap, title: 'Đăng tin 30 giây', text: 'Miễn phí, duyệt tức thì' },
          ].map((v) => (
            <Row key={v.title} gap={10} style={{ backgroundColor: c.bgSurface, borderRadius: radius.lg, padding: spacing.md, borderWidth: 1, borderColor: c.borderDefault }}>
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c.bgBrandSubtle, alignItems: 'center', justifyContent: 'center' }}>
                <v.icon size={18} color={c.textBrand} />
              </View>
              <View>
                <T v="smallM">{v.title}</T>
                <T v="caption" tone="tertiary">{v.text}</T>
              </View>
            </Row>
          ))}
        </ScrollView>

        {/* Tin mới */}
        <Section title="Tin đăng mới">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.sm }}>
            {QUICK.map((q, i) => <Chip key={q.label} label={q.label} active={quick === i} onPress={() => setQuick(i)} />)}
          </ScrollView>
          {feed.isLoading ? <Loading /> : <ProductGrid items={feed.data?.items ?? []} />}
          <Pressable
            onPress={() => router.push({ pathname: '/search', params: QUICK[quick].params })}
            style={{ marginHorizontal: spacing.lg, height: 44, borderRadius: radius.md, borderWidth: 1, borderColor: c.borderDefault, backgroundColor: c.bgSurface, alignItems: 'center', justifyContent: 'center' }}
          >
            <T v="smallM">Xem thêm tin đăng</T>
          </Pressable>
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}
