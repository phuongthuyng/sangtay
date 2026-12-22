import { GoogleLogin } from '@react-oauth/google';
import { useState } from 'react';
import { ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { GOOGLE_CLIENT_ID } from '@/lib/meta';

/** Nút "Tiếp tục với Google" (Google Identity Services) → gửi ID token cho API xác thực */
export function GoogleButton({ onDone }: { onDone: () => void }) {
  const { loginWithGoogle } = useAuth();
  const [error, setError] = useState('');
  if (!GOOGLE_CLIENT_ID) return null;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 text-caption text-fg-3"><span className="h-px flex-1 bg-line" />hoặc<span className="h-px flex-1 bg-line" /></div>
      <div className="flex justify-center">
        <GoogleLogin
          text="continue_with" shape="pill" width="360"
          onSuccess={async (c) => {
            try {
              if (!c.credential) throw new Error('Thiếu thông tin đăng nhập Google');
              await loginWithGoogle(c.credential);
              onDone();
            } catch (e) {
              setError(e instanceof ApiError || e instanceof Error ? e.message : 'Đăng nhập Google thất bại');
            }
          }}
          onError={() => setError('Đăng nhập Google thất bại, vui lòng thử lại')}
        />
      </div>
      {error && <p className="text-center text-caption text-danger-fg">{error}</p>}
    </div>
  );
}
