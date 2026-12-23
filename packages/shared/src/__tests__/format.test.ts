import { describe, expect, it } from 'vitest';
import { formatDateTime, formatPrice, formatPriceShort, maskPhone, slugify, timeAgo } from '../format';
import { listingInputSchema } from '../schemas';

describe('format', () => {
  it('định dạng giá kiểu Việt Nam', () => {
    expect(formatPrice(18_500_000)).toBe('18.500.000 đ');
    expect(formatPrice(0)).toBe('Cho tặng');
    expect(formatPriceShort(18_500_000)).toBe('18,5 triệu');
    expect(formatPriceShort(2_500_000_000)).toBe('2,5 tỷ');
  });
  it('thời gian tương đối', () => {
    const now = new Date('2026-12-10T10:00:00Z');
    expect(timeAgo(new Date('2026-12-10T09:59:30Z'), now)).toBe('Vừa xong');
    expect(timeAgo(new Date('2026-12-10T09:45:00Z'), now)).toBe('15 phút trước');
    expect(timeAgo(new Date('2026-12-09T08:00:00Z'), now)).toBe('Hôm qua');
  });
  it('ngày giờ hẹn theo giờ Việt Nam', () => {
    expect(formatDateTime('2026-12-24T08:05:00Z')).toBe('15:05 Thứ Năm, 24/12');
  });
  it('che số điện thoại và tạo slug không dấu', () => {
    expect(maskPhone('0909123456')).toBe('0909 •••• 56');
    expect(slugify('Honda Vision 2022 – Đỏ đậm')).toBe('honda-vision-2022-do-dam');
  });
  it('validate tin đăng', () => {
    const r = listingInputSchema.safeParse({ title: 'ngắn', description: 'x', price: -1 });
    expect(r.success).toBe(false);
  });
});
