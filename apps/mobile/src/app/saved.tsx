import { router } from 'expo-router';
import { Heart } from 'lucide-react-native';
import { FlatList } from 'react-native';
import { AuthGate } from '@/components/AuthGate';
import { ProductRow } from '@/components/ProductCard';
import { Button, Empty, Loading } from '@/components/ui';
import { useFavorites } from '@/lib/queries';
import { spacing, useColors } from '@/lib/theme';

export default function SavedScreen() {
  return <AuthGate><Saved /></AuthGate>;
}

function Saved() {
  const c = useColors();
  const favs = useFavorites();
  if (favs.isLoading) return <Loading />;
  return (
    <FlatList
      data={favs.data ?? []}
      keyExtractor={(l) => l.id}
      contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
      renderItem={({ item }) => <ProductRow item={item} />}
      ListEmptyComponent={<Empty icon={<Heart size={28} color={c.textBrand} />} title="Chưa lưu tin nào" text="Nhấn biểu tượng trái tim để lưu tin bạn quan tâm." action={<Button title="Khám phá tin đăng" onPress={() => router.push('/search')} />} />}
    />
  );
}
