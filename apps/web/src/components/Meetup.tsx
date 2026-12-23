import { MEETUP_MAX_DAYS, formatDateTime, type Conversation, type Message } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, CalendarPlus, MapPin } from 'lucide-react';
import { useState } from 'react';
import { toastError } from '@/components/Toaster';
import { Button, Field, Input, Modal } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';

type Meetup = NonNullable<Message['meetup']>;

const pad = (n: number) => String(n).padStart(2, '0');
const dateValue = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const daysFromNow = (n: number) => new Date(Date.now() + n * 864e5);
const mapHref = (place: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;

export function MeetupDialog({ conv, onClose, onSent }: { conv: Conversation; onClose: () => void; onSent: (m: Message) => void }) {
  const [date, setDate] = useState(dateValue(daysFromNow(1)));
  const [time, setTime] = useState('18:00');
  const [place, setPlace] = useState('');
  const send = useMutation({
    mutationFn: () => api<Message>(`/conversations/${conv.id}/meetups`, { body: { at: new Date(`${date}T${time}`).toISOString(), place } }),
    onSuccess: (m) => { onSent(m); onClose(); },
  });
  const errors = send.error instanceof ApiError ? (send.error.details ?? {}) : {};
  return (
    <Modal title="Hẹn xem hàng" onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); send.mutate(); }}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Ngày"><Input type="date" required min={dateValue(new Date())} max={dateValue(daysFromNow(MEETUP_MAX_DAYS - 1))} value={date} onChange={(e) => { setDate(e.target.value); send.reset(); }} /></Field>
          <Field label="Giờ"><Input type="time" required value={time} onChange={(e) => { setTime(e.target.value); send.reset(); }} /></Field>
        </div>
        {errors.at && <p className="text-body-s text-danger-fg">{errors.at}</p>}
        <Field label="Địa điểm" error={errors.place ?? (errors.at ? undefined : send.error?.message)} hint="Nên chọn nơi đông người như quán cà phê, trung tâm thương mại.">
          <Input value={place} maxLength={200} placeholder="Highlands Coffee, 135 Nguyễn Huệ, Quận 1" onChange={(e) => { setPlace(e.target.value); send.reset(); }} />
        </Field>
        <Button block size="lg" type="submit" disabled={!date || !time || !place.trim()} loading={send.isPending}>Gửi lịch hẹn</Button>
      </form>
    </Modal>
  );
}

/** Tệp .ics mở được bằng Google Calendar, Lịch của iPhone và Outlook, tự nhắc trước một tiếng */
function downloadCalendar(meetup: Meetup, title: string) {
  const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const text = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
  const start = new Date(meetup.at);
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sang Tay//VI', 'BEGIN:VEVENT', `UID:${stamp(start)}@sangtay`, `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`, `DTEND:${stamp(new Date(start.getTime() + 36e5))}`, `SUMMARY:${text(`Xem hàng: ${title}`)}`, `LOCATION:${text(meetup.place)}`,
    'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', 'DESCRIPTION:Hẹn xem hàng', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  Object.assign(document.createElement('a'), { href: url, download: 'hen-xem-hang.ics' }).click();
  URL.revokeObjectURL(url);
}

export function MeetupBar({ meetup, title }: { meetup: Meetup; title: string }) {
  return (
    <div className="flex items-center gap-3 border-b border-line bg-success-subtle px-4 py-2.5">
      <CalendarClock className="size-5 shrink-0 text-success-fg" />
      <p className="min-w-0 flex-1 text-body-s">
        <b className="text-success-fg">Hẹn {formatDateTime(meetup.at)}</b>
        <a href={mapHref(meetup.place)} target="_blank" rel="noopener noreferrer" className="block truncate text-fg-2 hover:underline">{meetup.place}</a>
      </p>
      <Button size="sm" variant="outline" className="bg-surface!" icon={<CalendarPlus className="size-4" />} onClick={() => downloadCalendar(meetup, title)}>Lưu vào lịch</Button>
    </div>
  );
}

const STATUS = { pending: 'Đang chờ trả lời', accepted: 'Đã chốt lịch', declined: 'Đã từ chối', replaced: 'Đã đổi sang lịch khác', cancelled: 'Đã huỷ' } as const;

export function MeetupBubble({ m, meetup, mine, conv }: { m: Message; meetup: Meetup; mine: boolean; conv: Conversation }) {
  const qc = useQueryClient();
  const act = useMutation({
    mutationFn: (action: 'accept' | 'decline' | 'cancel') => api<Message>(`/conversations/${conv.id}/meetups/${m.id}`, { body: { action } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['messages', conv.id] }),
    onError: toastError,
  });
  const past = new Date(meetup.at) < new Date();
  const { status } = meetup;
  const off = status === 'declined' || status === 'replaced' || status === 'cancelled';
  return (
    <div className="w-72 max-w-full rounded-lg border border-line bg-surface p-4">
      <p className="flex items-center gap-1.5 text-body-s text-fg-2"><CalendarClock className="size-4 text-fg-brand" /> {mine ? 'Bạn hẹn xem hàng' : `${conv.other.name} hẹn xem hàng`}</p>
      <p className={cn('mt-1 text-label-l', off && 'text-fg-3 line-through')}>{formatDateTime(meetup.at)}</p>
      <a href={mapHref(meetup.place)} target="_blank" rel="noopener noreferrer" className="mt-1 flex gap-1.5 text-body-s text-fg-2 hover:underline"><MapPin className="mt-0.5 size-4 shrink-0" />{meetup.place}</a>
      {status === 'pending' && !mine && !past ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button size="sm" variant="outline" disabled={act.isPending} onClick={() => act.mutate('decline')}>Từ chối</Button>
          <Button size="sm" loading={act.isPending} onClick={() => act.mutate('accept')}>Đồng ý</Button>
        </div>
      ) : (
        <p className="mt-2 flex items-center justify-between text-label-s">
          <span className={status === 'accepted' ? 'text-success-fg' : status === 'declined' || status === 'cancelled' ? 'text-danger-fg' : 'text-fg-3'}>{status === 'pending' && past ? 'Đã quá giờ hẹn' : STATUS[status]}</span>
          {!off && !past && <button type="button" className="text-fg-2 underline-offset-2 hover:underline" disabled={act.isPending} onClick={() => act.mutate('cancel')}>Huỷ hẹn</button>}
        </p>
      )}
    </div>
  );
}
