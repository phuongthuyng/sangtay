import type { AppFeatures } from '@sangtay/shared';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';

const NONE: AppFeatures = { vnpay: false, vietqr: false, google: false, email: false, goong: false, demoPayments: true };

/** Các tích hợp đang bật trên server (VNPay, VietQR, Google…) để ẩn/hiện tuỳ chọn tương ứng */
export function useFeatures(): AppFeatures {
  const q = useQuery({ queryKey: ['meta'], queryFn: () => api<{ features: AppFeatures }>('/meta'), staleTime: 10 * 60_000 });
  return q.data?.features ?? NONE;
}

export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '';
export const GOONG_MAPTILES_KEY = import.meta.env.VITE_GOONG_MAPTILES_KEY ?? '';
