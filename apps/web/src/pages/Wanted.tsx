import { CATEGORIES, PROVINCES, PROVINCE_NAMES } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PackageSearch, Plus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Pagination } from '@/components/nav';
import { toast } from '@/components/Toaster';
import { Button, Chip, EmptyState, Field, Input, Modal, Select, Skeleton, Textarea } from '@/components/ui';
import { WantedCard } from '@/components/WantedCard';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useWanted } from '@/lib/queries';
import { useTitle } from '@/lib/title';

function WantedDialog({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [f, setF] = useState({ title: '', description: '', category: '', maxPrice: '', province: user?.province ?? 'TP.HCM', district: user?.district ?? '' });
  const save = useMutation({
    mutationFn: () => api('/wanted', { body: { ...f, maxPrice: f.maxPrice ? Number(f.maxPrice) : null } }),
    onSuccess: () => { toast('Đã đăng tin cần mua'); void qc.invalidateQueries({ queryKey: ['wanted'] }); onClose(); },
  });
  const err = save.error instanceof ApiError ? save.error : null;
  return (
    <Modal title="Bạn đang tìm món gì?" onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="Món cần mua" error={err?.details?.title}><Input value={f.title} maxLength={80} placeholder="Ví dụ: Cần mua xe đạp cho bé 6 tuổi" onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Danh mục" error={err?.details?.category}><Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}><option value="">Chọn danh mục</option>{CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</Select></Field>
          <Field label="Ngân sách tối đa (đ)" hint="Để trống nếu muốn thoả thuận" error={err?.details?.maxPrice}><Input inputMode="numeric" value={f.maxPrice && Number(f.maxPrice).toLocaleString('vi-VN')} onChange={(e) => setF({ ...f, maxPrice: e.target.value.replace(/\D/g, '') })} /></Field>
          <Field label="Tỉnh / Thành phố"><Select value={f.province} onChange={(e) => setF({ ...f, province: e.target.value, district: '' })}>{PROVINCE_NAMES.map((p) => <option key={p}>{p}</option>)}</Select></Field>
          <Field label="Quận / Huyện"><Select value={f.district} onChange={(e) => setF({ ...f, district: e.target.value })}><option value="">Tất cả</option>{PROVINCES.find((p) => p.name === f.province)?.districts.map((d) => <option key={d}>{d}</option>)}</Select></Field>
        </div>
        <Field label="Mô tả thêm"><Textarea rows={3} maxLength={500} className="min-h-0" placeholder="Tình trạng mong muốn, kích thước, khi nào cần…" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        {err && !err.details && <p className="text-body-s text-danger-fg" role="alert">{err.message}</p>}
        <Button block size="lg" type="submit" loading={save.isPending}>Đăng tin cần mua</Button>
      </form>
    </Modal>
  );
}

export default function Wanted() {
  const { user } = useAuth();
  useTitle('Cần mua');
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [posting, setPosting] = useState(false);
  const mine = Boolean(user) && params.get('mine') === 'true';
  const query = Object.fromEntries(params.entries());
  const { data, isLoading } = useWanted(mine ? query : { ...query, mine: undefined });
  const set = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    if (!('page' in patch)) next.delete('page');
    for (const [k, v] of Object.entries(patch)) (v ? next.set(k, v) : next.delete(k));
    setParams(next, { preventScrollReset: true });
  };
  const post = () => (user ? setPosting(true) : nav('/dang-nhap', { state: { from: '/can-mua' } }));
  return (
    <div className="container-page space-y-6 py-6">
      <section className="relative overflow-hidden rounded-xl bg-[#0b3a36] px-7 py-9 text-white sm:px-10">
        <PackageSearch aria-hidden className="absolute -bottom-8 right-6 size-52 -rotate-12 text-white/10" strokeWidth={1.25} />
        <div className="relative max-w-xl space-y-4">
          <h1 className="text-[28px] font-extrabold leading-tight sm:text-[36px]">Không thấy món cần tìm?<br />Để người bán tìm bạn</h1>
          <p className="text-body-l text-white/85">Đăng món bạn cần và ngân sách. Ai có sẽ chào hàng và nhắn tin trực tiếp cho bạn.</p>
          <Button size="lg" variant="white" icon={<Plus className="size-5" />} onClick={post}>Đăng tin cần mua</Button>
        </div>
      </section>
      <div className="flex flex-wrap items-center gap-2">
        <Chip selected={!mine} onClick={() => set({ mine: '' })}>Mọi người cần</Chip>
        {user && <Chip selected={mine} onClick={() => set({ mine: 'true' })}>Tin của tôi</Chip>}
        <div className="flex w-full gap-2 sm:ml-auto sm:w-auto">
          <Select aria-label="Danh mục" className="h-10 text-sm" value={params.get('category') ?? ''} onChange={(e) => set({ category: e.target.value })}><option value="">Mọi danh mục</option>{CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</Select>
          <Select aria-label="Khu vực" className="h-10 text-sm" value={params.get('province') ?? ''} onChange={(e) => set({ province: e.target.value })}><option value="">Toàn quốc</option>{PROVINCE_NAMES.map((p) => <option key={p}>{p}</option>)}</Select>
        </div>
      </div>
      {isLoading ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-52" />)}</div> : !data?.items.length ? (
        <div className="rounded-lg border border-dashed border-line-strong"><EmptyState icon={<PackageSearch className="size-7" />} title={mine ? 'Bạn chưa đăng tin cần mua nào' : 'Chưa có ai tìm mua ở mục này'} action={<Button onClick={post}>Đăng tin cần mua</Button>} /></div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{data.items.map((p) => <WantedCard key={p.id} post={p} />)}</div>
      )}
      {data && <Pagination page={data.page} totalPages={data.totalPages} onChange={(p) => set({ page: String(p) })} />}
      {posting && <WantedDialog onClose={() => setPosting(false)} />}
    </div>
  );
}
