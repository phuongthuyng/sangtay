import { CATEGORIES, CATEGORY_FIELDS, CONDITIONS, PROVINCES, formatPrice, type ListingDetail, type ListingInput } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { CheckCircle2, Circle, ImagePlus, X } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthGate } from '@/components/AuthGate';
import { CategoryIcon } from '@/components/CategoryIcon';
import { Button, Chip, Input, Row, T } from '@/components/ui';
import { api, ApiError, img } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useListing } from '@/lib/queries';
import { radius, spacing, useColors } from '@/lib/theme';

type Form = Omit<ListingInput, 'price'> & { price: string };
const empty = (province?: string | null, district?: string | null): Form => ({
  title: '', description: '', price: '', negotiable: false, category: '', condition: '' as Form['condition'], province: province ?? 'TP.HCM',
  district: district ?? '', allowShipping: true, attributes: {}, images: [],
});

export default function PostScreen() {
  const c = useColors();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bgSurface }}>
      <View style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.md }}>
        <T v="h1">{edit ? 'Sửa tin đăng' : 'Đăng tin mới'}</T>
        <T v="small" tone="tertiary">Miễn phí · Duyệt tự động · Hiển thị 60 ngày</T>
      </View>
      <AuthGate title="Đăng nhập để đăng tin">
        <PostForm key={edit ?? 'new'} editId={edit} />
      </AuthGate>
    </SafeAreaView>
  );
}

function Block({ n, title, children, error }: { n: number; title: string; children: ReactNode; error?: string }) {
  const c = useColors();
  return (
    <View style={{ backgroundColor: c.bgSurface, padding: spacing.lg, gap: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: c.borderDefault }}>
      <Row gap={10}>
        <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: c.bgBrand, alignItems: 'center', justifyContent: 'center' }}>
          <T v="caption" tone="onBrand">{n}</T>
        </View>
        <T v="h3">{title}</T>
      </Row>
      {children}
      {error ? <T v="small" tone="danger">{error}</T> : null}
    </View>
  );
}

function PostForm({ editId }: { editId?: string }) {
  const c = useColors();
  const qc = useQueryClient();
  const { user } = useAuth();
  const existing = useListing(editId);
  const [f, setF] = useState<Form>(() => empty(user?.province, user?.district));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const l: ListingDetail | undefined = existing.data;
    if (l) {
      setF({
        title: l.title, description: l.description, price: String(l.price), negotiable: l.negotiable, category: l.category,
        condition: l.condition as Form['condition'], province: l.province, district: l.district, allowShipping: l.allowShipping,
        attributes: l.attributes, images: l.images,
      });
    }
  }, [existing.data]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setF((p) => ({ ...p, [k]: v }));
    setErrors((e) => ({ ...e, [k]: '' }));
  };

  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 12 - f.images.length, quality: 0.8 });
    if (res.canceled || !res.assets.length) return;
    const fd = new FormData();
    for (const [i, a] of res.assets.entries()) {
      const name = a.fileName ?? `photo-${i}.jpg`;
      if (Platform.OS === 'web') {
        fd.append('files', await (await fetch(a.uri)).blob(), name);
      } else {
        // React Native FormData nhận object {uri, name, type}
        fd.append('files', { uri: a.uri, name, type: a.mimeType ?? 'image/jpeg' } as unknown as Blob);
      }
    }
    setUploading(true);
    try {
      const r = await api<{ urls: string[] }>('/uploads', { form: fd });
      set('images', [...f.images, ...r.urls].slice(0, 12));
    } catch (e) {
      setErrors((x) => ({ ...x, images: (e as Error).message }));
    } finally {
      setUploading(false);
    }
  };

  const save = useMutation({
    mutationFn: () => {
      const body = { ...f, price: Number(f.price.replace(/\D/g, '') || 0) };
      return editId ? api<{ id: string }>(`/listings/${editId}`, { method: 'PUT', body }) : api<{ id: string }>('/listings', { body });
    },
    onSuccess: (r) => {
      void qc.invalidateQueries();
      if (!editId) setF(empty(user?.province, user?.district));
      Alert.alert(editId ? 'Đã lưu thay đổi' : 'Đăng tin thành công 🎉', 'Tin của bạn đã hiển thị trên Sang Tay.');
      router.push({ pathname: '/listing/[id]', params: { id: r.id } });
    },
    onError: (e) => {
      if (e instanceof ApiError && e.details) setErrors(e.details);
      Alert.alert('Chưa đăng được', e instanceof ApiError ? (Object.values(e.details ?? {})[0] ?? e.message) : 'Có lỗi xảy ra');
    },
  });

  const districts = PROVINCES.find((p) => p.name === f.province)?.districts ?? [];
  const fields = CATEGORY_FIELDS[f.category] ?? [];
  const priceNum = Number(f.price.replace(/\D/g, '') || 0);
  const checklist = [
    ['Ít nhất 3 ảnh rõ nét', f.images.length >= 3],
    ['Tiêu đề có hãng, model', f.title.length >= 15],
    ['Mô tả từ 50 ký tự', f.description.length >= 50],
  ] as const;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bgPage }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Block n={1} title="Hình ảnh" error={errors.images}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {f.images.map((src, i) => (
              <View key={src} style={{ width: 92, height: 92, borderRadius: radius.md, overflow: 'hidden' }}>
                <Image source={img(src)} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                {i === 0 ? (
                  <View style={{ position: 'absolute', left: 4, bottom: 4, backgroundColor: c.bgBrand, borderRadius: 3, paddingHorizontal: 4 }}>
                    <T v="caption" tone="onBrand" style={{ fontSize: 10 }}>Ảnh bìa</T>
                  </View>
                ) : null}
                <Pressable onPress={() => set('images', f.images.filter((x) => x !== src))} style={{ position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' }}>
                  <X size={13} color="#fff" />
                </Pressable>
              </View>
            ))}
            {f.images.length < 12 ? (
              <Pressable onPress={() => void pick()} style={{ width: 92, height: 92, borderRadius: radius.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.borderBrand, backgroundColor: c.bgBrandSubtle, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                {uploading ? <ActivityIndicator color={c.bgBrand} /> : <ImagePlus size={24} color={c.textBrand} />}
                <T v="caption" tone="brand">{f.images.length}/12</T>
              </Pressable>
            ) : null}
          </View>
        </Block>

        <Block n={2} title="Danh mục" error={errors.category}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {CATEGORIES.map((cat) => (
              <Chip key={cat.slug} label={cat.name} active={f.category === cat.slug} onPress={() => set('category', cat.slug)}
                icon={<CategoryIcon name={cat.icon} size={14} color={f.category === cat.slug ? c.textInverse : c.textSecondary} />} />
            ))}
          </View>
        </Block>

        <Block n={3} title="Thông tin chi tiết">
          <Input label="Tiêu đề *" placeholder="VD: iPhone 13 Pro Max 256GB xanh, pin 89%" value={f.title} onChangeText={(t) => set('title', t)} error={errors.title} maxLength={100} />
          <View style={{ gap: 6 }}>
            <T v="smallM" tone="secondary">Tình trạng *</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {CONDITIONS.map((cd) => <Chip key={cd.value} label={cd.label} active={f.condition === cd.value} onPress={() => set('condition', cd.value)} />)}
            </View>
            {errors.condition ? <T v="small" tone="danger">{errors.condition}</T> : null}
          </View>
          {fields.map((k) => (
            <Input key={k} label={k} value={f.attributes[k] ?? ''} onChangeText={(t) => set('attributes', { ...f.attributes, [k]: t })} />
          ))}
          <Input label="Mô tả *" placeholder="Nguồn gốc, tình trạng, phụ kiện kèm theo, lý do bán…" multiline numberOfLines={5} style={{ minHeight: 120 }} value={f.description} onChangeText={(t) => set('description', t)} error={errors.description} />
        </Block>

        <Block n={4} title="Giá bán">
          <Input label="Giá (đ) *" keyboardType="number-pad" placeholder="0 = Cho tặng" value={f.price ? Number(f.price.replace(/\D/g, '')).toLocaleString('vi-VN') : ''} onChangeText={(t) => set('price', t.replace(/\D/g, ''))} error={errors.price} />
          {f.price ? <T v="small" tone="price">{formatPrice(priceNum)}</T> : null}
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="bodyM">Cho phép thương lượng</T>
            <Switch value={f.negotiable} onValueChange={(v) => set('negotiable', v)} trackColor={{ true: c.bgBrand }} />
          </Row>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <T v="bodyM">Giao hàng toàn quốc</T>
              <T v="caption" tone="tertiary">Người mua có thể “Mua ngay” và thanh toán đảm bảo</T>
            </View>
            <Switch value={f.allowShipping} onValueChange={(v) => set('allowShipping', v)} trackColor={{ true: c.bgBrand }} />
          </Row>
        </Block>

        <Block n={5} title="Khu vực" error={errors.district}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {PROVINCES.map((p) => <Chip key={p.name} label={p.name} active={f.province === p.name} onPress={() => { set('province', p.name); set('district', ''); }} />)}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {districts.map((d) => <Chip key={d} label={d} active={f.district === d} onPress={() => set('district', d)} />)}
          </View>
        </Block>

        <View style={{ backgroundColor: c.bgWarningSubtle, borderRadius: radius.lg, padding: spacing.lg, gap: 6 }}>
          <T v="smallM">Mẹo để bán nhanh hơn</T>
          {checklist.map(([label, ok]) => (
            <Row key={label} gap={6}>
              {ok ? <CheckCircle2 size={16} color={c.success} /> : <Circle size={16} color={c.textTertiary} />}
              <T v="small" tone={ok ? 'primary' : 'secondary'}>{label}</T>
            </Row>
          ))}
        </View>

        <Button title={editId ? 'Lưu thay đổi' : 'Đăng tin'} size="lg" loading={save.isPending} onPress={() => save.mutate()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
