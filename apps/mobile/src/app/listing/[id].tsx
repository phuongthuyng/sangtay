import { categoryBySlug, conditionLabel, formatDate, formatPrice, timeAgo, type Conversation } from '@sangtay/shared';
import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, BadgeCheck, Eye, Heart, MapPin, MessageCircle, Phone, Share2, ShieldCheck, Star, Truck } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Dimensions, Linking, Pressable, ScrollView, Share, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Media } from '@/components/Media';
import { ProductCard } from '@/components/ProductCard';
import { Avatar, Badge, Button, Card, Divider, Empty, Loading, Row, Section, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useListing, useSimilar, useToggleFavorite } from '@/lib/queries';
import { radius, spacing, useColors } from '@/lib/theme';

const QUICK_QUESTIONS = ['Sản phẩm này còn không ạ?', 'Giá có thương lượng không?', 'Có giao hàng không bạn?', 'Cho mình xem thêm ảnh nhé'];
const W = Dimensions.get('window').width;

export default function ListingDetailScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const listing = useListing(id);
  const similar = useSimilar(id);
  const fav = useToggleFavorite();
  const [slide, setSlide] = useState(0);

  const chat = useMutation({
    mutationFn: (message?: string) => api<Conversation>('/conversations', { body: { listingId: id, message } }),
    onSuccess: (conv) => router.push({ pathname: '/chat/[id]', params: { id: conv.id } }),
    onError: (e) => Alert.alert('Không thể nhắn tin', e instanceof ApiError ? e.message : 'Có lỗi xảy ra'),
  });

  const requireLogin = (fn: () => void) => (user ? fn() : router.push('/login'));

  if (listing.isLoading) return <Loading />;
  const l = listing.data;
  if (!l) return <SafeAreaView style={{ flex: 1 }}><Empty title="Tin đăng không tồn tại" text="Tin có thể đã bị xoá hoặc hết hạn." action={<Button title="Về trang chủ" onPress={() => router.replace('/')} />} /></SafeAreaView>;

  const isOwner = user?.id === l.seller.id;
  const images = l.images.length ? l.images : [null];
  const cat = categoryBySlug(l.category);
  const specs: [string, string][] = [
    ['Danh mục', cat?.name ?? l.category],
    ['Tình trạng', conditionLabel(l.condition)],
    ...Object.entries(l.attributes),
  ];

  return (
    <View style={{ flex: 1, backgroundColor: c.bgPage }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
        {/* Gallery */}
        <View>
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={(e) => setSlide(Math.round(e.nativeEvent.contentOffset.x / W))}>
            {images.map((src, i) => <Media key={i} url={src} category={l.category} style={{ width: W, height: W }} iconSize={64} />)}
          </ScrollView>
          <Row style={{ position: 'absolute', top: insets.top + 8, left: spacing.lg, right: spacing.lg, justifyContent: 'space-between' }}>
            <RoundBtn onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}><ArrowLeft size={20} color="#141925" /></RoundBtn>
            <Row>
              <RoundBtn onPress={() => void Share.share({ message: `${l.title} – ${formatPrice(l.price)} trên Sang Tay` })}><Share2 size={18} color="#141925" /></RoundBtn>
              <RoundBtn onPress={() => requireLogin(() => fav.mutate({ id: l.id, on: !l.isFavorite }))}>
                <Heart size={18} color={l.isFavorite ? c.danger : '#141925'} fill={l.isFavorite ? c.danger : 'transparent'} />
              </RoundBtn>
            </Row>
          </Row>
          {images.length > 1 ? (
            <View style={{ position: 'absolute', bottom: 12, right: 12, backgroundColor: 'rgba(20,25,37,0.65)', borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 3 }}>
              <T v="caption" tone="onBrand">{slide + 1}/{images.length}</T>
            </View>
          ) : null}
        </View>

        <View style={{ padding: spacing.lg, gap: spacing.md, backgroundColor: c.bgSurface }}>
          <Row>
            {l.isPriority ? <Badge label="Ưu tiên" /> : null}
            {l.status !== 'active' ? <Badge label={l.status === 'sold' ? 'Đã bán' : 'Không hiển thị'} tone="neutral" /> : null}
            {l.allowShipping ? <Badge label="Giao hàng toàn quốc" tone="success" /> : null}
          </Row>
          <T v="h2">{l.title}</T>
          <Row style={{ alignItems: 'baseline' }}>
            <T v="priceL" tone="price">{formatPrice(l.price)}</T>
            {l.negotiable ? <T v="small" tone="tertiary">Có thương lượng</T> : null}
          </Row>
          <Row gap={14}>
            <Row gap={4}><MapPin size={14} color={c.textTertiary} /><T v="small" tone="secondary">{l.district}, {l.province}</T></Row>
            <Row gap={4}><Eye size={14} color={c.textTertiary} /><T v="small" tone="secondary">{l.views}</T></Row>
            <T v="small" tone="tertiary">{timeAgo(l.createdAt)}</T>
          </Row>
        </View>

        {/* Seller */}
        <Card style={{ margin: spacing.lg, marginBottom: 0 }} onPress={() => undefined}>
          <Row gap={12}>
            <Avatar name={l.seller.name} url={l.seller.avatarUrl} size={48} />
            <View style={{ flex: 1, gap: 2 }}>
              <Row gap={4}>
                <T v="h3">{l.seller.name}</T>
                {l.seller.verified ? <BadgeCheck size={16} color={c.info} /> : null}
              </Row>
              <Row gap={4}>
                <Star size={13} color="#fdb022" fill="#fdb022" />
                <T v="small" tone="secondary">{l.seller.ratingAvg.toFixed(1)} ({l.seller.ratingCount}) · {l.seller.soldCount} đã bán</T>
              </Row>
              <T v="caption" tone="tertiary">Hoạt động {timeAgo(l.seller.lastActiveAt)}</T>
            </View>
          </Row>
        </Card>

        {/* Quick questions */}
        {!isOwner && l.status === 'active' ? (
          <View style={{ padding: spacing.lg, gap: spacing.sm }}>
            <T v="smallM" tone="secondary">Hỏi người bán nhanh</T>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
              {QUICK_QUESTIONS.map((q) => (
                <Pressable key={q} onPress={() => requireLogin(() => chat.mutate(q))} style={{ borderRadius: radius.full, borderWidth: 1, borderColor: c.borderBrand, paddingHorizontal: 14, height: 34, justifyContent: 'center', backgroundColor: c.bgBrandSubtle }}>
                  <T v="smallM" tone="brand">{q}</T>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* Specs + description */}
        <View style={{ backgroundColor: c.bgSurface, padding: spacing.lg, gap: spacing.md, marginTop: isOwner ? spacing.lg : 0 }}>
          <T v="h3">Thông số</T>
          {specs.map(([k, v]) => (
            <Row key={k} style={{ justifyContent: 'space-between' }}>
              <T v="small" tone="tertiary">{k}</T>
              <T v="smallM" style={{ flexShrink: 1, textAlign: 'right' }}>{v}</T>
            </Row>
          ))}
          <Divider />
          <T v="h3">Mô tả</T>
          <T v="body" tone="secondary">{l.description}</T>
          <T v="caption" tone="tertiary">Cập nhật {formatDate(l.updatedAt)} · Mã tin #{l.id.slice(0, 8)}</T>
        </View>

        <Row gap={10} style={{ margin: spacing.lg, padding: spacing.md, borderRadius: radius.lg, backgroundColor: c.bgInfoSubtle }}>
          <ShieldCheck size={20} color={c.textLink} />
          <T v="small" tone="secondary" style={{ flex: 1 }}>Không chuyển cọc trước. Dùng “Mua ngay” để tiền được Sang Tay giữ đến khi bạn nhận hàng.</T>
        </Row>

        {similar.data?.length ? (
          <Section title="Tin tương tự">
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.md }}>
              {similar.data.map((it) => <ProductCard key={it.id} item={it} style={{ width: 160 }} />)}
            </ScrollView>
          </Section>
        ) : null}
      </ScrollView>

      {/* Sticky actions */}
      <SafeAreaView edges={['bottom']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: c.bgSurface, borderTopWidth: 1, borderColor: c.borderDefault }}>
        <Row style={{ padding: spacing.md }}>
          {isOwner ? (
            <>
              <Button title="Sửa tin" variant="outline" full onPress={() => router.push({ pathname: '/post', params: { edit: l.id } })} />
              <Button title="Quản lý tin" full onPress={() => router.push('/manage')} />
            </>
          ) : l.status !== 'active' ? (
            <Button title="Sản phẩm đã bán" full disabled />
          ) : (
            <>
              <Pressable
                onPress={() => Linking.openURL(`tel:${l.seller.phoneMasked.replace(/\D/g, '')}`)}
                style={{ width: 48, height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: c.borderDefault, alignItems: 'center', justifyContent: 'center' }}
              >
                <Phone size={20} color={c.textPrimary} />
              </Pressable>
              <Button title="Chat" variant="secondary" size="lg" icon={<MessageCircle size={18} color={c.textBrand} />} loading={chat.isPending} onPress={() => requireLogin(() => chat.mutate(undefined))} full />
              {l.allowShipping ? (
                <Button title="Mua ngay" size="lg" icon={<Truck size={18} color="#fff" />} full onPress={() => requireLogin(() => router.push({ pathname: '/checkout/[id]', params: { id: l.id } }))} />
              ) : null}
            </>
          )}
        </Row>
      </SafeAreaView>
    </View>
  );
}

function RoundBtn({ children, onPress }: { children: React.ReactNode; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' }}>
      {children}
    </Pressable>
  );
}
