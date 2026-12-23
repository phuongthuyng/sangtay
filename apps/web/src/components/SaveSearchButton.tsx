import { savedSearchQuery } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BellPlus, BellRing } from 'lucide-react';
import { useNavigate } from 'react-router';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useSavedSearches } from '@/lib/queries';
import { toast, toastError } from './Toaster';
import { Button } from './ui';

const keyOf = (q: Record<string, string>) => JSON.stringify(savedSearchQuery(q));

export function SaveSearchButton({ name, params }: { name: string; params: Record<string, string> }) {
  const { user } = useAuth();
  const nav = useNavigate();
  const qc = useQueryClient();
  const query = savedSearchQuery(params);
  const saved = useSavedSearches().data?.find((s) => keyOf(s.query) === keyOf(query));
  const toggle = useMutation({
    mutationFn: () => (saved ? api(`/me/saved-searches/${saved.id}`, { method: 'DELETE' }) : api('/me/saved-searches', { body: { name, query } })),
    onSuccess: () => { toast(saved ? 'Đã bỏ lưu tìm kiếm' : 'Đã lưu. Bạn sẽ nhận thông báo khi có tin mới khớp'); void qc.invalidateQueries({ queryKey: ['saved-searches'] }); },
    onError: toastError,
  });
  if (!Object.keys(query).length) return null;
  return (
    <Button variant={saved ? 'secondary' : 'outline'} size="sm" loading={toggle.isPending} icon={saved ? <BellRing className="size-4" /> : <BellPlus className="size-4" />}
      onClick={() => (user ? toggle.mutate() : nav('/dang-nhap', { state: { from: location.pathname + location.search } }))}>
      {saved ? 'Đang báo tin mới' : 'Báo khi có tin mới'}
    </Button>
  );
}
