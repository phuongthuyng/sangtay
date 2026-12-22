import { router } from 'expo-router';
import { LogIn } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useAuth } from '@/lib/auth';
import { useColors } from '@/lib/theme';
import { Button, Empty, Loading } from './ui';

/** Hiện màn mời đăng nhập nếu chưa đăng nhập */
export function AuthGate({ children, title = 'Đăng nhập để tiếp tục', text }: { children: ReactNode; title?: string; text?: string }) {
  const c = useColors();
  const { ready, user, token } = useAuth();
  if (!ready || (token && !user)) return <Loading />;
  if (!user) {
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Empty
          icon={<LogIn size={28} color={c.textBrand} />}
          title={title}
          text={text ?? 'Dùng tài khoản demo 0909000001 / sangtay123 để trải nghiệm nhanh.'}
          action={<Button title="Đăng nhập" onPress={() => router.push('/login')} />}
        />
      </View>
    );
  }
  return children;
}
