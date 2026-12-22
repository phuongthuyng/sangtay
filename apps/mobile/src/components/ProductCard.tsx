import { formatDistance, formatPrice, timeAgo, type ListingCard } from '@sangtay/shared';
import { router } from 'expo-router';
import { Heart, Images, MapPin } from 'lucide-react-native';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { useAuth } from '@/lib/auth';
import { useToggleFavorite } from '@/lib/queries';
import { radius, spacing, useColors } from '@/lib/theme';
import { Media } from './Media';
import { Badge, Row, T } from './ui';

export const openListing = (id: string) => router.push({ pathname: '/listing/[id]', params: { id } });

function FavButton({ item }: { item: ListingCard }) {
  const c = useColors();
  const { user } = useAuth();
  const fav = useToggleFavorite();
  const on = Boolean(item.isFavorite);
  return (
    <Pressable
      hitSlop={8}
      onPress={() => (user ? fav.mutate({ id: item.id, on: !on }) : router.push('/login'))}
      style={{ position: 'absolute', top: 8, right: 8, width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' }}
    >
      <Heart size={17} color={on ? c.danger : '#485165'} fill={on ? c.danger : 'transparent'} />
    </Pressable>
  );
}

export function ProductCard({ item, style }: { item: ListingCard; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return (
    <Pressable
      onPress={() => openListing(item.id)}
      style={({ pressed }) => [
        { backgroundColor: c.bgSurface, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: c.borderDefault, opacity: pressed ? 0.9 : 1 },
        style,
      ]}
    >
      <View>
        <Media url={item.image} category={item.category} style={{ aspectRatio: 1, width: '100%' }} />
        {item.isPriority ? <View style={{ position: 'absolute', top: 8, left: 8 }}><Badge label="Ưu tiên" /></View> : null}
        {item.imageCount > 1 ? (
          <Row gap={4} style={{ position: 'absolute', bottom: 8, left: 8, backgroundColor: 'rgba(20,25,37,0.6)', borderRadius: radius.xs, paddingHorizontal: 6, paddingVertical: 2 }}>
            <Images size={12} color="#fff" />
            <T v="caption" tone="onBrand">{item.imageCount}</T>
          </Row>
        ) : null}
        <FavButton item={item} />
      </View>
      <View style={{ padding: spacing.md, gap: 4 }}>
        <T v="smallM" numberOfLines={2} style={{ minHeight: 36 }}>{item.title}</T>
        <T v="price" tone="price">{formatPrice(item.price)}</T>
        <Row gap={4}>
          <MapPin size={12} color={c.textTertiary} />
          <T v="caption" tone="tertiary" numberOfLines={1} style={{ flex: 1 }}>{item.distanceKm != null ? `${formatDistance(item.distanceKm)} · ${item.district}` : item.province} · {timeAgo(item.createdAt)}</T>
        </Row>
      </View>
    </Pressable>
  );
}

export function ProductRow({ item, right }: { item: ListingCard; right?: React.ReactNode }) {
  const c = useColors();
  return (
    <Pressable
      onPress={() => openListing(item.id)}
      style={{ flexDirection: 'row', gap: spacing.md, padding: spacing.md, backgroundColor: c.bgSurface, borderRadius: radius.lg, borderWidth: 1, borderColor: c.borderDefault }}
    >
      <Media url={item.image} category={item.category} style={{ width: 96, height: 96, borderRadius: radius.md }} iconSize={28} />
      <View style={{ flex: 1, gap: 4 }}>
        {item.isPriority ? <Badge label="Ưu tiên" /> : null}
        <T v="smallM" numberOfLines={2}>{item.title}</T>
        <T v="price" tone="price">{formatPrice(item.price)}</T>
        <T v="caption" tone="tertiary" numberOfLines={1}>{item.district}, {item.distanceKm != null ? `${formatDistance(item.distanceKm)} · ${item.district}` : item.province} · {timeAgo(item.createdAt)}</T>
        {right}
      </View>
    </Pressable>
  );
}

/** Lưới 2 cột không dùng FlatList lồng nhau (dùng trong ScrollView) */
export function ProductGrid({ items }: { items: ListingCard[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, paddingHorizontal: spacing.lg }}>
      {items.map((it) => (
        <ProductCard key={it.id} item={it} style={{ width: '47.9%', flexGrow: 1, maxWidth: '48.5%' }} />
      ))}
    </View>
  );
}
