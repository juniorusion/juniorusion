// Edge Function « push » : notification de test envoyée depuis l'app (Réglages).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders, json } from '../_shared/cors.ts';
import { requireUser } from '../_shared/auth.ts';
import { sendToUser } from '../_shared/push.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const user = await requireUser(req);
  if (user instanceof Response) return json({ error: await user.text() }, user.status);
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  try {
    const sent = await sendToUser(admin, user.id, {
      title: 'Démarre 🔔',
      body: 'Les notifications fonctionnent. On s’y met ?',
      url: '/',
      tag: 'test',
    });
    return json({ sent });
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});
