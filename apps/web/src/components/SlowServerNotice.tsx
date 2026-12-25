import { useIsFetching } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';

const DELAY = 6000;

/** Máy chủ tạm ngủ khi lâu không có khách, lần gọi đầu tiên có thể mất khoảng một phút */
export function SlowServerNotice() {
  const waiting = useIsFetching({ predicate: (q) => q.state.status === 'pending' }) > 0;
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!waiting) return setSlow(false);
    const t = setTimeout(() => setSlow(true), DELAY);
    return () => clearTimeout(t);
  }, [waiting]);
  if (!slow) return null;
  return (
    <p role="status" className="fixed inset-x-4 bottom-24 z-50 mx-auto flex w-fit items-center gap-2.5 rounded-md bg-[#141925] px-4 py-3 text-body-s text-white shadow-lg md:bottom-8">
      <Loader2 className="size-5 shrink-0 animate-spin text-brand" />Máy chủ đang khởi động, lần đầu có thể mất khoảng một phút.
    </p>
  );
}
