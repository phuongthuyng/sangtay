import { useEffect } from 'react';

const DEFAULT = document.title;

/** Tên trang trên tab trình duyệt; để trống thì dùng tên mặc định */
export function useTitle(title?: string | false) {
  useEffect(() => {
    if (!title) return;
    document.title = `${title} | Sang Tay`;
    return () => { document.title = DEFAULT; };
  }, [title]);
}
