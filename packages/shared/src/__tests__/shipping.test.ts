import { describe, expect, it } from 'vitest';
import { shippingQuotes, splitAddress } from '../shipping';

const fee = (category: string, from: string, to: string) => shippingQuotes({ category, from, to })[0]?.fee;

describe('shippingQuotes', () => {
  it('càng xa và càng cồng kềnh thì phí càng cao', () => {
    expect(fee('dien-thoai', 'TP.HCM', 'TP.HCM')).toBe(22_000);
    expect(fee('dien-thoai', 'TP.HCM', 'Cần Thơ')).toBe(30_000);
    expect(fee('dien-thoai', 'TP.HCM', 'Hà Nội')).toBe(38_000);
    expect(fee('dien-lanh', 'TP.HCM', 'Hà Nội')).toBe(358_000);
  });
  it('xe, nhà và thú cưng chỉ hẹn gặp', () => {
    expect(shippingQuotes({ category: 'xe-may', from: 'TP.HCM', to: 'TP.HCM' })).toEqual([]);
  });
});

it('splitAddress tách tỉnh ở cuối và giữ nguyên địa chỉ không rõ tỉnh', () => {
  expect(splitAddress('12 Lê Lợi, Quận 1, TP.HCM')).toEqual({ detail: '12 Lê Lợi, Quận 1', province: 'TP.HCM' });
  expect(splitAddress('12 Lê Lợi, Quận 1')).toEqual({ detail: '12 Lê Lợi, Quận 1', province: null });
});
