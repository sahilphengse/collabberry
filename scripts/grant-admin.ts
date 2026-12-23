// Usage: pnpm admin:grant you@example.com
// Uses NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SECRET_KEY from the shell or .env.local. Creates the user if needed.
import { admin, must } from './local-env';

const email = process.argv[2]?.trim().toLowerCase();
if (!email?.includes('@')) throw new Error('Usage: pnpm admin:grant you@example.com');

const db = admin();
let id: string | undefined;
for (let page = 1; !id; page++) {
  const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) throw error;
  id = data.users.find((u) => u.email === email)?.id;
  if (data.users.length < 1000) break;
}
if (!id) {
  const { data, error } = await db.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  id = data.user.id;
}
await must(db.from('profiles').upsert({ id, role: 'admin' }).select());
console.log(`${email} is now an admin. Sign in at /login.`);
