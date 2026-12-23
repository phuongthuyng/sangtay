import { timeAgo, type Review } from '@sangtay/shared';
import { Link } from 'react-router';
import { Avatar, Card, Stars } from './ui';

export function ReviewCard({ r, person }: { r: Review; person: Review['reviewer'] }) {
  return (
    <Card className="flex gap-3 p-4">
      <Avatar name={person.name} src={person.avatarUrl} />
      <div className="space-y-1">
        <p className="text-label-m"><Link to={`/nguoi-ban/${person.id}`} className="hover:underline">{person.name}</Link> <span className="ml-2 text-caption font-normal text-fg-3">{timeAgo(r.createdAt)}</span></p>
        <Stars value={r.rating} size={14} />
        {r.comment && <p className="text-sm">{r.comment}</p>}
        {r.listingTitle && <p className="text-caption text-fg-3">Sản phẩm: {r.listingTitle}</p>}
      </div>
    </Card>
  );
}
