import { REPORT_REASONS, USER_REPORT_REASONS } from '@sangtay/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { toast, toastError } from './Toaster';
import { Button, Modal, Radio, Textarea } from './ui';

export function ReportDialog({ id, kind = 'listing', onClose }: { id: string; kind?: 'listing' | 'user'; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const [detail, setDetail] = useState('');
  const send = useMutation({
    mutationFn: () => api(`/${kind}s/${id}/report`, { body: { reason, detail: detail || undefined } }),
    onSuccess: () => { toast('Đã gửi báo cáo. Cảm ơn bạn!'); onClose(); },
    onError: toastError,
  });
  return (
    <Modal title={kind === 'user' ? 'Báo cáo người dùng' : 'Báo cáo tin đăng'} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); send.mutate(); }}>
        <div role="radiogroup" aria-label="Lý do" className="space-y-1">
          {(kind === 'user' ? USER_REPORT_REASONS : REPORT_REASONS).map((r) => (
            <button key={r.value} type="button" role="radio" aria-checked={reason === r.value} onClick={() => setReason(r.value)} className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-subtle"><Radio checked={reason === r.value} />{r.label}</button>
          ))}
        </div>
        <Textarea rows={3} maxLength={500} className="min-h-0" placeholder="Mô tả thêm (không bắt buộc)" value={detail} onChange={(e) => setDetail(e.target.value)} />
        <Button block size="lg" type="submit" disabled={!reason} loading={send.isPending}>Gửi báo cáo</Button>
      </form>
    </Modal>
  );
}
