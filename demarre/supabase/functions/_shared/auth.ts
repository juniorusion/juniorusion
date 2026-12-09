import { createClient, type User } from 'npm:@supabase/supabase-js@2';

/**
 * Vérifie l'utilisateur à partir du JWT envoyé par l'app.
 * Si le secret ALLOWED_EMAIL est défini, seul cet email est accepté (protège ta clé Anthropic).
 */
export async function requireUser(req: Request): Promise<User | Response> {
  const authHeader = req.headers.get('Authorization') ?? '';
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data, error } = await supabase.auth.getUser(authHeader.replace(/^Bearer\s+/i, ''));
  if (error || !data.user) return new Response('Non connecté', { status: 401 });
  const allowed = Deno.env.get('ALLOWED_EMAIL');
  if (allowed && data.user.email?.toLowerCase() !== allowed.toLowerCase()) {
    return new Response('Utilisateur non autorisé', { status: 403 });
  }
  return data.user;
}
