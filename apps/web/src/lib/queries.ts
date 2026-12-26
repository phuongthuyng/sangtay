import type {
  AppNotification, HomeData, ListingQuestion, PendingReview, SavedSearch, WantedPost, Conversation, ListingCard, ListingDetail, Message, MyListingStats, Order, Paginated, MyReviews, PriceSuggestion, PublicUser, Review, SearchFacets, Voucher, Wallet,
} from '@sangtay/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import { toast, toastError } from '@/components/Toaster';
import { useAuth } from './auth';

export type MyListing = ListingCard & { expiresAt: string; chatCount: number; favoriteCount: number };

export const useHome = (pos?: { lat: number; lng: number } | null) =>
  useQuery({
    queryKey: ['home', pos?.lat, pos?.lng],
    queryFn: () => api<HomeData>('/listings/home', { query: pos ? { lat: String(pos.lat), lng: String(pos.lng) } : {} }),
    placeholderData: (prev) => prev,
  });

export const useSearch = (params: Record<string, string | undefined>, enabled = true) =>
  useQuery({
    queryKey: ['listings', params],
    queryFn: () => api<Paginated<ListingCard>>('/listings', { query: params }),
    enabled,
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

export const useFacets = (params: Record<string, string | undefined>) =>
  useQuery({ queryKey: ['facets', params], queryFn: () => api<SearchFacets>('/listings/facets', { query: params }), placeholderData: (prev) => prev });
export type Suggestion = Pick<ListingCard, 'id' | 'slug' | 'title' | 'category' | 'price'>;
export const useSuggest = (q: string) =>
  useQuery({ queryKey: ['suggest', q], queryFn: () => api<Suggestion[]>('/listings/suggest', { query: { q } }), enabled: q.length >= 2, placeholderData: (prev) => prev });
export const usePriceSuggestion = (category: string, title: string) =>
  useQuery({ queryKey: ['price-suggestion', category, title], queryFn: () => api<PriceSuggestion | null>('/listings/price-suggestion', { query: { category, title } }), enabled: Boolean(category) && title.length >= 5 });
export const useRecentListings = (ids: string[]) =>
  useQuery({
    queryKey: ['listings', 'recent', ids],
    queryFn: async () => {
      const r = await api<Paginated<ListingCard>>('/listings', { query: { ids: ids.join(','), pageSize: ids.length } });
      return r.items.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
    },
    enabled: ids.length > 0,
  });

export function useNotifications() {
  const { token } = useAuth();
  return useQuery({ queryKey: ['notifications'], queryFn: () => api<AppNotification[]>('/notifications'), enabled: Boolean(token) });
}
export function useUnreadNotifications() {
  const { token } = useAuth();
  return useQuery({ queryKey: ['notifications', 'unread'], queryFn: () => api<{ count: number }>('/notifications/unread-count'), enabled: Boolean(token), refetchInterval: 60_000 });
}
export function useVouchers() {
  const { token } = useAuth();
  return useQuery({ queryKey: ['vouchers'], queryFn: () => api<Voucher[]>('/me/vouchers'), enabled: Boolean(token) });
}
export function useMyReviews() {
  const { token } = useAuth();
  return useQuery({ queryKey: ['my-reviews'], queryFn: () => api<MyReviews>('/me/reviews'), enabled: Boolean(token) });
}
export function usePendingReviews() {
  const { token } = useAuth();
  return useQuery({ queryKey: ['pending-reviews'], queryFn: () => api<PendingReview[]>('/me/reviews/pending'), enabled: Boolean(token) });
}
export function useToggleBlock() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) => api(`/users/${id}/block`, { method: on ? 'POST' : 'DELETE' }),
    onSuccess: (_r, { on }) => { toast(on ? 'Đã chặn. Hai bên không nhắn tin hay mua bán với nhau được nữa' : 'Đã bỏ chặn'); void qc.invalidateQueries(); },
    onError: toastError,
  });
}
export function useSavedSearches() {
  const { token } = useAuth();
  return useQuery({ queryKey: ['saved-searches'], queryFn: () => api<SavedSearch[]>('/me/saved-searches'), enabled: Boolean(token) });
}
export const useQuestions = (listingId: string) =>
  useQuery({ queryKey: ['questions', listingId], queryFn: () => api<ListingQuestion[]>(`/listings/${listingId}/questions`) });
export const useWanted = (params: Record<string, string | undefined>) =>
  useQuery({ queryKey: ['wanted', params], queryFn: () => api<Paginated<WantedPost>>('/wanted', { query: params }), placeholderData: (prev) => prev });
export function useWallet() {
  const { token } = useAuth();
  return useQuery({ queryKey: ['wallet'], queryFn: () => api<Wallet>('/wallet'), enabled: Boolean(token) });
}
export function useFollowingListings() {
  const { token } = useAuth();
  return useQuery({ queryKey: ['listings', 'following'], queryFn: () => api<ListingCard[]>('/me/following/listings'), enabled: Boolean(token) });
}
export function useToggleFollow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) => api(`/users/${id}/follow`, { method: on ? 'POST' : 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['user'] });
      void qc.invalidateQueries({ queryKey: ['listing'] });
      void qc.invalidateQueries({ queryKey: ['listings', 'following'] });
    },
  });
}
