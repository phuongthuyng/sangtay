import { lte } from 'drizzle-orm';
import { db, schema } from '../db';

const { listings: L } = schema;

export const expirePromotions = () =>
  db.update(L).set({ isPriority: false, priorityUntil: null }).where(lte(L.priorityUntil, new Date()));
