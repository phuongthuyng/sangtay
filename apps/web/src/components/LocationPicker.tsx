import { nearestDistrict, type LatLng } from '@sangtay/shared';
import { useQuery } from '@tanstack/react-query';
import { LocateFixed, MapPin, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, Field, Input } from '@/components/ui';
import { api } from '@/lib/api';
import { usePosition } from '@/lib/geo';
import { useFeatures } from '@/lib/meta';

type Picked = { lat: number; lng: number; address?: string; province?: string; district?: string };
type Prediction = { placeId: string; main: string; secondary: string };

/**
 * Chọn vị trí giao dịch: "Dùng vị trí hiện tại" (GPS → Goong reverse geocode) hoặc gõ địa chỉ (Goong Autocomplete).
 * Toạ độ được server làm tròn ~200m trước khi lưu, không lộ địa chỉ chính xác.
 */
export function LocationPicker({ value, onPick }: { value?: string; onPick: (p: Picked) => void }) {
  const features = useFeatures();
  const geo = usePosition();
  const [text, setText] = useState(value ?? '');
  const [debounced, setDebounced] = useState('');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { const t = setTimeout(() => setDebounced(text.trim()), 300); return () => clearTimeout(t); }, [text]);
  const sugg = useQuery({
    queryKey: ['geo-ac', debounced],
    queryFn: () => api<Prediction[]>('/geo/autocomplete', { query: { input: debounced, ...(geo.pos ? { lat: String(geo.pos.lat), lng: String(geo.pos.lng) } : {}) } }),
    enabled: features.goong && open && debounced.length >= 3,
  });

  const fromPos = async (pos: LatLng) => {
    setBusy(true);
    try {
      const r = await api<{ address: string | null; province: string | null; district: string | null }>('/geo/reverse', { query: { lat: String(pos.lat), lng: String(pos.lng) } });
      if (r.address) setText(r.address);
      onPick({ ...pos, address: r.address ?? undefined, province: r.province ?? undefined, district: r.district ?? undefined });
    } finally { setBusy(false); }
  };
  // Người dùng vừa cho phép định vị → điền luôn
  const [wanted, setWanted] = useState(false);
  useEffect(() => { if (wanted && geo.pos) { setWanted(false); void fromPos(geo.pos); } }, [wanted, geo.pos]); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = async (p: Prediction) => {
    setOpen(false);
    setText(`${p.main}, ${p.secondary}`);
    const d = await api<{ lat: number; lng: number; address: string }>(`/geo/place/${encodeURIComponent(p.placeId)}`);
    const near = nearestDistrict(d);
    onPick({ lat: d.lat, lng: d.lng, address: d.address, province: near?.province, district: near?.district });
  };

  return (
    <Field label="Địa điểm giao dịch (không bắt buộc)" hint="Giúp người mua gần bạn tìm thấy tin. Chỉ hiển thị khu vực gần đúng.">
      <div className="relative flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Input leading={features.goong ? <Search className="size-4" /> : <MapPin className="size-4" />} value={text} placeholder={features.goong ? 'Gõ tên đường, toà nhà…' : 'Số nhà, tên đường'}
            onChange={(e) => { setText(e.target.value); setOpen(true); }} onBlur={() => setTimeout(() => setOpen(false), 150)} />
          {open && (sugg.data?.length ?? 0) > 0 && (
            <ul className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-md border border-line bg-surface shadow-lg">
              {sugg.data!.map((p) => (
                <li key={p.placeId}><button type="button" className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-subtle" onMouseDown={(e) => e.preventDefault()} onClick={() => void choose(p)}>
                  <MapPin className="mt-0.5 size-4 shrink-0 text-fg-3" /><span><span className="block text-body-s font-medium">{p.main}</span><span className="block text-caption text-fg-3">{p.secondary}</span></span>
                </button></li>
              ))}
            </ul>
          )}
        </div>
        <Button type="button" variant="outline" icon={<LocateFixed className="size-4" />} loading={busy || geo.status === 'loading'}
          onClick={() => (geo.pos ? void fromPos(geo.pos) : (setWanted(true), geo.request()))}>Vị trí hiện tại</Button>
      </div>
      {geo.status === 'denied' && <p className="mt-1 text-caption text-danger-fg">Trình duyệt chưa cho phép truy cập vị trí.</p>}
    </Field>
  );
}
