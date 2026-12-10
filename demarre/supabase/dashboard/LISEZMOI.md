# Installation sans ligne de commande

Fichiers à copier-coller dans le tableau de bord Supabase (bouton **Raw** sur GitHub, puis Ctrl+A, Ctrl+C) :

| Fichier | Où le coller |
|---|---|
| `1_tables.sql` | SQL Editor → New query → Run |
| `ai.ts` | Edge Functions → Deploy a new function → Via Editor → nom `ai` |
| `push.ts` | idem → nom `push` |
| `notify-cron.ts` | idem → nom `notify-cron`, puis désactiver « Verify JWT » |
| `../cron.sql` | SQL Editor (après avoir remplacé TON_PROJECT_REF et TON_CRON_SECRET) |

Ces fichiers sont générés à partir de `supabase/functions/` et `supabase/migrations/` (même code, en un seul fichier).
