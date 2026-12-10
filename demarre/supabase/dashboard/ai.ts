// Version « un seul fichier » de supabase/functions/ai, à coller dans l'éditeur du tableau de bord Supabase.
// Générée depuis le code source : modifie plutôt supabase/functions/ puis régénère.
import Anthropic from 'npm:@anthropic-ai/sdk@1.18.0';
import { type User, createClient } from 'npm:@supabase/supabase-js@2';

// ---- (partagé : cors) ----
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

// ---- (partagé : auth) ----
/**
 * Vérifie l'utilisateur à partir du JWT envoyé par l'app.
 * Si le secret ALLOWED_EMAIL est défini, seul cet email est accepté (protège ta clé Anthropic).
 */
async function requireUser(req: Request): Promise<User | Response> {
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

// ---- fonction ----
// Edge Function « ai » : tous les appels à l’IA passent par ici (Gemini si GEMINI_API_KEY existe, sinon Claude).
// Les clés sont des secrets Supabase : elles ne sont jamais envoyées au téléphone.

const MODEL = 'claude-sonnet-5-5';
const client = new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY') ?? 'absente' });

// Gemini (gratuit) est utilisé si une clé Google est présente ; sinon Claude.
const GEMINI_KEY = (Deno.env.get('GEMINI_API_KEY') ?? Deno.env.get('google ') ?? Deno.env.get('google') ?? Deno.env.get('GOOGLE_API_KEY'))?.trim();
const GEMINI_MODEL = Deno.env.get('GEMINI_MODEL') ?? 'gemini-flash-latest';

class AiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

async function gemini(prompt: string, schema: Record<string, unknown>): Promise<unknown> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_KEY! },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: [{ role: 'user', parts: [{ text: `${prompt}\n\nRéponds UNIQUEMENT avec un objet JSON valide qui respecte exactement ce schéma JSON :\n${JSON.stringify(schema)}` }] }],
      generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 8192 },
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message ?? res.statusText;
    if (res.status === 429) throw new AiError('Limite gratuite de Gemini atteinte, réessaie dans une minute.', 429);
    if (res.status === 400 && /API key/i.test(msg)) throw new AiError('Clé Gemini invalide (secret GEMINI_API_KEY).', 500);
    if (res.status === 403) throw new AiError('Clé Gemini refusée (secret GEMINI_API_KEY).', 500);
    throw new AiError(`Erreur Gemini : ${msg}`, 502);
  }
  if (data?.promptFeedback?.blockReason) throw new AiError('L’IA a refusé cette demande. Reformule l’objectif.', 422);
  const text = (data?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('');
  if (!text) throw new AiError('Réponse vide de Gemini, réessaie.', 502);
  const clean = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '');
  try {
    return JSON.parse(clean);
  } catch {
    throw new AiError('Réponse illisible de Gemini, réessaie.', 502);
  }
}

const SUBJECTS: Record<string, string> = {
  sport: 'sport (renforcement, cardio, mobilité)',
  montage: 'montage vidéo (rythme, coupes, sous-titres, Shorts, logiciels de montage)',
  ia: 'apprentissage de l’IA et de l’informatique (Python, API, automatisation, bases du machine learning)',
  business: 'business en ligne : construire un outil IA de publication automatique sur TikTok et Facebook (produit, code, marketing, ventes)',
  anglais: 'anglais (vocabulaire, grammaire, compréhension, expression écrite)',
  autre: 'le sujet décrit par l’objectif',
};

const SYSTEM = `Tu es le coach de « Démarre », une app qui aide une personne à commencer à travailler et à progresser.
Tu écris en français, en tutoyant, avec des phrases courtes et concrètes. Pas de blabla motivationnel.
Les niveaux vont de 1 (débutant complet) à 10 (expert). Adapte toujours la difficulté au niveau donné.
Pour l'anglais, les exercices et questions peuvent être en anglais, mais les consignes et explications sont en français.`;

const str = { type: 'string' } as const;
const obj = (properties: Record<string, unknown>) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});

type Task = 'breakdown' | 'simplify' | 'quiz' | 'grade';

interface Body {
  task: Task;
  subject?: string;
  level?: number;
  goal?: string;
  action?: string;
  resume_note?: string;
  recent?: string[];
  questions?: { question: string; choices: string[]; answer_index: number }[];
  answers?: number[];
  exercise?: { title: string; instructions: string; kind: string };
  submission?: string;
}

function build(b: Body): { prompt: string; schema: Record<string, unknown>; effort: 'low' | 'medium' } {
  const subject = SUBJECTS[b.subject ?? 'autre'] ?? SUBJECTS.autre;
  const level = Math.min(10, Math.max(1, Math.round(b.level ?? 1)));
  const ctx = `Matière : ${subject}\nNiveau actuel : ${level}/10\nObjectif de fond : ${b.goal || '(non précisé)'}`;
  const recent = b.recent?.length ? `\nDéjà fait récemment :\n- ${b.recent.slice(0, 15).join('\n- ')}` : '';

  switch (b.task) {
    case 'breakdown':
      return {
        effort: 'low',
        prompt: `${ctx}${recent}

Découpe cet objectif en 6 à 8 micro-actions pour les prochaines sessions de travail.
Règles : chaque action commence par un verbe, est faisable en 10 à 25 minutes, est assez précise pour être commencée sans réfléchir (quoi ouvrir, quoi produire), et la difficulté correspond au niveau ${level}/10. Ordonne-les de la plus facile à démarrer à la plus exigeante. Ne répète pas ce qui a déjà été fait. Maximum 90 caractères par action.`,
        schema: obj({ actions: { type: 'array', items: str } }),
      };
    case 'simplify':
      return {
        effort: 'low',
        prompt: `${ctx}

Cette action paraît trop dure pour démarrer : « ${b.action} ».
Découpe-la en 2 à 4 étapes plus petites. La première doit prendre moins de 5 minutes et être ridiculement facile (ex. : ouvrir le fichier, lire le titre). Chaque étape commence par un verbe. Maximum 90 caractères par étape.`,
        schema: obj({ steps: { type: 'array', items: str } }),
      };
    case 'quiz':
      return {
        effort: 'medium',
        prompt: `${ctx}
Ce qui a été travaillé pendant la session : « ${b.action || 'non précisé'} »${b.resume_note ? `\nNote de fin de session : « ${b.resume_note} »` : ''}${recent}

Crée un mini-contrôle de fin de session, niveau ${level}/10 :
1. Entre 3 et 5 questions à choix multiples (4 choix chacune, une seule bonne réponse, answer_index de 0 à 3), centrées sur ce qui vient d'être travaillé. Explication courte pour chaque bonne réponse.
2. Un exercice pratique à rendre en moins de 15 minutes, sous forme de texte tapé sur un téléphone :
   - IA / informatique : un petit bout de code Python à écrire (kind = "code").
   - Anglais : un court texte à écrire en anglais (kind = "texte").
   - Montage : décrire précisément un montage, un découpage ou un plan de coupes (kind = "texte").
   - Business : rédiger un élément concret (accroche, message, plan, spécification) (kind = "texte").
Les consignes de l'exercice doivent dire exactement ce qu'on attend et comment ce sera noté.`,
        schema: obj({
          questions: {
            type: 'array',
            items: obj({ question: str, choices: { type: 'array', items: str }, answer_index: { type: 'integer' }, explanation: str }),
          },
          exercise: obj({ title: str, instructions: str, kind: { type: 'string', enum: ['code', 'texte'] } }),
        }),
      };
    case 'grade': {
      const qa = (b.questions ?? [])
        .map((q, i) => `Q${i + 1}. ${q.question} → répondu : ${q.choices[b.answers?.[i] ?? -1] ?? '(pas de réponse)'} ; bonne réponse : ${q.choices[q.answer_index]}`)
        .join('\n');
      return {
        effort: 'medium',
        prompt: `${ctx}

Corrige l'exercice pratique rendu à la fin d'une session.
Exercice : ${b.exercise?.title}
Consignes : ${b.exercise?.instructions}

Réponse rendue :
"""
${(b.submission ?? '').slice(0, 8000)}
"""

Pour contexte, résultats du quiz :
${qa}

Donne une note sur 100 pour l'exercice seulement (exercise_score), exigeante mais juste pour le niveau ${level}/10 : 80 ou plus seulement si le travail montre une vraie maîtrise à ce niveau. Une réponse vide ou hors sujet vaut 0.
Puis un retour (feedback) de 3 à 6 lignes : ce qui est bien, l'erreur principale, et une version corrigée ou améliorée courte (pour du code : le code corrigé).`,
        schema: obj({ exercise_score: { type: 'integer' }, feedback: str }),
      };
    }
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'POST uniquement' }, 405);

  const user = await requireUser(req);
  if (user instanceof Response) return json({ error: await user.text() }, user.status);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'JSON invalide' }, 400);
  }
  if (!['breakdown', 'simplify', 'quiz', 'grade'].includes(body.task)) return json({ error: 'Tâche inconnue' }, 400);

  const { prompt, schema, effort } = build(body);
  if (GEMINI_KEY) {
    try {
      return json(await gemini(prompt, schema));
    } catch (e) {
      if (e instanceof AiError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'Erreur interne' }, 500);
    }
  }
  if (!Deno.env.get('ANTHROPIC_API_KEY')) return json({ error: 'Aucune clé IA : ajoute GEMINI_API_KEY (ou ANTHROPIC_API_KEY) dans les secrets Supabase.' }, 500);
  try {
    const msg = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      system: SYSTEM,
      messages: [{ role: 'user', content: prompt }],
      output_config: { effort, format: { type: 'json_schema', schema } },
      // Si un filtre de sécurité refuse à tort, l'API relance sur un modèle de secours.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    });
    if (msg.stop_reason === 'refusal') return json({ error: 'L’IA a refusé cette demande. Reformule l’objectif.' }, 422);
    if (msg.stop_reason === 'max_tokens') return json({ error: 'Réponse trop longue, réessaie.' }, 502);
    const text = msg.content.find((c) => c.type === 'text');
    if (!text || text.type !== 'text') return json({ error: 'Réponse vide' }, 502);
    return json(JSON.parse(text.text));
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return json({ error: 'Trop de demandes, réessaie dans une minute.' }, 429);
    if (e instanceof Anthropic.AuthenticationError) return json({ error: 'Clé Anthropic invalide (secret ANTHROPIC_API_KEY).' }, 500);
    if (e instanceof Anthropic.APIError) return json({ error: `Erreur API Claude : ${e.message}` }, 502);
    console.error(e);
    return json({ error: 'Erreur interne' }, 500);
  }
});
