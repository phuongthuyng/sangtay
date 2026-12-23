import type { PublicUser } from '@sangtay/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { toast, toastError } from './Toaster';
import { Avatar, Button, Modal, Radio, Spinner } from './ui';

/** Hỏi đã bán cho ai để người mua đó được đánh giá, dù hai bên giao dịch trực tiếp */
export function SoldDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [buyerId, setBuyerId] = useState('');
  const buyers = useQuery({ queryKey: ['buyers', id], queryFn: () => api<Pick<PublicUser, 'id' | 'name' | 'avatarUrl'>[]>(`/listings/${id}/buyers`) });
  const save = useMutation({
    mutationFn: () => api(`/listings/${id}/status`, { method: 'PATCH', body: { status: 'sold', buyerId: buyerId || undefined } }),
    onSuccess: () => { toast('Đã chuyển sang mục Đã bán'); void qc.invalidateQueries(); onClose(); },
    onError: toastError,
  });
  const row = 'flex w-full items-center gap-3 rounded-md px-2 py-2.5 text-left hover:bg-subtle';
  return (
    <Modal title="Bạn đã bán cho ai?" onClose={onClose}>
      <p className="mb-3 text-body-s text-fg-2">Người mua bạn chọn sẽ được mời đánh giá. Đánh giá tốt giúp tin sau của bạn dễ bán hơn.</p>
      {buyers.isLoading ? <div className="flex justify-center py-6"><Spinner /></div> : (
        <div role="radiogroup" className="mb-5 max-h-72 overflow-y-auto">
          {buyers.data?.map((b) => <button key={b.id} type="button" role="radio" aria-checked={buyerId === b.id} onClick={() => setBuyerId(b.id)} className={row}><Radio checked={buyerId === b.id} /><Avatar name={b.name} src={b.avatarUrl} size="sm" />{b.name}</button>)}
          <button type="button" role="radio" aria-checked={!buyerId} onClick={() => setBuyerId('')} className={row}><Radio checked={!buyerId} />Người khác, ngoài Sang Tay</button>
        </div>
      )}
      <Button block size="lg" loading={save.isPending} onClick={() => save.mutate()}>Đánh dấu đã bán</Button>
    </Modal>
  );
}
