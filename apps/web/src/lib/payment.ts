import type { AppFeatures, Order } from '@sangtay/shared';

/** Đơn trả trước đi qua cổng thử nghiệm khi máy chủ chưa nối cổng thật cho phương thức đó */
export const usesTestGateway = (o: Pick<Order, 'paymentMethod'>, f: AppFeatures) =>
  f.demoPayments && (o.paymentMethod === 'vnpay' ? !f.vnpay : o.paymentMethod === 'bank' && !f.vietqr);
export const gatewayPath = (id: string) => `/cong-thanh-toan/${id}`;
