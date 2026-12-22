import { categoryBySlug } from '@sangtay/shared';
import { Image } from 'expo-image';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { img } from '@/lib/api';
import { CategoryIcon } from './CategoryIcon';

/** Ảnh tin đăng; nếu không có ảnh thì hiện nền màu danh mục + icon */
export function Media({ url, category, style, iconSize = 36 }: { url: string | null | undefined; category?: string; style?: StyleProp<ViewStyle>; iconSize?: number }) {
  const cat = category ? categoryBySlug(category) : undefined;
  const src = img(url);
  return (
    <View style={[{ backgroundColor: cat?.tint[0] ?? '#eef0f4', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }, style]}>
      {src ? (
        <Image source={src} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} contentFit="cover" transition={150} />
      ) : (
        <CategoryIcon name={cat?.icon ?? ''} size={iconSize} color="#485165" strokeWidth={1.5} />
      )}
    </View>
  );
}
