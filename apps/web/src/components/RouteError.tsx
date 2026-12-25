import * as Sentry from '@sentry/react';
import { useEffect } from 'react';
import { useRouteError } from 'react-router';
import { Button } from './ui';

const KEY = 'sangtay.reloaded';
const isMissingChunk = (e: unknown) => e instanceof Error && /dynamically imported module|importing a module script|preload CSS/i.test(e.message);

/** Tab mở từ trước khi có bản mới sẽ gọi tệp đã bị thay: tải lại một lần là lấy được bản mới */
export function RouteError() {
  const error = useRouteError();
  const reload = isMissingChunk(error) && Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) > 60_000;
  useEffect(() => {
    if (reload) {
      sessionStorage.setItem(KEY, String(Date.now()));
      window.location.reload();
    } else Sentry.captureException(error);
  }, [error, reload]);
  if (reload) return null;
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-h2">Trang này đang gặp lỗi</h1>
      <p className="max-w-sm text-fg-2">Tải lại trang thường sẽ hết. Dữ liệu của bạn vẫn còn nguyên.</p>
      <div className="flex gap-3">
        <Button onClick={() => window.location.reload()}>Tải lại trang</Button>
        <Button variant="outline" onClick={() => window.location.assign('/')}>Về trang chủ</Button>
      </div>
    </div>
  );
}
