import type { PendingReview } from '@sangtay/shared';
import { sql } from 'drizzle-orm';
import { db, schema } from '../db';
import { HttpError } from './http';
import { notify } from './notify';

/** Mỗi bên đánh giá đối phương một lần cho mỗi đơn hàng hoặc mỗi tin bán trực tiếp */
export async function addReview(p: { reviewerId: string; revieweeId: string; orderId?: string; listingId?: string; title: string; rating: number; comment?: string }) {
  const [r] = await db.insert(schema.reviews).values({
    orderId: p.orderId ?? null, listingId: p.listingId ?? null, reviewerId: p.reviewerId, sellerId: p.revieweeId, rating: p.rating,
    comment: p.comment || null, listingTitle: p.title,
  }).onConflictDoNothing().returning({ id: schema.reviews.id });
  if (!r) throw new HttpError(409, 'Bạn đã đánh giá giao dịch này');
  void notify([p.revieweeId], { type: 'review', title: `Bạn nhận được đánh giá ${p.rating} sao`, body: p.comment || `Đánh giá cho "${p.title}"`, link: '/danh-gia' });
}

export async function pendingReviews(userId: string): Promise<PendingReview[]> {
  const result = await db.execute(sql`
    select t.kind, t.id, t.title, t.image, u.id as uid, u.name, u.avatar_url as avatar from (
      select 'order' as kind, o.id, o.listing_title as title, o.listing_image as image, o.updated_at as at,
        case when o.buyer_id = ${userId} then o.seller_id else o.buyer_id end as other
      from orders o where o.status = 'completed' and ${userId} in (o.buyer_id, o.seller_id)
        and not exists (select 1 from reviews r where r.order_id = o.id and r.reviewer_id = ${userId})
      union all
      select 'listing', l.id, l.title, (select url from listing_images li where li.listing_id = l.id order by position limit 1), l.updated_at,
        case when l.sold_to_id = ${userId} then l.seller_id else l.sold_to_id end
      from listings l where l.status = 'sold' and l.sold_to_id is not null and ${userId} in (l.sold_to_id, l.seller_id)
        and not exists (select 1 from reviews r where r.listing_id = l.id and r.reviewer_id = ${userId})
    ) t join users u on u.id = t.other order by t.at desc limit 20`);
  const { rows } = result as { rows: { kind: PendingReview['kind']; id: string; title: string; image: string | null; uid: string; name: string; avatar: string | null }[] };
  return rows.map((r) => ({ kind: r.kind, id: r.id, title: r.title, image: r.image, person: { id: r.uid, name: r.name, avatarUrl: r.avatar } }));
}
