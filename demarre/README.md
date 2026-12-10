# Démarre

Planner personnel (PWA iPhone) qui te fait **commencer** : un bloc, une action, un bouton « Démarrer ».

- Routine modifiable (blocs, sessions, pauses, couleurs) + timer de session
- IA (Claude via Supabase Edge Function) : micro-actions, « Trop dur », quiz + exercice corrigé, niveaux
- Graphes jour / semaine / mois, jours actifs
- Notifications Web Push (début de bloc, fin de session/pause, rappel)
- Page « Bloquer TikTok » (Temps d'écran + Raccourcis) et écran `?from=tiktok`
- Hors ligne + synchronisation Supabase

👉 **Guide détaillé sans installation : [GUIDE.md](GUIDE.md)** · Version avec ligne de commande : [SETUP.md](SETUP.md) · Choix techniques : [DECISIONS.md](DECISIONS.md)

```bash
npm install
npm run dev      # http://localhost:5173
npm run build
```
