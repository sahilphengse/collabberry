import { done, fail, parseForm, type ActionState } from './action';
import { waitlistSchema } from './waitlist-schema';

/** Teaser without a database: Netlify Forms stores the signup. It only accepts a browser POST to the static file that declares the form. */
export async function joinNetlifyWaitlist(form: FormData): Promise<ActionState> {
  const { data, error } = parseForm(waitlistSchema, form);
  if (error) return error;
  if (data.website) return done(); // honeypot
  const response = await fetch('/__forms.html', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ 'form-name': 'waitlist', email: data.email, role: data.role, source: data.source, website: '' }).toString(),
  });
  return response.ok ? done() : fail('We could not save that. Please try again.');
}
