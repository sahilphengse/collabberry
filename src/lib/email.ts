import 'server-only';
import { Resend } from 'resend';
import { env } from './env';
import { serviceClient } from './supabase/server';

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export type Email = { subject: string; heading: string; lines: string[]; action?: { label: string; path: string } };

export function renderEmail({ heading, lines, action }: Email, siteUrl: string) {
  const link = action && `${siteUrl}${action.path}`;
  const html = `<!doctype html><html lang="en"><body style="margin:0;background:#0E0D0C;color:#F4EFE8;font-family:Inter,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0E0D0C"><tr><td align="center" style="padding:40px 20px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
<tr><td style="font-size:20px;font-weight:700;letter-spacing:-.04em;padding-bottom:36px;color:#F4EFE8">collab<span style="color:#FF5A87">berry</span></td></tr>
<tr><td style="font-family:Georgia,serif;font-size:36px;line-height:1.05;padding-bottom:20px;color:#F4EFE8">${escape(heading)}</td></tr>
${lines.map((l) => `<tr><td style="font-size:16px;line-height:1.6;color:#CFC8BF;padding-bottom:14px">${escape(l)}</td></tr>`).join('\n')}
${link ? `<tr><td style="padding-top:14px"><a href="${escape(link)}" style="display:inline-block;background:#E0245E;color:#fff;text-decoration:none;border-radius:999px;padding:14px 26px;font-size:15px">${escape(action.label)}</a></td></tr>` : ''}
</table></td></tr></table></body></html>`;
  const text = [heading, ...lines, ...(link ? [`${action.label}: ${link}`] : [])].join('\n\n');
  return { html, text };
}

/** Email is a courtesy: a failed send is logged and never undoes the thing it is about. */
export async function sendEmail(to: string | string[], email: Email): Promise<boolean> {
  if (!to.length) return false;
  try {
    const { error } = await new Resend(env.resendApiKey).emails.send({ from: env.emailFrom, to, subject: email.subject, ...renderEmail(email, env.siteUrl) });
    if (error) throw new Error(error.message);
    return true;
  } catch (e) {
    console.error(`Email "${email.subject}" was not sent:`, e instanceof Error ? e.message : e);
    return false;
  }
}

async function addressesOf(userIds: string[]): Promise<string[]> {
  const db = serviceClient();
  const users = await Promise.all(userIds.map((id) => db.auth.admin.getUserById(id)));
  return users.flatMap(({ data }) => data.user?.email ?? []);
}

export async function emailBrand(brandId: string, email: Email) {
  const { data } = await serviceClient().from('brand_members').select('user_id').eq('brand_id', brandId);
  await sendEmail(await addressesOf((data ?? []).map((m) => m.user_id)), email);
}
export async function emailCreator(creatorId: string, email: Email) {
  const { data } = await serviceClient().from('creators').select('user_id').eq('id', creatorId).maybeSingle();
  if (data?.user_id) await sendEmail(await addressesOf([data.user_id]), email);
}
export async function emailAdmins(email: Email) {
  const { data } = await serviceClient().from('profiles').select('id').eq('role', 'admin');
  await sendEmail(await addressesOf((data ?? []).map((p) => p.id)), email);
}
