import { CloudOff, SearchX } from 'lucide-react';
import { useNavigate } from 'react-router';
import { ApiError } from '@/lib/api';
import { Button, EmptyState } from './ui';

/** Hiện khi trang không tải được dữ liệu: nội dung không còn, hoặc máy chủ đang lỗi và thử lại được */
export function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const nav = useNavigate();
  const status = error instanceof ApiError ? error.status : 0;
  if (status >= 400 && status < 500) {
    return <EmptyState icon={<SearchX className="size-7" />} title="Không tìm thấy nội dung này" desc={(error as Error).message} action={<Button variant="outline" onClick={() => nav('/')}>Về trang chủ</Button>} />;
  }
  return <EmptyState icon={<CloudOff className="size-7" />} title="Chưa tải được dữ liệu" desc="Máy chủ đang bận hoặc mạng chập chờn. Hãy thử lại sau giây lát." action={<Button onClick={onRetry}>Thử lại</Button>} />;
}
