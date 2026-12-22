import { formatPrice, formatPhone } from '@sangtay/shared';
import { router } from 'expo-router';
import { BadgeCheck, ChevronRight, CircleHelp, Heart, LogOut, Package, ShieldCheck, Store, Wallet } from 'lucide-react-native';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthGate } from '@/components/AuthGate';
import { Logo } from '@/components/Logo';
import { Avatar, Row, T } from '@/components/ui';
import { API_URL } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useMyStats } from '@/lib/queries';
import { radius, spacing, useColors } from '@/lib/theme';

export default function AccountScreen() {
  const c = useColors();
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bgPage }}>
      <AuthGate title="Đăng nhập Sang Tay" text="Theo dõi tin đăng, đơn hàng và ví của bạn. Tài khoản demo: 0909000001 / sangtay123">
        <Account />
      </AuthGate>
    </SafeAreaView>
  );
}

function Item({ icon: Icon, label, sub, onPress, danger }: { icon: typeof Heart; label: string; sub?: string; onPress: () => void; danger?: boolean }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: spacing.lg, paddingVertical: 14, backgroundColor: pressed ? c.bgSubtle : c.bgSurface })}>
      <Icon size={20} color={danger ? c.danger : c.textSecondary} />
      <View style={{ flex: 1 }}>
        <T v="bodyM" tone={danger ? 'danger' : 'primary'}>{label}</T>
        {sub ? <T v="caption" tone="tertiary">{sub}</T> : null}
      </View>
      {!danger ? <ChevronRight size={18} color={c.textTertiary} /> : null}
    </Pressable>
  );
}

function Account() {
  const c = useColors();
  const { user, logout } = useAuth();
  const stats = useMyStats();
  if (!user) return null;
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={{ backgroundColor: c.bgSurface, padding: spacing.lg, gap: spacing.lg }}>
        <Row gap={14}>
          <Avatar name={user.name} url={user.avatarUrl} size={64} />
          <View style={{ flex: 1 }}>
            <Row gap={4}><T v="h2">{user.name}</T>{user.verified ? <BadgeCheck size={18} color={c.info} /> : null}</Row>
            <T v="small" tone="secondary">{user.phone ? formatPhone(user.phone) : (user.email ?? 'Chưa cập nhật số điện thoại')}</T>
            <Pressable onPress={() => router.push({ pathname: '/search', params: { sellerId: user.id } })}><T v="smallM" tone="link">Xem trang cá nhân</T></Pressable>
          </View>
        </Row>
        <View style={{ borderRadius: radius.lg, backgroundColor: c.bgInverse, padding: spacing.lg, gap: 4 }}>
          <Row gap={6}><Wallet size={16} color={c.textTertiary} /><T v="small" tone="tertiary">Số dư Ví Sang Tay</T></Row>
          <T v="priceL" style={{ color: c.textInverse }}>{formatPrice(user.walletBalance)}</T>
          <T v="caption" tone="tertiary">Tiền được giữ an toàn đến khi người mua xác nhận nhận hàng</T>
        </View>
        <Row style={{ justifyContent: 'space-around' }}>
          {[['Đang bán', stats.data?.active ?? 0], ['Đã bán', stats.data?.sold ?? 0], ['Lượt xem', stats.data?.totalViews ?? 0]].map(([k, v]) => (
            <View key={k} style={{ alignItems: 'center' }}>
              <T v="h2">{Number(v).toLocaleString('vi-VN')}</T>
              <T v="caption" tone="tertiary">{k}</T>
            </View>
          ))}
        </Row>
      </View>

      <View style={{ marginTop: spacing.md }}>
        <Item icon={Package} label="Đơn mua & đơn bán" sub="Theo dõi trạng thái giao hàng" onPress={() => router.push('/orders')} />
        <Item icon={Heart} label="Tin đã lưu" onPress={() => router.push('/saved')} />
        <Item icon={Store} label="Quản lý tin đăng" onPress={() => router.push('/manage')} />
      </View>
      <View style={{ marginTop: spacing.md }}>
        <Item icon={ShieldCheck} label="Mẹo mua bán an toàn" onPress={() => Alert.alert('Mua bán an toàn', '• Không chuyển cọc trước khi xem hàng\n• Dùng “Mua ngay” để tiền được giữ đến khi nhận hàng\n• Gặp mặt nơi công cộng, kiểm tra kỹ sản phẩm')} />
        <Item icon={CircleHelp} label="Trợ giúp" sub={`Máy chủ: ${API_URL}`} onPress={() => Alert.alert('Trợ giúp', 'Liên hệ hotro@sangtay.vn')} />
      </View>
      <View style={{ marginTop: spacing.md }}>
        <Item icon={LogOut} label="Đăng xuất" danger onPress={() => void logout()} />
      </View>
      <View style={{ alignItems: 'center', marginTop: spacing['2xl'], gap: 4, opacity: 0.7 }}>
        <Logo size={22} />
        <T v="caption" tone="tertiary">Phiên bản 1.0.0 · Dự án demo</T>
      </View>
    </ScrollView>
  );
}
