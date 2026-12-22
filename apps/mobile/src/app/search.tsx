import { CATEGORIES, CONDITIONS, PROVINCE_NAMES, SORTS, categoryBySlug, type ListingCard, type Paginated } from '@sangtay/shared';
import { useInfiniteQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { usePosition } from '@/lib/location';
import { ArrowLeft, LayoutGrid, List, SearchX, SlidersHorizontal, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ProductCard, ProductRow } from '@/components/ProductCard';
import { Button, Chip, Empty, Input, Loading, Row, SearchField, T } from '@/components/ui';
import { api } from '@/lib/api';
import { radius, spacing, useColors } from '@/lib/theme';

type Filters = { q?: string; category?: string; province?: string; condition?: string; minPrice?: string; maxPrice?: string; shipping?: string; sort?: string; lat?: string; lng?: string };

export default function SearchScreen() {
  const c = useColors();
  const initial = useLocalSearchParams<Filters>();
  const [filters, setFilters] = useState<Filters>({ sort: 'newest', ...initial });
  const [text, setText] = useState(initial.q ?? '');
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const [sheet, setSheet] = useState(false);

  const query = useInfiniteQuery({
    queryKey: ['listings', 'infinite', filters],
    queryFn: ({ pageParam }) => api<Paginated<ListingCard>>('/listings', { query: { ...filters, page: pageParam, pageSize: 20 } }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });
  const items = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  const total = query.data?.pages[0]?.total ?? 0;
  const set = (patch: Filters) => setFilters((f) => ({ ...f, ...patch }));
  // "Gần tôi nhất" cần toạ độ: xin quyền vị trí rồi gắn lat/lng vào bộ lọc
  const geo = usePosition();
  useEffect(() => {
    if (filters.sort !== 'nearest' || filters.lat) return;
    if (geo.pos) set({ lat: String(geo.pos.lat), lng: String(geo.pos.lng) });
    else if (geo.status === 'idle') void geo.request();
    else if (geo.status === 'denied') set({ sort: 'newest' });
  }, [filters.sort, filters.lat, geo.pos, geo.status]); // eslint-disable-line react-hooks/exhaustive-deps
  const activeCount = ['category', 'province', 'condition', 'minPrice', 'maxPrice', 'shipping'].filter((k) => filters[k as keyof Filters]).length;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bgSurface }}>
      <Row style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}>
        <Pressable hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
          <ArrowLeft size={24} color={c.textPrimary} />
        </Pressable>
        <SearchField value={text} onChangeText={setText} onSubmit={() => set({ q: text || undefined })} autoFocus={!initial.q && !initial.category} />
      </Row>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: spacing.sm }}>
        <Chip
          label={activeCount ? `Bộ lọc (${activeCount})` : 'Bộ lọc'}
          active={activeCount > 0}
          onPress={() => setSheet(true)}
          icon={<SlidersHorizontal size={14} color={activeCount ? c.textInverse : c.textPrimary} />}
        />
        {filters.category ? (
          <Chip label={categoryBySlug(filters.category)?.name ?? ''} active onPress={() => set({ category: undefined })} icon={<X size={14} color={c.textInverse} />} />
        ) : null}
        {SORTS.map((s) => <Chip key={s.value} label={s.label} active={filters.sort === s.value} onPress={() => set({ sort: s.value })} />)}
      </ScrollView>

      <View style={{ flex: 1, backgroundColor: c.bgPage }}>
        <Row style={{ justifyContent: 'space-between', paddingHorizontal: spacing.lg, paddingVertical: spacing.md }}>
          <T v="small" tone="secondary">{query.isLoading ? 'Đang tìm…' : `${total.toLocaleString('vi-VN')} tin đăng`}</T>
          <Row gap={12}>
            <Pressable onPress={() => setLayout('grid')}><LayoutGrid size={20} color={layout === 'grid' ? c.textBrand : c.textTertiary} /></Pressable>
            <Pressable onPress={() => setLayout('list')}><List size={20} color={layout === 'list' ? c.textBrand : c.textTertiary} /></Pressable>
          </Row>
        </Row>
        {query.isLoading ? (
          <Loading />
        ) : (
          <FlatList
            key={layout}
            data={items}
            numColumns={layout === 'grid' ? 2 : 1}
            keyExtractor={(it) => it.id}
            contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 32, gap: spacing.md }}
            columnWrapperStyle={layout === 'grid' ? { gap: spacing.md } : undefined}
            renderItem={({ item }) => (layout === 'grid' ? <ProductCard item={item} style={{ flex: 1, maxWidth: '50%' }} /> : <ProductRow item={item} />)}
            onEndReachedThreshold={0.4}
            onEndReached={() => query.hasNextPage && !query.isFetchingNextPage && void query.fetchNextPage()}
            ListFooterComponent={query.isFetchingNextPage ? <Loading /> : undefined}
            ListEmptyComponent={
              <Empty
                icon={<SearchX size={28} color={c.textBrand} />}
                title="Không tìm thấy tin phù hợp"
                text="Thử bỏ bớt bộ lọc hoặc tìm với từ khoá khác."
                action={<Button title="Xoá bộ lọc" variant="outline" size="sm" onPress={() => setFilters({ sort: 'newest' })} />}
              />
            }
          />
        )}
      </View>

      <FilterSheet open={sheet} value={filters} onClose={() => setSheet(false)} onApply={(f) => { setFilters(f); setSheet(false); }} />
    </SafeAreaView>
  );
}

function FilterSheet({ open, value, onClose, onApply }: { open: boolean; value: Filters; onClose: () => void; onApply: (f: Filters) => void }) {
  const c = useColors();
  const [draft, setDraft] = useState<Filters>(value);
  const set = (patch: Filters) => setDraft((d) => ({ ...d, ...patch }));
  const toggle = (k: keyof Filters, v: string) => set({ [k]: draft[k] === v ? undefined : v });
  const Group = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <View style={{ gap: spacing.sm }}>
      <T v="h3">{title}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>{children}</View>
    </View>
  );
  return (
    <Modal visible={open} animationType="slide" transparent onShow={() => setDraft(value)} onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} onPress={onClose} />
      <View style={{ maxHeight: '85%', backgroundColor: c.bgSurface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl }}>
        <Row style={{ justifyContent: 'space-between', padding: spacing.lg, borderBottomWidth: 1, borderColor: c.borderDefault }}>
          <T v="h2">Bộ lọc</T>
          <Pressable onPress={onClose} hitSlop={8}><X size={22} color={c.textPrimary} /></Pressable>
        </Row>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.xl }}>
          <Group title="Danh mục">
            {CATEGORIES.map((cat) => <Chip key={cat.slug} label={cat.name} active={draft.category === cat.slug} onPress={() => toggle('category', cat.slug)} />)}
          </Group>
          <Group title="Khu vực">
            {PROVINCE_NAMES.map((p) => <Chip key={p} label={p} active={draft.province === p} onPress={() => toggle('province', p)} />)}
          </Group>
          <View style={{ gap: spacing.sm }}>
            <T v="h3">Khoảng giá (đ)</T>
            <Row>
              <View style={{ flex: 1 }}><Input placeholder="Từ" keyboardType="number-pad" value={draft.minPrice ?? ''} onChangeText={(t) => set({ minPrice: t.replace(/\D/g, '') || undefined })} /></View>
              <T tone="tertiary">–</T>
              <View style={{ flex: 1 }}><Input placeholder="Đến" keyboardType="number-pad" value={draft.maxPrice ?? ''} onChangeText={(t) => set({ maxPrice: t.replace(/\D/g, '') || undefined })} /></View>
            </Row>
          </View>
          <Group title="Tình trạng">
            {CONDITIONS.map((cd) => <Chip key={cd.value} label={cd.label} active={draft.condition === cd.value} onPress={() => toggle('condition', cd.value)} />)}
          </Group>
          <Group title="Giao hàng">
            <Chip label="Có giao hàng toàn quốc" active={draft.shipping === 'true'} onPress={() => toggle('shipping', 'true')} />
          </Group>
        </ScrollView>
        <SafeAreaView edges={['bottom']}>
          <Row style={{ padding: spacing.lg, borderTopWidth: 1, borderColor: c.borderDefault }}>
            <Button title="Đặt lại" variant="outline" onPress={() => setDraft({ q: draft.q, sort: draft.sort })} />
            <Button title="Áp dụng" full onPress={() => onApply(draft)} />
          </Row>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
