# DECISIONS.md — choix faits pendant la construction

Choix raisonnables pris sans te poser de question. Tout est modifiable.

## Général
- **Dossier `demarre/`** : le dépôt `juniorusion/juniorusion` est ton dépôt de *profil* GitHub (son README s'affiche sur ton profil). L'app vit dans le sous-dossier `demarre/` pour ne pas le casser. Sur Vercel, on règle donc « Root Directory = `demarre` ».
- **Pas de routeur** : 3–4 onglets en bas (Accueil, Routine, Progrès, Réglages) gérés par un simple état React. Moins de dépendances, et la PWA démarre toujours sur l'accueil.
- **État local avec zustand + `persist` (localStorage)** : tout fonctionne sans réseau et sans Supabase. Supabase n'est qu'une copie synchronisée.
- **Noms de champs en snake_case** dans le code TypeScript, identiques aux colonnes Supabase : la synchronisation n'a rien à traduire.
- **Suppression = « soft delete »** (`deleted = true`) : indispensable pour qu'une suppression faite hors ligne se propage aux autres appareils.

## Routine
- Horaires par défaut (modifiables) : Sport 07:00, IA 09:30 (4 h), Business 14:00, Montage 16:15, Anglais 18:30 (4 h). Total 14 h → l'avertissement « dépasse de 4 h » s'affiche, comme demandé.
- Sessions par défaut : 50 min + 10 min de pause ; Anglais en 25 + 5 (format court, mieux pour la mémorisation).
- Chaque bloc a une **matière** (sport, montage, IA, business, anglais, autre) qui sert à l'IA, aux quiz et aux niveaux. Les matières « apprentissage » (quiz à la fin) sont : montage, IA, business, anglais.
- Chaque bloc a un **objectif de fond** (texte) que l'IA découpe en micro-actions.

## Timer
- Le timer est calculé à partir d'horodatages (pas d'un compteur) et sauvegardé : si iOS ferme l'app, il reprend au bon endroit.
- **Continuer** = une nouvelle tranche de travail de la même durée, sans pause, dans la même session.
- **Session suivante** = la pause du bloc, puis un écran « Pause terminée → Démarrer la session ».
- **Stop** = termine, garde la note « où reprendre ».
- « Terminer maintenant » pendant une session compte le temps réellement fait.
- Un petit son joue à la fin de chaque phase quand l'app est ouverte (les notifications push couvrent le cas app fermée).
