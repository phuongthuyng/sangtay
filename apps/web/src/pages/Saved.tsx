import { Heart } from 'lucide-react';
import { useNavigate } from 'react-router';
import { PageTitle } from '@/components/nav';
import { ProductGrid, ProductGridSkeleton } from '@/components/ProductCard';
import { Button, Card, EmptyState } from '@/components/ui';
import { useFavorites } from '@/lib/queries';

export default function Saved() {
  const { data, isLoading } = useFavorites();
  const nav = useNavigate();
  return (
    <div className="container-page py-6">
      <PageTitle sub={data ? `${data.length} tin` : undefined}>Tin đã lưu</PageTitle>
      {isLoading ? <ProductGridSkeleton count={5} /> : !data?.length ? (
        <Card><EmptyState icon={<Heart className="size-7" />} title="Chưa lưu tin nào" desc="Bấm ♡ trên tin đăng để lưu lại và xem sau." action={<Button onClick={() => nav('/')}>Khám phá tin đăng</Button>} /></Card>
      ) : <ProductGrid items={data} />}
    </div>
  );
}
