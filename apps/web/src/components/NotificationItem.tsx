import { timeAgo, type AppNotification } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BellRing, CalendarClock, HandCoins, MessageCircleQuestion, Package, PackageSearch, ShieldCheck, Star, Tag, TrendingDown, UserPlus, Wallet } from 'lucide-react';
import { useNavigate } from 'react-router';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';

const ICON = { order: Package, offer: HandCoins, review: Star, follow: UserPlus, price_drop: TrendingDown, new_listing: Tag, wallet: Wallet, listing: Tag, account: ShieldCheck, saved_search: BellRing, question: MessageCircleQuestion, wanted: PackageSearch, meetup: CalendarClock };

export function useMarkAllRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api('/notifications/read', { method: 'POST' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
}

export function NotificationItem({ n }: { n: AppNotification }) {
  const nav = useNavigate();
  const qc = useQueryClient();
  const read = useMutation({
    mutationFn: () => api(`/notifications/${n.id}/read`, { method: 'POST' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
  const Icon = ICON[n.type];
  return (
    <button
      type="button"
      onClick={() => { if (!n.readAt) read.mutate(); if (n.link) nav(n.link); }}
      className={cn('flex w-full gap-3 px-4 py-3 text-left hover:bg-subtle', !n.readAt && 'bg-brand-subtle/50')}
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-subtle text-fg-brand"><Icon className="size-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-label-m">{n.title}</span>
        <span className="line-clamp-2 text-body-s text-fg-2">{n.body}</span>
        <span className="text-caption text-fg-3">{timeAgo(n.createdAt)}</span>
      </span>
      {!n.readAt && <span className="mt-2 size-2 shrink-0 rounded-full bg-brand" />}
    </button>
  );
}
