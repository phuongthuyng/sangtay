import { Router } from 'express';
import { z } from 'zod';
import { autocomplete, placeDetail, reverse } from '../lib/goong';
import { notFound, parse } from '../lib/http';

/** Proxy tới Goong để giữ API key ở server: gợi ý địa chỉ, chi tiết địa điểm, toạ độ → quận/huyện */
export const geoRouter = Router();

const coord = { lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180) };

geoRouter.get('/autocomplete', async (req, res) => {
  const q = parse(z.object({ input: z.string().trim().min(2).max(120), lat: coord.lat.optional(), lng: coord.lng.optional() }), req.query);
  res.json(await autocomplete(q.input, q.lat != null && q.lng != null ? { lat: q.lat, lng: q.lng } : undefined));
});

geoRouter.get('/place/:placeId', async (req, res) => {
  const p = await placeDetail(String(req.params.placeId));
  if (!p) throw notFound('Không tìm thấy địa điểm');
  res.json(p);
});

geoRouter.get('/reverse', async (req, res) => {
  const q = parse(z.object(coord), req.query);
  res.json(await reverse(q));
});
