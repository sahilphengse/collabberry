import { notFound } from 'next/navigation';
import { BookingView } from '@/components/booking/booking-view';
import { requireCreator } from '@/lib/auth';
import { loadBooking } from '@/lib/bookings';

export const metadata = { title: 'Booking' };

export default async function Booking({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { creator } = await requireCreator(`/cr/bookings/${id}`);
  const booking = await loadBooking(id);
  if (!booking || booking.creator_id !== creator.id) notFound();
  return <BookingView booking={booking} side="creator" />;
}
