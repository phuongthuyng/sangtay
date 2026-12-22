import { distanceKm, formatDistance, type LatLng } from '@sangtay/shared';
import { MapPin, Navigation } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { usePosition } from '@/lib/geo';
import { GOONG_MAPTILES_KEY } from '@/lib/meta';

/** Bản đồ Goong (MapLibre GL) — chỉ tải thư viện khi có key; không có key thì dùng OpenStreetMap nhúng */
function GoongMap({ at }: { at: LatLng }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let map: { remove(): void } | undefined;
    let cancelled = false;
    void Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl.css')]).then(([maplibregl]) => {
      if (cancelled || !el.current) return;
      const m = new maplibregl.Map({
        container: el.current,
        style: `https://tiles.goong.io/assets/goong_map_web.json?api_key=${GOONG_MAPTILES_KEY}`,
        center: [at.lng, at.lat], zoom: 14, attributionControl: { compact: true },
      });
      m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
      m.on('load', () => {
        // Vùng tròn ~300m thay vì ghim chính xác để bảo vệ địa chỉ người bán
        m.addSource('area', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [at.lng, at.lat] } } });
        m.addLayer({ id: 'area', type: 'circle', source: 'area', paint: { 'circle-radius': 48, 'circle-color': '#ff5a1f', 'circle-opacity': 0.18, 'circle-stroke-color': '#ff5a1f', 'circle-stroke-width': 2 } });
      });
      map = m;
    });
    return () => { cancelled = true; map?.remove(); };
  }, [at.lat, at.lng]);
  return <div ref={el} className="size-full" />;
}

function OsmEmbed({ at }: { at: LatLng }) {
  const d = 0.008;
  const bbox = [at.lng - d, at.lat - d / 1.6, at.lng + d, at.lat + d / 1.6].join(',');
  return <iframe title="Bản đồ khu vực" className="size-full border-0" loading="lazy" src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${at.lat},${at.lng}`} />;
}

export function ListingMap({ at, place }: { at: LatLng; place: string }) {
  const geo = usePosition();
  const km = geo.pos ? distanceKm(geo.pos, at) : null;
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-h3">Khu vực</h2>
        <span className="flex items-center gap-1.5 text-body-s text-fg-2"><MapPin className="size-4" />{place}{km != null && <b className="text-fg"> · cách bạn {formatDistance(km)}</b>}</span>
      </div>
      <div className="aspect-[16/9] overflow-hidden rounded-md border border-line bg-subtle sm:aspect-[21/9]">
        {GOONG_MAPTILES_KEY ? <GoongMap at={at} /> : <OsmEmbed at={at} />}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-caption text-fg-3">
        <span>Vị trí gần đúng — người bán sẽ hẹn địa điểm cụ thể khi giao dịch.</span>
        <a className="flex items-center gap-1 text-link" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${at.lat},${at.lng}`}><Navigation className="size-3.5" />Chỉ đường</a>
      </div>
    </div>
  );
}
