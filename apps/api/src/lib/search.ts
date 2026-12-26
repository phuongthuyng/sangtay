import { BRAND_FIELDS, CATEGORIES, listingQuerySchema, removeDiacritics, slugify, WARRANTY_FIELD, type ListingQuery } from '@sangtay/shared';
import { and, eq, gte, ilike, inArray, lte, ne, sql, type SQL } from 'drizzle-orm';
import { db, schema } from '../db';
import { notify } from './notify';
import { activeOnly } from './queries';

const { listings: L, savedSearches: S, users: U } = schema;

export const brandSql = sql`coalesce(${sql.join(BRAND_FIELDS.map((f) => sql`${L.attributes}->>${sql.raw(`'${f}'`)}`), sql`, `)})`;
const warrantySql = sql`${L.attributes}->>${sql.raw(`'${WARRANTY_FIELD}'`)}`;

const wordsOf = (q: string) => removeDiacritics(q).toLowerCase().split(/\s+/).map((w) => w.replace(/[%_\\]/g, '')).filter(Boolean);
const textMatch = (q: string) => wordsOf(q).map((w) => ilike(L.searchText, `%${w}%`));

/** Đúng cụm từ trong tiêu đề, rồi trong danh mục hoặc mô tả, rồi số từ có trong tiêu đề */
export function relevanceSql(q: string) {
  const words = wordsOf(q).slice(0, 8);
  const phrase = words.join(' ');
  const categories = CATEGORIES.filter((c) => removeDiacritics(c.name).toLowerCase().includes(phrase)).map((c) => c.slug);
  const title = sql`('-' || ${L.slug} || '-')`;
  const points = (cond: SQL, n: number) => sql`(case when ${cond} then ${sql.raw(String(n))} else 0 end)`;
  return sql.join([
    points(sql`${title} like ${`%-${slugify(phrase)}-%`}`, 40),
    points(categories.length ? inArray(L.category, categories) : sql`false`, 20),
    points(sql`(' ' || ${L.searchText}) like ${`% ${phrase}%`}`, 10),
    ...words.map((w) => points(sql`${title} like ${`%-${slugify(w)}%`}`, 1)),
  ], sql` + `);
}

/** Điều kiện lọc dùng chung cho kết quả tìm kiếm và số đếm trên bộ lọc; bỏ qua nhóm lọc nằm trong `skip` */
export function filterConds(q: ListingQuery, skip: (keyof ListingQuery)[] = []) {
  const has = <K extends keyof ListingQuery>(k: K) => q[k] != null && q[k] !== '' && q[k] !== false && !skip.includes(k);
  const conds: (SQL | undefined)[] = [activeOnly()];
  if (has('q')) conds.push(...textMatch(q.q!));
  if (has('ids')) {
    const ids = q.ids!.split(',').filter((id) => /^[0-9a-f-]{36}$/i.test(id)).slice(0, 60);
    conds.push(ids.length ? inArray(L.id, ids) : sql`false`);
  }
  if (has('category')) conds.push(eq(L.category, q.category!));
  if (has('province')) conds.push(eq(L.province, q.province!));
  if (has('district')) conds.push(eq(L.district, q.district!));
  if (has('minPrice')) conds.push(gte(L.price, q.minPrice!));
  if (has('maxPrice')) conds.push(lte(L.price, q.maxPrice!));
  if (has('condition')) conds.push(inArray(L.condition, q.condition!.split(',')));
  if (has('brand')) conds.push(inArray(brandSql, q.brand!.split(',')));
  if (has('warranty')) conds.push(sql`${warrantySql} <> '' and ${warrantySql} not ilike 'hết%' and ${warrantySql} not ilike 'không%'`);
  if (has('verified')) conds.push(eq(U.verified, true));
  if (has('sellerType')) conds.push(eq(U.isShop, q.sellerType === 'shop'));
  if (has('shipping')) conds.push(eq(L.allowShipping, true));
  if (has('discount')) conds.push(sql`${L.oldPrice} > ${L.price}`);
  if (has('sellerId')) conds.push(eq(L.sellerId, q.sellerId!));
  return conds;
}

/** Báo cho người có tìm kiếm đã lưu khớp với tin vừa đăng, mỗi người một thông báo dù khớp nhiều bộ lọc */
export async function notifySavedSearches(listingId: string) {
  const [l] = await db.select({ title: L.title, slug: L.slug, category: L.category, province: L.province, sellerId: L.sellerId }).from(L).where(eq(L.id, listingId));
  if (!l) return;
  const candidates = await db.select().from(S).where(and(
    ne(S.userId, l.sellerId),
    sql`coalesce(${S.query}->>'category', ${l.category}) = ${l.category}`,
    sql`coalesce(${S.query}->>'province', ${l.province}) = ${l.province}`,
  ));
  const matched = new Map<string, string>();
  for (const s of candidates) {
    if (matched.has(s.userId)) continue;
    const query = listingQuerySchema.safeParse(s.query);
    if (!query.success) continue;
    const [hit] = await db.select({ id: L.id }).from(L).innerJoin(U, eq(U.id, L.sellerId)).where(and(eq(L.id, listingId), ...filterConds(query.data)));
    if (hit) matched.set(s.userId, s.name);
  }
  for (const [userId, name] of matched) {
    await notify([userId], { type: 'saved_search', title: `Có tin mới cho “${name}”`, body: l.title, link: `/tin/${l.slug}-${listingId}` });
  }
}
