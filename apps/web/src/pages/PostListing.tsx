import { CATEGORIES, CATEGORY_FIELDS, CONDITIONS, PROVINCES, formatPrice, type ListingDetail, type ListingInput } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Camera, CheckCircle2, ImagePlus, Lightbulb, Loader2, Star, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import { CategoryIcon } from '@/components/CategoryIcon';
import { listingHref } from '@/components/ProductCard';
import { LocationPicker } from '@/components/LocationPicker';
import { Media } from '@/components/Media';
import { PageTitle } from '@/components/nav';
import { Button, Card, Chip, Field, Input, Select, Textarea, Toggle } from '@/components/ui';
import { api, ApiError, img } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { useListing } from '@/lib/queries';

type Form = Omit<ListingInput, 'price'> & { price: string };
const empty = (province?: string | null, district?: string | null): Form => ({
  title: '', description: '', price: '', negotiable: false, category: '', condition: '', province: province ?? 'TP.HCM',
  district: district ?? '', allowShipping: true, attributes: {}, images: [],
});

function Section({ n, title, desc, children, error }: { n: number; title: string; desc?: string; children: ReactNode; error?: string }) {
  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand text-label-s text-white">{n}</span>
        <div><h2 className="text-h4">{title}</h2>{desc && <p className="text-body-s text-fg-3">{desc}</p>}</div>
      </div>
      {children}
      {error && <p className="mt-2 text-caption text-danger-fg">{error}</p>}
    </Card>
  );
}

export default function PostListing() {
  const { id } = useParams();
  const editing = Boolean(id);
  const existing = useListing(id);
  const { user } = useAuth();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [f, setF] = useState<Form>(() => empty(user?.province, user?.district));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const l: ListingDetail | undefined = existing.data;
    if (l) setF({ title: l.title, description: l.description, price: String(l.price), negotiable: l.negotiable, category: l.category, condition: l.condition, province: l.province, district: l.district, allowShipping: l.allowShipping, attributes: l.attributes, images: l.images, lat: l.location?.lat ?? null, lng: l.location?.lng ?? null });
  }, [existing.data]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => { setF((p) => ({ ...p, [k]: v })); setErrors((e) => ({ ...e, [k]: '' })); };

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    const fd = new FormData();
    Array.from(files).slice(0, 12 - f.images.length).forEach((file) => fd.append('files', file));
    setUploading(true);
    try {
      const r = await api<{ urls: string[] }>('/uploads', { form: fd });
      set('images', [...f.images, ...r.urls]);
    } catch (e) {
      setErrors((x) => ({ ...x, images: (e as Error).message }));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const save = useMutation({
    mutationFn: () => {
      const body = { ...f, price: Number(f.price.replace(/\D/g, '') || 0) };
      return editing ? api<{ id: string; slug: string }>(`/listings/${id}`, { method: 'PUT', body }) : api<{ id: string; slug: string }>('/listings', { body });
    },
    onSuccess: (r) => {
      void qc.invalidateQueries();
      nav(listingHref(r), { state: { posted: true } });
    },
    onError: (e) => {
      if (e instanceof ApiError && e.details) setErrors(e.details);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
  });

  const districts = PROVINCES.find((p) => p.name === f.province)?.districts ?? [];
  const fields = CATEGORY_FIELDS[f.category] ?? [];
  const priceNum = Number(f.price.replace(/\D/g, '') || 0);
  const checklist = [
    ['Ít nhất 3 ảnh rõ nét', f.images.length >= 3],
    ['Tiêu đề có hãng, model', f.title.length >= 15],
    ['Mô tả từ 50 ký tự', f.description.length >= 50],
    ['Điền thông số', Object.values(f.attributes).filter(Boolean).length >= 2],
  ] as const;

  return (
    <div className="container-page py-6">
      <PageTitle sub="Miễn phí · Duyệt tự động · Hiển thị 60 ngày">{editing ? 'Sửa tin đăng' : 'Đăng tin mới'}</PageTitle>
      {Object.values(errors).some(Boolean) && (
        <div className="mb-4 rounded-md border border-danger/30 bg-danger-subtle p-4 text-danger-fg">Vui lòng kiểm tra lại: {Object.values(errors).filter(Boolean)[0]}</div>
      )}
      <form className="grid gap-6 lg:grid-cols-[1fr_340px]" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div className="space-y-4">
          <Section n={1} title="Hình ảnh sản phẩm" desc="Tối đa 12 ảnh. Ảnh đầu tiên là ảnh bìa." error={errors.images}>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
              {f.images.map((src, i) => (
                <div key={src} className="group relative aspect-square overflow-hidden rounded-md border border-line">
                  <img src={img(src) ?? ''} alt="" className="size-full object-cover" />
                  {i === 0 ? <span className="absolute bottom-1 left-1 rounded-xs bg-brand px-1.5 text-[10px] font-semibold text-white">Ảnh bìa</span> : (
                    <button type="button" onClick={() => set('images', [src, ...f.images.filter((x) => x !== src)])} className="absolute bottom-1 left-1 hidden items-center gap-1 rounded-xs bg-black/60 px-1.5 text-[10px] text-white group-hover:flex"><Star className="size-3" />Làm bìa</button>
                  )}
                  <button type="button" aria-label="Xoá ảnh" onClick={() => set('images', f.images.filter((x) => x !== src))} className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full bg-black/60 text-white"><X className="size-3.5" /></button>
                </div>
              ))}
              {f.images.length < 12 && (
                <button type="button" onClick={() => fileRef.current?.click()} className="flex aspect-square flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-brand/50 bg-brand-subtle text-fg-brand hover:border-brand">
                  {uploading ? <Loader2 className="size-6 animate-spin" /> : <ImagePlus className="size-6" />}
                  <span className="text-caption font-semibold">{uploading ? 'Đang tải…' : 'Thêm ảnh'}</span>
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => void upload(e.target.files)} />
          </Section>

          <Section n={2} title="Danh mục" error={errors.category}>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {CATEGORIES.map((c) => (
                <button type="button" key={c.slug} onClick={() => set('category', c.slug)} className={cn('flex flex-col items-center gap-1.5 rounded-md border p-3 text-center text-caption font-medium transition', f.category === c.slug ? 'border-brand bg-brand-subtle text-fg-brand' : 'border-line hover:border-line-strong')}>
                  <CategoryIcon name={c.icon} className="size-5" /> {c.name}
                </button>
              ))}
            </div>
          </Section>

          <Section n={3} title="Thông tin chi tiết">
            <div className="space-y-4">
              <Field label="Tiêu đề tin" required error={errors.title} hint={`${f.title.length}/100 · Ví dụ: iPhone 13 Pro 128GB xanh, pin 90%`}>
                <Input value={f.title} maxLength={100} onChange={(e) => set('title', e.target.value)} invalid={Boolean(errors.title)} placeholder="Tên sản phẩm, hãng, model, màu…" />
              </Field>
              <Field label="Tình trạng" required error={errors.condition}>
                <div className="flex flex-wrap gap-2">{CONDITIONS.map((c) => <Chip key={c.value} selected={f.condition === c.value} onClick={() => set('condition', c.value)}>{c.label}</Chip>)}</div>
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Giá bán (đ)" required error={errors.price} hint={priceNum ? formatPrice(priceNum) : 'Nhập 0 nếu cho tặng'}>
                  <Input inputMode="numeric" value={f.price ? Number(f.price.replace(/\D/g, '')).toLocaleString('vi-VN') : ''} onChange={(e) => set('price', e.target.value.replace(/\D/g, ''))} invalid={Boolean(errors.price)} placeholder="VD: 5.500.000" />
                </Field>
                <div className="flex items-center pt-6"><Toggle checked={f.negotiable} onChange={(v) => set('negotiable', v)} label="Có thể thương lượng" /></div>
              </div>
              <Field label="Mô tả" required error={errors.description} hint={`${f.description.length}/3000 · Nêu xuất xứ, thời gian sử dụng, lỗi (nếu có), phụ kiện kèm theo`}>
                <Textarea value={f.description} maxLength={3000} rows={6} onChange={(e) => set('description', e.target.value)} invalid={Boolean(errors.description)} />
              </Field>
              {fields.length > 0 && (
                <div className="grid gap-3 rounded-md bg-subtle p-4 sm:grid-cols-2">
                  <p className="text-label-m sm:col-span-2">Thông số (không bắt buộc)</p>
                  {fields.map((k) => (
                    <Field key={k} label={k}>
                      <Input className="h-10 text-sm" value={f.attributes[k] ?? ''} onChange={(e) => set('attributes', { ...f.attributes, [k]: e.target.value })} />
                    </Field>
                  ))}
                </div>
              )}
            </div>
          </Section>

          <Section n={4} title="Khu vực & giao dịch">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Tỉnh / Thành phố" required error={errors.province}>
                <Select value={f.province} onChange={(e) => setF((x) => ({ ...x, province: e.target.value, district: '', lat: null, lng: null }))}>{PROVINCES.map((p) => <option key={p.name}>{p.name}</option>)}</Select>
              </Field>
              <Field label="Quận / Huyện" required error={errors.district}>
                <Select value={f.district} onChange={(e) => setF((x) => ({ ...x, district: e.target.value, lat: null, lng: null }))} invalid={Boolean(errors.district)}>
                  <option value="">Chọn quận/huyện</option>{districts.map((d) => <option key={d}>{d}</option>)}
                </Select>
              </Field>
            </div>
            <div className="mt-4">
              <LocationPicker value={f.address} onPick={(p) => setF((x) => ({
                ...x, lat: p.lat, lng: p.lng, address: p.address ?? x.address,
                ...(p.province && p.district ? { province: p.province, district: p.district } : {}),
              }))} />
            </div>
            <div className="mt-5 rounded-md border border-line p-4">
              <Toggle checked={f.allowShipping} onChange={(v) => set('allowShipping', v)} label="Cho phép “Mua ngay” qua Sang Tay" hint="Người mua thanh toán qua VNPay/VietQR, Sang Tay giữ tiền đến khi họ nhận hàng." />
            </div>
          </Section>

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" size="lg" onClick={() => nav(-1)}>Huỷ</Button>
            <Button type="submit" size="lg" loading={save.isPending}>{editing ? 'Lưu thay đổi' : 'Đăng tin'}</Button>
          </div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-32 lg:self-start">
          <Card className="overflow-hidden">
            <p className="border-b border-line px-4 py-3 text-label-m">Xem trước</p>
            <div className="p-4">
              <div className="overflow-hidden rounded-lg border border-line">
                <div className="aspect-square">
                  {f.images[0] ? <img src={img(f.images[0]) ?? ''} alt="" className="size-full object-cover" /> : <Media category={f.category || 'dien-thoai'} alt="" className="size-full" />}
                </div>
                <div className="space-y-1 p-3">
                  <p className="line-clamp-2 min-h-10 text-body-s font-medium">{f.title || 'Tiêu đề tin đăng'}</p>
                  <p className="text-price-s text-price">{priceNum ? formatPrice(priceNum) : '— đ'}</p>
                  <p className="text-caption text-fg-3">{f.district || 'Quận/huyện'}, {f.province} · Vừa xong</p>
                </div>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <p className="mb-3 flex items-center gap-2 text-label-m"><Lightbulb className="size-4 text-warning" />Mẹo bán nhanh</p>
            <ul className="space-y-2 text-body-s">
              {checklist.map(([t, ok]) => (
                <li key={t} className={cn('flex items-center gap-2', ok ? 'text-success-fg' : 'text-fg-3')}><CheckCircle2 className="size-4" />{t}</li>
              ))}
            </ul>
            <p className="mt-3 flex items-center gap-2 text-caption text-fg-3"><Camera className="size-4" />Chụp ảnh dưới ánh sáng tự nhiên, đủ các góc.</p>
          </Card>
        </aside>
      </form>
    </div>
  );
}
