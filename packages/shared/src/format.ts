/** 18500000 → "18.500.000 đ" */
export function formatPrice(vnd: number | null | undefined): string {
  if (vnd == null) return 'Thỏa thuận';
  if (vnd === 0) return 'Cho tặng';
  return new Intl.NumberFormat('vi-VN').format(vnd).replace(/,/g, '.') + ' đ';
}

/** Số dư, phí: 0 vẫn là "0 đ", không phải "Cho tặng" */
export const formatMoney = (vnd: number) => `${new Intl.NumberFormat('vi-VN').format(vnd).replace(/,/g, '.')} đ`;

/** 18500000 → "18,5 triệu"; 2500000000 → "2,5 tỷ" */
export function formatPriceShort(vnd: number): string {
  const fmt = (n: number) => (Math.round(n * 10) / 10).toString().replace('.', ',');
  if (vnd >= 1e9) return `${fmt(vnd / 1e9)} tỷ`;
  if (vnd >= 1e6) return `${fmt(vnd / 1e6)} triệu`;
  if (vnd >= 1e3) return `${fmt(vnd / 1e3)}k`;
  return `${vnd} đ`;
}

/** Thời gian tương đối kiểu Việt: "Vừa xong", "15 phút trước", "Hôm qua", "12/12/2026" */
export function timeAgo(input: string | Date, now: Date = new Date()): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  const s = Math.floor((now.getTime() - d.getTime()) / 1000);
  if (s < 60) return 'Vừa xong';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} phút trước`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} giờ trước`;
  const days = Math.floor(h / 24);
  if (days === 1) return 'Hôm qua';
  if (days < 7) return `${days} ngày trước`;
  return formatDate(d);
}

export function formatDate(d: string | Date): string {
  const x = typeof d === 'string' ? new Date(d) : d;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(x.getDate())}/${p(x.getMonth() + 1)}/${x.getFullYear()}`;
}

export function formatTime(d: string | Date): string {
  const x = typeof d === 'string' ? new Date(d) : d;
  return `${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`;
}

/** "15:00 Thứ Năm, 25/12" theo giờ Việt Nam, giống nhau dù chạy ở server hay trình duyệt */
export function formatDateTime(d: string | Date): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh', weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(d)).map((x) => [x.type, x.value]));
  return `${p.hour}:${p.minute} ${p.weekday}, ${p.day}/${p.month}`;
}

/** "0909123456" → "0909 •••• 56" (ẩn số khi chưa bấm "Hiện số") */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 6) return phone;
  return `${digits.slice(0, 4)} •••• ${digits.slice(-2)}`;
}

export function formatPhone(phone: string): string {
  const d = phone.replace(/\D/g, '');
  return d.length === 10 ? `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}` : phone;
}

/** Bỏ dấu tiếng Việt để tạo slug / tìm kiếm không dấu */
export function removeDiacritics(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
}

export function slugify(s: string): string {
  return removeDiacritics(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
}

export const location = (district?: string | null, province?: string | null) =>
  [district, province].filter(Boolean).join(', ');

/** Ảnh lưu dạng đường dẫn tương đối ("/uploads/..."); client ghép với địa chỉ API */
export function resolveImageUrl(apiBase: string, url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^(https?:|data:|file:)/.test(url)) return url;
  return apiBase.replace(/\/$/, '') + url;
}
