import type {
  AppFeatures,
  Conversation, ListingCard, ListingDetail, Message, MyListingStats, Order, Paginated, PublicUser, Review, Category,
} from '@sangtay/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import { useAuth } from './auth';

export type HomeData = { priority: ListingCard[]; latest: ListingCard[]; nearby: ListingCard[]; categories: (Category & { count: number })[] };
export type MyListing = ListingCard & { expiresAt: string; chatCount: number; favoriteCount: number };

export const useHome = (pos?: { lat: number; lng: number } | null) =>
  useQuery({
    queryKey: ['home', pos?.lat, pos?.lng],
    queryFn: () => api<HomeData>('/listings/home', { query: pos ? { lat: pos.lat, lng: pos.lng } : {} }),
    placeholderData: (prev) => prev,
  });

export const useSearch = (params: Record<string, string | undefined>) =>
  useQuery({
    queryKey: ['listings', params],
    queryFn: () => api<Paginated<ListingCard>>('/listings', { query: params }),
    placeholderData: (prev) => prev,
  });

export const useListing = (id?: string) =>
  useQuery({ queryKey: ['listing', id], queryFn: () => api<ListingDetail>(`/listings/${id}`), enabled: Boolean(id) });
export const useSimilar = (id?: string) =>
  useQuery({ queryKey: ['similar', id], queryFn: () => api<ListingCard[]>(`/listings/${id}/similar`), enabled: Boolean(id) });

export const useUser = (id?: string) =>
  useQuery({ queryKey: ['user', id], queryFn: () => api<PublicUser>(`/users/${id}`), enabled: Boolean(id) });
export const useReviews = (id?: string) =>
  useQuery({ queryKey: ['reviews', id], queryFn: () => api<Review[]>(`/users/${id}/reviews`), enabled: Boolean(id) });

export function useMyListings(status: string) {
  const { token } = useAuth();
  return useQuery({ queryKey: ['my-listings', status], queryFn: () => api<MyListing[]>('/me/listings', { query: { status } }), enabled: Boolean(token) });
}
export function useMyStats() {
  const { token } = useAuth();
  return useQuery({ queryKey: ['my-listings', 'stats'], queryFn: () => api<MyListingStats>('/me/listings/stats'), enabled: Boolean(token) });
}
export function useFavorites() {
  const { token } = useAuth();
  return useQuery({ queryKey: ['favorites'], queryFn: () => api<ListingCard[]>('/me/favorites'), enabled: Boolean(token) });
}

export function useToggleFavorite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) => api(`/listings/${id}/favorite`, { method: on ? 'POST' : 'DELETE' }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['favorites'] });
      void qc.invalidateQueries({ queryKey: ['listing'] });
      void qc.invalidateQueries({ queryKey: ['listings'] });
      void qc.invalidateQueries({ queryKey: ['home'] });
    },
  });
}

export function useConversations() {
  const { token } = useAuth();
  return useQuery({ queryKey: ['conversations'], queryFn: () => api<Conversation[]>('/conversations'), enabled: Boolean(token) });
}
export function useUnread() {
  const { token } = useAuth();
  return useQuery({ queryKey: ['unread'], queryFn: () => api<{ count: number }>('/conversations/unread-count'), enabled: Boolean(token), refetchInterval: 60_000 });
}
export const useMessages = (id?: string) =>
  useQuery({ queryKey: ['messages', id], queryFn: () => api<Message[]>(`/conversations/${id}/messages`), enabled: Boolean(id) });

export function useOrders(role?: 'buyer' | 'seller') {
  const { token } = useAuth();
  return useQuery({ queryKey: ['orders', role], queryFn: () => api<Order[]>('/orders', { query: { role } }), enabled: Boolean(token) });
}
export const useOrder = (id?: string) =>
  useQuery({ queryKey: ['orders', 'one', id], queryFn: () => api<Order>(`/orders/${id}`), enabled: Boolean(id) });

const NO_FEATURES: AppFeatures = { vnpay: false, vietqr: false, google: false, email: false, goong: false, demoPayments: true };
/** Tích hợp đang bật trên server (VNPay, VietQR, Goong…) */
export function useFeatures(): AppFeatures {
  const q = useQuery({ queryKey: ['meta'], queryFn: () => api<{ features: AppFeatures }>('/meta'), staleTime: 10 * 60_000 });
  return q.data?.features ?? NO_FEATURES;
}
