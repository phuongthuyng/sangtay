import type { ListingInput } from '@sangtay/shared';

export type ListingForm = Omit<ListingInput, 'price'> & { price: string };
export type Draft = { form: ListingForm; savedAt: string };

/** Mỗi tài khoản một tin nháp, lưu trên trình duyệt */
const key = (userId: string) => `sangtay.draft.${userId}`;

export function readDraft(userId: string): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(key(userId)) ?? 'null') as Draft | null;
    return d?.form && Array.isArray(d.form.images) ? d : null;
  } catch { return null; }
}

export function saveDraft(userId: string, form: ListingForm): string {
  const savedAt = new Date().toISOString();
  localStorage.setItem(key(userId), JSON.stringify({ form, savedAt }));
  return savedAt;
}

export const clearDraft = (userId: string) => localStorage.removeItem(key(userId));
