import 'server-only';
import { cache } from 'react';
import { serviceClient } from './supabase/server';

/** The name is only shown once we have approved the creator. Before that the link works, without a name. */
export const loadInviter = cache(async (number: number | null) => {
  if (!number) return null;
  const { data } = await serviceClient().from('creators').select('id, number, display_name, approval_status').eq('number', number).neq('approval_status', 'rejected').maybeSingle();
  return data && { id: data.id, number: data.number, name: data.approval_status === 'approved' ? data.display_name : null };
});
