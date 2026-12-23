import 'server-only';
import { serviceClient, userClient } from './supabase/server';

/** RLS decides whether this user may see the booking. Only then is the full record loaded. */
export async function loadBooking(id: string) {
  const { data: visible } = await (await userClient()).from('bookings').select('id').eq('id', id).maybeSingle();
  if (!visible) return null;
  const db = serviceClient();
  const { data: b, error } = await db.from('bookings')
    .select('*, brands(name, website), creators(display_name, handle), products(name, product_destinations(channel, url)), links(code), deliverables_list:deliverables(*), disputes(*), booking_events(*), reviews(*)')
    .eq('id', id).single();
  if (error) throw error;
  const deliverables = await Promise.all([...b.deliverables_list].sort((x, y) => y.submitted_at.localeCompare(x.submitted_at)).map(async (d) => ({
    ...d,
    fileUrl: d.storage_path ? (await db.storage.from('deliverables').createSignedUrl(d.storage_path, 3600)).data?.signedUrl ?? null : null,
  })));
  return { ...b, deliverables_list: deliverables, booking_events: [...b.booking_events].sort((x, y) => y.id - x.id) };
}
export type BookingDetail = NonNullable<Awaited<ReturnType<typeof loadBooking>>>;
