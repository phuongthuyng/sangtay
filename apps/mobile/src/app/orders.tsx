import { Package } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { AuthGate } from '@/components/AuthGate';
import { OrderCard } from '@/components/OrderCard';
import { Empty, Loading, T } from '@/components/ui';
import { useOrders } from '@/lib/queries';
import { radius, spacing, useColors } from '@/lib/theme';


export default function OrdersScreen() {
  return <AuthGate><Orders /></AuthGate>;
}

function Orders() {
  const c = useColors();
  const [role, setRole] = useState<'buyer' | 'seller'>('buyer');
  const orders = useOrders(role);
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', margin: spacing.lg, marginBottom: 0, backgroundColor: c.bgSubtle, borderRadius: radius.md, padding: 4 }}>
        {(['buyer', 'seller'] as const).map((r) => (
          <Pressable key={r} onPress={() => setRole(r)} style={{ flex: 1, height: 36, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: role === r ? c.bgSurface : 'transparent' }}>
            <T v="smallM" tone={role === r ? 'primary' : 'secondary'}>{r === 'buyer' ? 'Đơn mua' : 'Đơn bán'}</T>
          </Pressable>
        ))}
      </View>
      {orders.isLoading ? <Loading /> : (
        <FlatList
          data={orders.data ?? []}
          keyExtractor={(o) => o.id}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
          renderItem={({ item }) => <OrderCard o={item} />}
          ListEmptyComponent={<Empty icon={<Package size={28} color={c.textBrand} />} title="Chưa có đơn hàng" text={role === 'buyer' ? 'Chọn “Mua ngay” ở các tin có giao hàng toàn quốc.' : 'Khi có người mua qua Sang Tay, đơn sẽ hiện ở đây.'} />}
        />
      )}
    </View>
  );
}

