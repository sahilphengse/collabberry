import { notFound } from 'next/navigation';
import { BookingView } from '@/components/booking/booking-view';
import { requireBrand } from '@/lib/auth';
import { loadBooking } from '@/lib/bookings';

export const metadata = { title: 'Order' };

export default async function Order({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { brand } = await requireBrand(`/b/orders/${id}`);
  const booking = await loadBooking(id);
  if (!booking || booking.brand_id !== brand.id) notFound();
  return <BookingView booking={booking} side="brand" />;
}
