import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import clothes from '@/assets/banners/clothes.webp';
import livingRoom from '@/assets/banners/living-room.webp';
import motorbikes from '@/assets/banners/motorbikes.webp';
import tech from '@/assets/banners/tech.webp';
import { cn } from '@/lib/cn';

const SLIDES = [
  { title: 'Dọn nhà, bán lại đồ không dùng', text: 'Đăng tin miễn phí. Chụp ảnh, ghi giá, chờ người quanh bạn nhắn.', cta: 'Đăng tin', to: '/dang-tin', image: livingRoom, bg: '#3d4a35' },
  { title: 'Xe máy cũ, xem tận nơi', text: 'Lọc theo quận, đời xe và giá. Hẹn chạy thử trước khi trả tiền.', cta: 'Xem xe máy', to: '/tim-kiem?category=xe-may', image: motorbikes, bg: '#24423f' },
  { title: 'Laptop cũ, nhận máy rồi mới chốt', text: 'Thanh toán qua Sang Tay thì tiền được giữ lại tới khi bạn kiểm tra xong máy.', cta: 'Xem laptop', to: '/tim-kiem?category=laptop', image: tech, bg: '#4b3529' },
  { title: 'Quần áo, giày, túi si tuyển', text: 'Hỏi số đo, xin thêm ảnh thật trong chat trước khi mua.', cta: 'Xem thời trang', to: '/tim-kiem?category=thoi-trang', image: clothes, bg: '#4a2a2c' },
];
const INTERVAL = 6000;
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const arrow = 'absolute bottom-4 hidden size-10 items-center justify-center rounded-full bg-white text-[#141925] opacity-0 shadow-md transition group-focus-within:opacity-100 group-hover:opacity-100 sm:flex';

export function BannerCarousel() {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(() => !reducedMotion());
  const [held, setHeld] = useState(false);

  const go = (i: number) => {
    const el = track.current;
    el?.scrollTo({ left: ((i + SLIDES.length) % SLIDES.length) * el.clientWidth, behavior: reducedMotion() ? 'auto' : 'smooth' });
  };
  useEffect(() => {
    if (!playing || held) return;
    const t = setTimeout(() => { if (!document.hidden) go(index + 1); }, INTERVAL);
    return () => clearTimeout(t);
  }, [index, playing, held]);

  return (
    <section
      aria-roledescription="carousel" aria-label="Gợi ý từ Sang Tay" className="group relative overflow-hidden rounded-lg"
      onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}
    >
      <div
        ref={track} className="flex snap-x snap-mandatory overflow-x-auto scrollbar-none"
        onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
      >
        {SLIDES.map((s, i) => (
          <Link
            key={s.to} to={s.to} aria-roledescription="slide" inert={i !== index} style={{ backgroundColor: s.bg }}
            className="flex w-full shrink-0 snap-start flex-col text-white sm:h-[320px] sm:flex-row"
          >
            <img src={s.image} alt="" width={1500} height={720} loading={i ? 'lazy' : 'eager'} fetchPriority={i ? 'auto' : 'high'} className="h-44 w-full object-cover sm:order-2 sm:h-full sm:w-[62%]" />
            <span className="flex flex-1 flex-col items-start justify-center px-5 pb-10 pt-5 sm:px-8 sm:py-6 lg:pl-12">
              <span className="text-[22px] font-bold leading-[1.25] sm:text-[28px] lg:text-[32px]">{s.title}</span>
              <span className="mt-2 text-sm text-white/85 sm:text-body-l">{s.text}</span>
              <span className="mt-4 rounded-md bg-white px-4 py-2.5 text-label-m text-[#141925] sm:mt-5">{s.cta}</span>
            </span>
          </Link>
        ))}
      </div>
      <button type="button" aria-label="Banner trước" className={cn(arrow, 'right-[68px]')} onClick={() => go(index - 1)}><ChevronLeft className="size-5" /></button>
      <button type="button" aria-label="Banner sau" className={cn(arrow, 'right-4')} onClick={() => go(index + 1)}><ChevronRight className="size-5" /></button>
      <div className="absolute bottom-2 left-3 flex items-center text-white sm:left-6 lg:left-10">
        {SLIDES.map((s, i) => (
          <button key={s.to} type="button" aria-label={`Banner ${i + 1}`} aria-current={i === index} onClick={() => go(i)} className="p-2">
            <span className={cn('block size-2 rounded-full', i === index ? 'bg-white' : 'bg-white/40')} />
          </button>
        ))}
        <button type="button" aria-label={playing ? 'Dừng tự chuyển' : 'Tự chuyển banner'} onClick={() => setPlaying((v) => !v)} className="p-2 text-white/80 hover:text-white">
          {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
        </button>
      </div>
    </section>
  );
}
