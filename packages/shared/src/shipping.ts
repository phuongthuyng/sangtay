import { categoryBySlug } from './categories';

type Region = 'bac' | 'trung' | 'nam';
const REGION: Record<Region, string[]> = {
  bac: ['Hà Nội', 'Hải Phòng', 'Bắc Giang', 'Bắc Kạn', 'Bắc Ninh', 'Cao Bằng', 'Điện Biên', 'Hà Giang', 'Hà Nam', 'Hải Dương', 'Hòa Bình', 'Hưng Yên', 'Lai Châu', 'Lạng Sơn', 'Lào Cai', 'Nam Định', 'Ninh Bình', 'Phú Thọ', 'Quảng Ninh', 'Sơn La', 'Thái Bình', 'Thái Nguyên', 'Tuyên Quang', 'Vĩnh Phúc', 'Yên Bái'],
  trung: ['Đà Nẵng', 'Khánh Hòa', 'Bình Định', 'Bình Thuận', 'Đắk Lắk', 'Đắk Nông', 'Gia Lai', 'Hà Tĩnh', 'Kon Tum', 'Lâm Đồng', 'Nghệ An', 'Ninh Thuận', 'Phú Yên', 'Quảng Bình', 'Quảng Nam', 'Quảng Ngãi', 'Quảng Trị', 'Thanh Hóa', 'Thừa Thiên Huế'],
  nam: ['TP.HCM', 'Bình Dương', 'Cần Thơ', 'Đồng Nai', 'An Giang', 'Bà Rịa - Vũng Tàu', 'Bạc Liêu', 'Bến Tre', 'Bình Phước', 'Cà Mau', 'Đồng Tháp', 'Hậu Giang', 'Kiên Giang', 'Long An', 'Sóc Trăng', 'Tây Ninh', 'Tiền Giang', 'Trà Vinh', 'Vĩnh Long'],
};

const MAIN = ['TP.HCM', 'Hà Nội', 'Đà Nẵng', 'Cần Thơ', 'Hải Phòng'];
/** Nơi nhận hàng: năm thành phố lớn đứng đầu, còn lại theo bảng chữ cái */
export const SHIPPING_PROVINCES = [...MAIN, ...Object.values(REGION).flat().filter((p) => !MAIN.includes(p)).sort((a, b) => a.localeCompare(b, 'vi'))];

const regionOf = (province: string) => (Object.keys(REGION) as Region[]).find((r) => REGION[r].includes(province));

/** Hàng không gửi qua đơn vị vận chuyển được, chỉ hẹn gặp */
const MEETUP_ONLY = ['xe-may', 'o-to', 'bat-dong-san', 'thu-cung'];
const BULKY = ['noi-that', 'dien-lanh', 'the-thao'];

export const canShip = (category: string) => Boolean(categoryBySlug(category)) && !MEETUP_ONLY.includes(category);

export const SHIPPING_SERVICES = [
  { value: 'standard', label: 'Giao tiết kiệm' },
  { value: 'express', label: 'Giao nhanh' },
] as const;
export type ShippingService = (typeof SHIPPING_SERVICES)[number]['value'];

export type ShippingZone = 'same_province' | 'same_region' | 'cross_region';
export const ZONE_LABEL: Record<ShippingZone, string> = { same_province: 'Nội tỉnh', same_region: 'Nội miền', cross_region: 'Liên miền' };

const RATES: Record<ShippingZone, Record<ShippingService, { fee: number; days: [number, number] }>> = {
  same_province: { standard: { fee: 22_000, days: [1, 2] }, express: { fee: 35_000, days: [1, 1] } },
  same_region: { standard: { fee: 30_000, days: [2, 3] }, express: { fee: 45_000, days: [1, 2] } },
  cross_region: { standard: { fee: 38_000, days: [3, 5] }, express: { fee: 58_000, days: [2, 3] } },
};
const BULKY_SURCHARGE: Record<ShippingZone, number> = { same_province: 100_000, same_region: 180_000, cross_region: 320_000 };

export const shippingZone = (from: string, to: string): ShippingZone =>
  from === to ? 'same_province' : regionOf(from) && regionOf(from) === regionOf(to) ? 'same_region' : 'cross_region';

export interface ShippingQuote { service: ShippingService; label: string; zone: ShippingZone; bulky: boolean; fee: number; days: [number, number] }

/** Giá cước theo vùng và loại hàng. Danh sách rỗng nghĩa là hàng chỉ giao tận tay */
export function shippingQuotes(p: { category: string; from: string; to: string }): ShippingQuote[] {
  if (!canShip(p.category)) return [];
  const zone = shippingZone(p.from, p.to);
  const bulky = BULKY.includes(p.category);
  return SHIPPING_SERVICES.map((s) => {
    const r = RATES[zone][s.value];
    return { service: s.value, label: s.label, zone, bulky, fee: r.fee + (bulky ? BULKY_SURCHARGE[zone] : 0), days: r.days };
  });
}

/** Tách tỉnh ở cuối địa chỉ đã lưu: "12 Lê Lợi, Quận 1, TP.HCM" */
export function splitAddress(address: string): { detail: string; province: string | null } {
  const at = address.lastIndexOf(',');
  const last = address.slice(at + 1).trim();
  return at > 0 && SHIPPING_PROVINCES.includes(last) ? { detail: address.slice(0, at).trim(), province: last } : { detail: address, province: null };
}

export const PLATFORM_CARRIER = 'Sang Tay Express';

export const SHIPMENT_STATUS = {
  created: 'Đã tạo vận đơn, chờ lấy hàng',
  picked_up: 'Đã lấy hàng',
  arrived: 'Đã đến kho',
  in_transit: 'Đang trung chuyển',
  out_for_delivery: 'Đang giao đến người nhận',
  delivered: 'Giao hàng thành công',
  returned: 'Dừng giao, hoàn hàng về người gửi',
} as const;
export type ShipmentStatus = keyof typeof SHIPMENT_STATUS;

/** Mã OTP của cổng thanh toán thử nghiệm */
export const TEST_OTP = '123456';
