import { z } from 'zod';
import { email } from './action';

export const waitlistSchema = z.object({
  email,
  role: z.enum(['brand', 'creator']),
  source: z.enum(['teaser', 'home']).default('teaser'),
  website: z.string().optional(), // honeypot: people never see it, bots fill it in
});
