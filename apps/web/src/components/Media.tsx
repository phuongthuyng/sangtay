import { categoryBySlug } from '@sangtay/shared';
import { useState } from 'react';
import { img } from '@/lib/api';
import { cn } from '@/lib/cn';
import { CategoryIcon } from './CategoryIcon';

/** Ảnh tin đăng; nếu thiếu/lỗi ảnh → khối minh hoạ theo danh mục (component "Media / Photo placeholder" trong Figma) */
export function Media({ src, category, alt, className, iconSize = 48 }: { src?: string | null; category: string; alt: string; className?: string; iconSize?: number }) {
  const [broken, setBroken] = useState<string | null>(null);
  const url = img(src);
  const cat = categoryBySlug(category);
  if (url && broken !== url) {
    return <img src={url} alt={alt} loading="lazy" onError={() => setBroken(url)} className={cn(!className?.includes('object-contain') && 'object-cover', className)} />;
  }
  return (
    <div
      className={cn('flex items-center justify-center', className)}
      style={{ background: `linear-gradient(135deg, ${cat?.tint[0] ?? '#edeff3'}, ${cat?.tint[1] ?? '#dce0e8'})` }}
      role="img"
      aria-label={alt}
    >
      <CategoryIcon name={cat?.icon ?? ''} strokeWidth={1.25} style={{ width: iconSize, height: iconSize }} className="text-fg-2/70" />
    </div>
  );
}
