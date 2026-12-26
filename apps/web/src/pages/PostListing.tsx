import {
  CATEGORIES, CATEGORY_FIELDS, canShip, CONDITIONS, PROVINCES, WARRANTY_FIELD, categoryBySlug, conditionLabel, formatPrice, formatPriceShort, formatTime, listingInputSchema,
  type ListingDetail, type ListingInput,
} from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Camera, Check, Eye, Info, Loader2, Send, Sparkles, Star, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { CategoryIcon } from '@/components/CategoryIcon';
import { listingHref } from '@/components/ProductCard';
import { LoadError } from '@/components/LoadError';
import { LocationPicker } from '@/components/LocationPicker';
import { toast } from '@/components/Toaster';
import { Button, Card, Chip, Field, Input, Modal, Select, Spinner, Textarea, Toggle } from '@/components/ui';
import { api, ApiError, img } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { clearDraft, readDraft, saveDraft, type ListingForm } from '@/lib/draft';
import { useListing, usePriceSuggestion } from '@/lib/queries';
import { useTitle } from '@/lib/title';
import { useDebounced } from '@/lib/useDebounced';
import { NotFound } from './Static';

const empty = (province?: string | null, district?: string | null): ListingForm => ({
  title: '', description: '', price: '', negotiable: true, category: '', condition: '', province: province ?? 'TP.HCM',
  district: district ?? '', allowShipping: true, attributes: {}, images: [],
});
const toInput = (f: ListingForm): ListingInput => ({ ...f, price: Number(f.price || 0) });

const STEPS = [
  { id: 'category', label: 'Danh mục' },
  { id: 'photos', label: 'Hình ảnh' },
  { id: 'details', label: 'Thông tin chi tiết' },
  { id: 'price', label: 'Giá bán' },
  { id: 'place', label: 'Khu vực & liên hệ' },
] as const;

function Section({ n, id, title, desc, children, error }: { n: number; id: string; title: string; desc?: string; children: ReactNode; error?: string }) {
  return (
    <Card id={id} className="scroll-mt-36 p-5 sm:p-6">
      <div className="mb-4 flex items-center gap-3">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-inverse text-label-s text-[var(--bg-surface)]">{n}</span>
        <div><h2 className="text-h4">{title}</h2>{desc && <p className="text-body-s text-fg-2">{desc}</p>}</div>
      </div>
      {children}
      {error && <p className="mt-2 text-caption text-danger-fg">{error}</p>}
    </Card>
  );
}

function Progress({ done }: { done: boolean[] }) {
  const percent = Math.round((done.filter(Boolean).length / done.length) * 100);
  const current = done.indexOf(false);
  return (
    <Card className="space-y-4 p-5">
      <div className="space-y-1.5">
        <p className="text-label-l">Tiến độ đăng tin</p>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-brand transition-all" style={{ width: `${percent}%` }} /></div>
        <p className="text-caption text-fg-2">Hoàn thành {percent}%</p>
      </div>
      <ol className="hidden space-y-1 lg:block">
        {STEPS.map((s, i) => (
          <li key={s.id}>
            <a href={`#${s.id}`} onClick={(e) => { e.preventDefault(); document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth' }); }}
              className={cn('flex items-center gap-3 rounded-md px-2.5 py-2 text-sm', i === current ? 'bg-brand-subtle font-semibold text-fg-brand' : 'hover:bg-subtle', !done[i] && i !== current && 'text-fg-2')}>
              <span className={cn('flex size-5 items-center justify-center rounded-full', done[i] ? 'bg-success text-white' : i === current ? 'bg-brand' : 'border-[1.5px] border-line-strong')}>
                {done[i] ? <Check className="size-3.5" strokeWidth={3} /> : i === current && <span className="size-2 rounded-full bg-white" />}
              </span>
              {s.label}
            </a>
          </li>
        ))}
      </ol>
      <div className="hidden rounded-md bg-info-subtle p-4 lg:block">
        <p className="mb-1 flex items-center gap-1.5 text-label-m text-link"><Info className="size-4" /> Mẹo bán nhanh</p>
        <p className="text-body-s text-fg-2">Chụp ảnh nơi đủ sáng, chụp cả các vết trầy (nếu có). Ghi rõ tình trạng và bảo hành.</p>
      </div>
    </Card>
  );
}

function PriceHint({ category, title, price }: { category: string; title: string; price: number }) {
  const { data } = usePriceSuggestion(category, useDebounced(title.trim(), 500));
  if (!data) return (
    <div className="rounded-md bg-subtle p-4 text-body-s text-fg-2">Chọn danh mục và nhập tiêu đề để xem khoảng giá của các tin tương tự.</div>
  );
  const verdict = !price ? '' : price < data.low ? 'Giá của bạn thấp hơn mặt bằng' : price > data.high ? 'Giá của bạn cao hơn mặt bằng' : 'Giá của bạn hợp lý';
  return (
    <div className="rounded-md bg-success-subtle p-4">
      <p className="flex items-center gap-1.5 text-label-m text-success-fg"><Sparkles className="size-4" /> Giá gợi ý theo tin tương tự</p>
      <p className="mt-0.5 text-body-s">{data.low === data.high ? `Khoảng ${formatPrice(data.low)}` : `${formatPrice(data.low)} – ${formatPrice(data.high)}`}{verdict && ` · ${verdict}`}</p>
      <p className="text-caption text-fg-2">Tính từ {data.count} tin trên Sang Tay</p>
    </div>
  );
}

function Preview({ f, onClose }: { f: ListingForm; onClose: () => void }) {
  const specs = Object.entries(f.attributes).filter(([, v]) => v);
  return (
    <Modal title="Xem trước tin đăng" onClose={onClose} className="max-w-xl">
      <div className="space-y-4">
        {f.images[0]
          ? <img src={img(f.images[0]) ?? ''} alt="" className="aspect-[4/3] w-full rounded-md bg-[#141925] object-contain" />
          : <div className="flex aspect-[4/3] items-center justify-center rounded-md bg-subtle text-fg-3">Chưa có ảnh</div>}
        <div>
          <p className="text-h3">{f.title || 'Chưa có tiêu đề'}</p>
          <p className="text-price-m text-price">{f.price ? formatPrice(Number(f.price)) : 'Chưa nhập giá'}</p>
          <p className="text-body-s text-fg-2">{[f.district, f.province].filter(Boolean).join(', ')}{f.condition && ` · ${conditionLabel(f.condition)}`}</p>
        </div>
        {specs.length > 0 && (
          <dl className="grid gap-x-6 sm:grid-cols-2">
            {specs.map(([k, v]) => <div key={k} className="flex justify-between gap-3 border-b border-dashed border-line py-2 text-sm"><dt className="text-fg-2">{k}</dt><dd className="font-medium">{v}</dd></div>)}
          </dl>
        )}
        <p className="whitespace-pre-line text-sm text-fg-2">{f.description || 'Chưa có mô tả'}</p>
      </div>
    </Modal>
  );
}

/** Đổi từ sửa tin sang đăng tin mới phải bắt đầu lại với form trống */
export default function PostListing() {
  const { id } = useParams();
  return <Editor key={id ?? 'new'} id={id} />;
}

function Editor({ id }: { id?: string }) {
  const editing = Boolean(id);
  const [params] = useSearchParams();
  useTitle(editing ? 'Sửa tin đăng' : 'Đăng tin mới');
  const existing = useListing(id);
  const { user } = useAuth();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [draft] = useState(() => (editing ? null : readDraft(user!.id)));
  const [f, setF] = useState<ListingForm>(() => draft?.form ?? { ...empty(user?.province, user?.district), category: categoryBySlug(params.get('category') ?? '')?.slug ?? '' });
  const [savedAt, setSavedAt] = useState<string | null>(draft?.savedAt ?? null);
  const [pickingCategory, setPickingCategory] = useState(false);
  const [preview, setPreview] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const touched = useRef(false);

  const loaded = useRef(false);
  useEffect(() => {
    const l: ListingDetail | undefined = existing.data;
    if (!l || loaded.current) return;
    loaded.current = true;
    setF({ title: l.title, description: l.description, price: String(l.price), negotiable: l.negotiable, category: l.category, condition: l.condition, province: l.province, district: l.district, allowShipping: l.allowShipping, attributes: l.attributes, images: l.images, lat: l.location?.lat ?? null, lng: l.location?.lng ?? null });
  }, [existing.data]);

  useEffect(() => {
    if (editing || !touched.current) return;
    const t = setTimeout(() => setSavedAt(saveDraft(user!.id, f)), 800);
    return () => clearTimeout(t);
  }, [f, editing, user]);

  const patch = (p: Partial<ListingForm>) => {
    touched.current = true;
    setF((x) => ({ ...x, ...p }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in p))));
  };

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    const fd = new FormData();
    Array.from(files).slice(0, 12 - f.images.length).forEach((file) => fd.append('files', file));
    setUploading(true);
    try {
      const r = await api<{ urls: string[] }>('/uploads', { form: fd });
      patch({ images: [...f.images, ...r.urls] });
    } catch (e) {
      setErrors((x) => ({ ...x, images: (e as Error).message }));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const showErrors = (details: Record<string, string>) => {
    setErrors(details);
    const step = details.category ? 'category' : details.images ? 'photos' : details.title || details.condition || details.description ? 'details' : details.price ? 'price' : 'place';
    document.getElementById(step)?.scrollIntoView({ behavior: 'smooth' });
  };
  const save = useMutation({
    mutationFn: () => {
      const body = toInput(f);
      return editing ? api<{ id: string; slug: string }>(`/listings/${id}`, { method: 'PUT', body }) : api<{ id: string; slug: string }>('/listings', { body });
    },
    onSuccess: (r) => {
      if (!editing) { touched.current = false; clearDraft(user!.id); }
      void qc.invalidateQueries();
      toast(editing ? 'Đã lưu thay đổi' : 'Tin của bạn đã được đăng');
      nav(listingHref(r));
    },
    onError: (e) => (e instanceof ApiError && e.details ? showErrors(e.details) : toast((e as Error).message, 'error')),
  });
  const submit = () => {
    if (f.price === '') return showErrors({ ...validate(), price: 'Nhập giá bán (0 nếu cho tặng)' });
    const details = validate();
    if (Object.keys(details).length) return showErrors(details);
    save.mutate();
  };
  const validate = () => {
    const r = listingInputSchema.safeParse(toInput(f));
    return r.success ? {} : Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message]));
  };

  const cat = categoryBySlug(f.category);
  const districts = PROVINCES.find((p) => p.name === f.province)?.districts ?? [];
  const fields = [...new Set([...(CATEGORY_FIELDS[f.category] ?? []), ...(f.attributes[WARRANTY_FIELD] ? [WARRANTY_FIELD] : [])])];
  const price = Number(f.price || 0);
  const done = [
    Boolean(f.category), f.images.length > 0, f.title.trim().length >= 8 && Boolean(f.condition) && f.description.trim().length >= 20, f.price !== '', Boolean(f.province && f.district),
  ];

  if (editing && !existing.data) return existing.error ? <LoadError error={existing.error} onRetry={() => void existing.refetch()} /> : <div className="flex justify-center py-24"><Spinner /></div>;
  if (existing.data && existing.data.seller.id !== user!.id) return <NotFound />;

  return (
    <div className="container-page pt-6">
      <h1 className="text-h1">{editing ? 'Sửa tin đăng' : 'Đăng tin mới'}</h1>
      <p className="mb-5 mt-1 text-fg-2">Miễn phí, tin hiển thị 60 ngày. Ảnh thật và mô tả rõ ràng giúp người mua yên tâm hơn.</p>
      <div className="grid items-start gap-5 lg:grid-cols-[256px_1fr]">
        <aside className="lg:sticky lg:top-36"><Progress done={done} /></aside>
        <div className="min-w-0 space-y-4">
          <Section n={1} id="category" title="Danh mục" error={errors.category}>
            {cat && !pickingCategory ? (
              <div className="flex items-center gap-3 rounded-md bg-subtle p-3.5">
                <span className="flex size-9 items-center justify-center rounded-md bg-brand-subtle text-fg-brand"><CategoryIcon name={cat.icon} className="size-5" /></span>
                <p className="flex-1 text-label-l">{cat.name}</p>
                <button type="button" className="text-label-m text-fg-brand" onClick={() => setPickingCategory(true)}>Thay đổi</button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {CATEGORIES.map((c) => (
                  <button type="button" key={c.slug} onClick={() => { patch({ category: c.slug }); setPickingCategory(false); }} className={cn('flex items-center gap-2.5 rounded-md border p-3 text-left text-body-s font-medium transition', f.category === c.slug ? 'border-brand bg-brand-subtle text-fg-brand' : 'border-line hover:border-line-strong')}>
                    <CategoryIcon name={c.icon} className="size-5 shrink-0 text-fg-brand" /> {c.name}
                  </button>
                ))}
              </div>
            )}
          </Section>

          <Section n={2} id="photos" title="Hình ảnh" desc="Tối đa 12 ảnh, ảnh đầu tiên là ảnh bìa" error={errors.images}>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 xl:grid-cols-6">
              {f.images.length < 12 && (
                <button type="button" disabled={uploading} onClick={() => fileRef.current?.click()} className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-brand/60 bg-brand-subtle text-fg-brand hover:border-brand">
                  {uploading ? <Loader2 className="size-6 animate-spin" /> : <Camera className="size-6" />}
                  <span className="text-label-m">{uploading ? 'Đang tải…' : 'Thêm ảnh'}</span>
                  <span className="text-caption text-fg-2">{f.images.length}/12</span>
                </button>
              )}
              {f.images.map((src, i) => (
                <div key={src} className="group relative aspect-square overflow-hidden rounded-lg border border-line">
                  <img src={img(src) ?? ''} alt={`Ảnh ${i + 1}`} className="size-full object-cover" />
                  {i === 0 ? <span className="absolute bottom-1.5 left-1.5 rounded-xs bg-[#141925] px-2 py-0.5 text-label-s text-white">Ảnh bìa</span> : (
                    <button type="button" onClick={() => patch({ images: [src, ...f.images.filter((x) => x !== src)] })} className="absolute bottom-1.5 left-1.5 flex items-center gap-1 rounded-xs bg-black/60 px-1.5 py-0.5 text-caption text-white transition group-hover:opacity-100 lg:opacity-0"><Star className="size-3" />Làm bìa</button>
                  )}
                  <button type="button" aria-label="Xoá ảnh" onClick={() => patch({ images: f.images.filter((x) => x !== src) })} className="absolute right-1.5 top-1.5 flex size-6 items-center justify-center rounded-full bg-black/60 text-white"><X className="size-3.5" /></button>
                </div>
              ))}
            </div>
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => void upload(e.target.files)} />
          </Section>

          <Section n={3} id="details" title="Thông tin chi tiết">
            <div className="space-y-4">
              <Field label="Tiêu đề tin đăng" required error={errors.title} hint={`${f.title.length}/100 ký tự`}>
                <Input value={f.title} maxLength={100} onChange={(e) => patch({ title: e.target.value })} invalid={Boolean(errors.title)} placeholder="iPhone 14 Pro Max 256GB tím, pin 89%, máy zin" />
              </Field>
              {fields.length > 0 && (
                <div className="grid gap-4 sm:grid-cols-2">
                  {fields.map((k) => <Field key={k} label={k}><Input value={f.attributes[k] ?? ''} maxLength={80} onChange={(e) => patch({ attributes: { ...f.attributes, [k]: e.target.value } })} /></Field>)}
                </div>
              )}
              <div className="space-y-1.5">
                <p className="text-label-m">Tình trạng<span className="text-danger"> *</span></p>
                <div className="flex flex-wrap gap-2">{CONDITIONS.map((c) => <Chip key={c.value} selected={f.condition === c.value} onClick={() => patch({ condition: c.value })}>{c.label}</Chip>)}</div>
                {errors.condition && <p className="text-caption text-danger-fg">{errors.condition}</p>}
              </div>
              <Field label="Mô tả chi tiết" required error={errors.description} hint={`Nên có: xuất xứ, thời gian sử dụng, bảo hành, phụ kiện đi kèm. ${f.description.length}/3000 ký tự`}>
                <Textarea value={f.description} maxLength={3000} rows={5} onChange={(e) => patch({ description: e.target.value })} invalid={Boolean(errors.description)} />
              </Field>
            </div>
          </Section>

          <Section n={4} id="price" title="Giá bán">
            <div className="space-y-4">
              <div className="grid items-start gap-4 sm:grid-cols-2">
                <Field label="Giá bán (đ)" required error={errors.price} hint={f.price === '' ? 'Nhập 0 nếu cho tặng' : price ? `= ${formatPriceShort(price)} đồng` : 'Cho tặng'}>
                  <Input inputMode="numeric" value={f.price === '' ? '' : price.toLocaleString('vi-VN')} onChange={(e) => patch({ price: e.target.value.replace(/\D/g, '').slice(0, 12) })} invalid={Boolean(errors.price)} placeholder="18.500.000" />
                </Field>
                <div className="sm:pt-6"><PriceHint category={f.category} title={f.title} price={price} /></div>
              </div>
              <Toggle leading checked={f.negotiable} onChange={(v) => patch({ negotiable: v })} label="Cho phép người mua trả giá" />
              <Toggle leading checked={f.allowShipping} onChange={(v) => patch({ allowShipping: v })} label={f.category && !canShip(f.category) ? 'Bán qua Sang Tay (thanh toán đảm bảo, hẹn gặp để giao)' : 'Bán qua Sang Tay (thanh toán đảm bảo, hỗ trợ giao hàng)'} />
            </div>
          </Section>

          <Section n={5} id="place" title="Khu vực & liên hệ">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Tỉnh/Thành phố" required error={errors.province}>
                <Select value={f.province} onChange={(e) => patch({ province: e.target.value, district: '', lat: null, lng: null })}>{PROVINCES.map((p) => <option key={p.name}>{p.name}</option>)}</Select>
              </Field>
              <Field label="Quận/Huyện" required error={errors.district}>
                <Select value={f.district} onChange={(e) => patch({ district: e.target.value, lat: null, lng: null })} invalid={Boolean(errors.district)}>
                  <option value="">Chọn quận/huyện</option>{districts.map((d) => <option key={d}>{d}</option>)}
                </Select>
              </Field>
            </div>
            <div className="mt-4">
              <LocationPicker value={f.address} onPick={(p) => patch({
                lat: p.lat, lng: p.lng, address: p.address ?? f.address,
                ...(p.province && p.district ? { province: p.province, district: p.district } : {}),
              })} />
            </div>
          </Section>
        </div>
      </div>

      <div className="sticky bottom-16 z-30 -mx-4 mt-6 border-t border-line bg-surface px-4 md:bottom-0 lg:mx-[calc(50%-50vw)] lg:px-[calc(50vw-50%)]">
        <div className="flex items-center gap-3 py-3">
          <p className="hidden flex-1 items-center gap-2 text-body-s text-fg-2 sm:flex">
            {!editing && savedAt && <><Check className="size-4 text-success" /> Đã tự động lưu nháp lúc {formatTime(savedAt)}</>}
          </p>
          <Button variant="ghost" size="lg" className="text-fg max-sm:px-3" icon={<Eye className="size-5" />} onClick={() => setPreview(true)}><span className="max-sm:sr-only">Xem trước</span></Button>
          {editing
            ? <Button variant="outline" size="lg" className="max-sm:flex-1" onClick={() => nav(-1)}>Huỷ</Button>
            : <Button variant="outline" size="lg" className="max-sm:flex-1" onClick={() => { setSavedAt(saveDraft(user!.id, f)); toast('Đã lưu nháp trên trình duyệt này'); }}>Lưu nháp</Button>}
          <Button size="lg" className="max-sm:flex-1" icon={<Send className="size-4" />} loading={save.isPending} disabled={uploading} onClick={submit}>{editing ? 'Lưu thay đổi' : 'Đăng tin'}</Button>
        </div>
      </div>
      {preview && <Preview f={f} onClose={() => setPreview(false)} />}
    </div>
  );
}
