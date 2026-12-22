import { accent } from '@sangtay/shared';
import { Text, View } from 'react-native';
import { fonts, useColors } from '@/lib/theme';

/** Logo Sang Tay: chữ "s" trong ô cam bo góc + chấm vàng như lỗ thẻ giá */
export function LogoMark({ size = 32 }: { size?: number }) {
  const c = useColors();
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: c.bgBrand, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: fonts.extrabold, fontSize: size * 0.62, lineHeight: size * 0.78, color: '#fff', marginTop: -size * 0.06 }}>s</Text>
      <View style={{ position: 'absolute', top: size * 0.16, right: size * 0.16, width: size * 0.18, height: size * 0.18, borderRadius: size, backgroundColor: accent }} />
    </View>
  );
}

export function Logo({ size = 30 }: { size?: number }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <LogoMark size={size} />
      <Text style={{ fontFamily: fonts.extrabold, fontSize: size * 0.68, letterSpacing: -0.5 }}>
        <Text style={{ color: c.bgBrand }}>sang</Text>
        <Text style={{ color: c.textPrimary }}>tay</Text>
      </Text>
    </View>
  );
}
