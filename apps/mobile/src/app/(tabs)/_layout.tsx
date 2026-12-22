import { Tabs } from 'expo-router/tabs';
import { House, LayoutList, MessageCircle, Plus, UserRound } from 'lucide-react-native';
import { Platform, View } from 'react-native';
import { useUnread } from '@/lib/queries';
import { fonts, useColors } from '@/lib/theme';

export default function TabsLayout() {
  const c = useColors();
  const unread = useUnread();
  const count = unread.data?.count ?? 0;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.textBrand,
        tabBarInactiveTintColor: c.textTertiary,
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11 },
        tabBarStyle: { backgroundColor: c.bgSurface, borderTopColor: c.borderDefault, ...(Platform.OS === 'web' ? { height: 64, paddingBottom: 8 } : null) },
        sceneStyle: { backgroundColor: c.bgPage },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Trang chủ', tabBarIcon: ({ color }) => <House size={22} color={color} /> }} />
      <Tabs.Screen name="manage" options={{ title: 'Quản lý tin', tabBarIcon: ({ color }) => <LayoutList size={22} color={color} /> }} />
      <Tabs.Screen
        name="post"
        options={{
          title: 'Đăng tin',
          tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 11, color: c.textBrand },
          tabBarIcon: () => (
            <View
              style={{
                width: 48, height: 48, borderRadius: 24, marginTop: -18, backgroundColor: c.bgBrand, alignItems: 'center', justifyContent: 'center',
                borderWidth: 4, borderColor: c.bgSurface, shadowColor: c.bgBrand, shadowOpacity: 0.35, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 6,
              }}
            >
              <Plus size={24} color="#fff" strokeWidth={2.5} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: 'Chat',
          tabBarBadge: count > 0 ? count : undefined,
          tabBarBadgeStyle: { backgroundColor: c.danger, fontFamily: fonts.semibold, fontSize: 10 },
          tabBarIcon: ({ color }) => <MessageCircle size={22} color={color} />,
        }}
      />
      <Tabs.Screen name="account" options={{ title: 'Tài khoản', tabBarIcon: ({ color }) => <UserRound size={22} color={color} /> }} />
    </Tabs>
  );
}
