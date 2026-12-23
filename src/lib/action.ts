import type { PostgrestError } from '@supabase/supabase-js';
import { z } from 'zod';

export type ActionState = { ok: boolean; message?: string } | null;
export type FormAction = (prev: ActionState, form: FormData) => Promise<ActionState>;

export const fail = (message: string) => ({ ok: false as const, message });
export const done = (message?: string): ActionState => ({ ok: true, message });

/** Messages raised by our own SQL functions are written for people. Anything else is logged and kept private. */
export function dbFail(error: PostgrestError): ActionState {
  if (['P0001', 'P0002'].includes(error.code) || (error.code === '42501' && !/permission denied|row-level security/.test(error.message))) return fail(error.message);
  console.error('Database error:', error.code, error.message);
  return fail('That did not save. Please try again.');
}

export function parseForm<T extends z.ZodType>(schema: T, form: FormData) {
  const values: Record<string, unknown> = {};
  for (const key of new Set(form.keys())) {
    const all = form.getAll(key).filter((v) => typeof v === 'string');
    values[key] = all.length > 1 ? all : all[0];
  }
  const result = schema.safeParse(values);
  return result.success
    ? { data: result.data as z.output<T>, error: null }
    : { data: null, error: fail(result.error.issues[0]?.message ?? 'Check the form and try again.') };
}

// Shared field types
export const uuid = z.uuid('Something is missing. Reload the page and try again.');
export const text = (name: string, max: number) => z.string().trim().min(1, `${name} is required.`).max(max, `${name} is too long.`);
export const optionalText = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters.`).optional().transform((v) => v || null);
export const httpsUrl = z.string().trim().max(2000).regex(/^https:\/\/[^\s]+$/i, 'Enter a full link starting with https://');
export const list = <T extends z.ZodType>(item: T) => z.preprocess((v) => (v == null ? [] : Array.isArray(v) ? v : [v]), z.array(item));
export const email = z.string().trim().toLowerCase().max(254).pipe(z.email('Please enter a valid email.'));
