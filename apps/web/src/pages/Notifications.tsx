import { Bell } from 'lucide-react';
import { PageTitle } from '@/components/nav';
import { NotificationItem, useMarkAllRead } from '@/components/NotificationItem';
import { Button, Card, EmptyState, Spinner } from '@/components/ui';
import { useNotifications } from '@/lib/queries';

export default function Notifications() {
  const { data, isLoading } = useNotifications();
  const markAll = useMarkAllRead();
  return (
    <>
      <PageTitle action={data?.some((n) => !n.readAt) && <Button variant="outline" loading={markAll.isPending} onClick={() => markAll.mutate()}>Đánh dấu đã đọc tất cả</Button>}>Thông báo</PageTitle>
      <Card className="divide-y divide-line overflow-hidden">
        {isLoading ? <div className="flex justify-center py-12"><Spinner /></div> : !data?.length
          ? <EmptyState icon={<Bell className="size-7" />} title="Chưa có thông báo" desc="Đơn hàng, trả giá, tin đã lưu giảm giá và tin mới từ người bán bạn theo dõi sẽ hiện ở đây." />
          : data.map((n) => <NotificationItem key={n.id} n={n} />)}
      </Card>
    </>
  );
}
