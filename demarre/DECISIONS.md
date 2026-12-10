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

## Supabase et sauvegarde
- **Local d'abord** : chaque modif est écrite dans le téléphone (localStorage) puis mise dans une « file d'envoi ». La synchro envoie la file, puis récupère ce qui a changé sur le serveur. Elle se lance au démarrage, au retour du réseau, au retour de l'app au premier plan, 2 s après chaque modif et toutes les 5 min.
- **Conflits : la dernière modif gagne** (`updated_at`). Une modif locale pas encore envoyée n'est jamais écrasée par le serveur.
- **Synchro incrémentale sur `synced_at`** posé par un trigger côté serveur (heure serveur), pour ne rien rater même avec une modif hors ligne envoyée en retard.
- **Première connexion** : si le serveur a déjà une routine (autre appareil), elle remplace la routine par défaut jamais modifiée du téléphone ; sinon la routine du téléphone est envoyée.
- **Connexion par email : lien magique + code à 6 chiffres.** Sur iPhone, une PWA installée n'a pas les mêmes cookies que Safari : un lien magique ouvert depuis Mail se connecte dans Safari, pas dans l'app. On ajoute donc `{{ .Token }}` au modèle d'email Supabase et on tape le code dans l'app (voir SETUP.md). Le lien marche toujours dans un navigateur normal.
- **Un seul utilisateur** : RLS « chaque ligne appartient à son propriétaire » sur toutes les tables, et SETUP.md explique comment désactiver les inscriptions après ta première connexion.
- **Pas de clés étrangères** entre tables (ex. `sessions.block_id`) : avec la synchro hors ligne, l'ordre d'arrivée des lignes n'est pas garanti.
- **Hors ligne** : un service worker (vite-plugin-pwa, mode `injectManifest`) met toute l'app en cache.
- Sans variables Supabase, l'app fonctionne en mode 100 % local.

## IA (Claude via Edge Function)
- **Modèle `claude-sonnet-5-5`** comme demandé, appelé uniquement par l'Edge Function `ai` (SDK officiel `@anthropic-ai/sdk`). La clé `ANTHROPIC_API_KEY` est un secret Supabase : elle n'existe jamais dans le front.
- **Réponses en JSON garanti** (sorties structurées `output_config.format`) : pas de parsing fragile.
- **Effort** : `low` pour découper / « Trop dur » (rapide), `medium` pour créer et corriger les quiz.
- **Refus du filtre de sécurité** : l'appel active le repli automatique côté serveur (`fallbacks: "default"`) ; si tout refuse, l'app affiche un message clair.
- **Protection de ta clé** : la fonction exige un utilisateur connecté, et si le secret `ALLOWED_EMAIL` est défini, seulement ton email.
- **« Trop dur »** insère 2 à 4 étapes plus petites *avant* l'action (la première prend moins de 5 min). L'action d'origine reste ensuite dans la file.
- **Micro-actions** : bouton « Découper mon objectif » quand la file est vide, et « Nouvelles actions (niveau N) » dans la file. L'IA reçoit le niveau actuel et ce qui a déjà été fait.

## Quiz et niveaux
- Le quiz (3 à 5 QCM + 1 exercice) se génère tout seul sur l'écran de fin d'une session d'apprentissage (montage, IA, business, anglais). Il est sauvegardé dès sa création : si tu appuies sur Stop, un bouton « Quiz à rendre » reste sur l'accueil le jour même.
- **Les QCM sont corrigés dans l'app** (instantané, gratuit) ; **l'exercice est corrigé par l'IA** (note /100 + retour + version corrigée).
- **Score total = moyenne quiz / exercice.** ≥ 80 % → niveau + 1 (max 10) ; sinon révision au même niveau.
- Chaque évaluation crée une ligne `level_events` (niveau avant/après, score) : c'est l'historique et la source de la courbe de niveau.
- L'auto-évaluation 1–5 est enregistrée avec l'évaluation (et possible même sans réseau).
- Le niveau est envoyé à l'IA pour les micro-actions, le quiz et la correction : quand il monte, tout devient plus difficile.

## Graphes (onglet Progrès)
- **Recharts**, période Jour / Semaine / Mois (mois = du 1er à aujourd'hui).
- **Heures par bloc vs objectif** : barres horizontales ; l'objectif = durée du bloc × jours écoulés de la période (pas toute la semaine d'avance, pour ne pas décourager le lundi).
- **Heures par jour** (semaine / mois) : barres empilées par bloc, avec une ligne en pointillés à tes heures disponibles.
- **Scores des quiz** : courbe avec la ligne des 80 % (passage de niveau).
- **Niveaux** : niveau actuel par matière + courbe en escalier de tout l'historique.
- **Pas de série** : seulement « jours actifs cette semaine » (un jour compte à partir de 5 min de travail).
- Couleurs des blocs par défaut ajustées (ambre et vert un peu plus foncés) pour rester lisibles en mode sombre et pour les daltoniens (palette vérifiée avec un outil de validation).

## Notifications
- **Web Push standard** (service worker + clés VAPID), envoyé par l'Edge Function `notify-cron` avec la bibliothèque `web-push` (testée sous Deno).
- **pg_cron appelle `notify-cron` chaque minute** via `pg_net`, avec un secret partagé (`CRON_SECRET`) dans un en-tête : la fonction n'accepte rien d'autre. La planification est dans `supabase/cron.sql` (à coller une fois dans le SQL Editor), car elle contient l'URL de *ton* projet et ton secret.
- **Fin de session / fin de pause** : l'app recopie l'état du timer (phase + heure de fin prévue) dans la table `live_timer` à chaque changement (début, pause, reprise, stop). En pause, l'heure de fin est effacée : pas de fausse alerte. Précision : jusqu'à ~1 min de retard (cron à la minute).
- **Début de bloc** : envoyé dans les 5 min qui suivent l'heure de début, avec la prochaine micro-action dans le texte.
- **Rappel** : 15 min après le début du *premier* bloc de la journée, si aucune session n'existe pour la date du jour et qu'aucun timer ne tourne (fenêtre jusqu'à 3 h après).
- **Fuseau horaire** : celui enregistré dans Réglages (détecté automatiquement), utilisé par la fonction planifiée.
- Chaque notification n'est envoyée qu'une fois grâce à `notification_log` (nettoyé après 30 jours). Les abonnements expirés (404/410) sont supprimés automatiquement.
- Bouton « Tester » dans Réglages → Edge Function `push`.

## TikTok
- Page **Réglages → Bloquer TikTok** : Temps d'arrêt programmé (les horaires proposés vont du début du premier bloc à la fin du dernier) + automatisation Raccourcis « Quand TikTok est ouvert → Ouvrir les URL `…/?from=tiktok` », avec un bouton pour copier l'adresse.
- **`?from=tiktok`** → écran plein « C'est l'heure de [bloc]. » + Démarrer. Hors des heures de bloc : « Pas de bloc en cours » + prochain bloc. Si une session tourne déjà : « Revenir à ma session ».
- **« TikTok mérité »** quand les heures travaillées aujourd'hui atteignent un objectif réglable (défaut **6 h**, sur la page TikTok). Statut visible en haut de l'accueil. 6 h plutôt que les 14 h prévues ou tes 10 h disponibles : c'est un seuil atteignable, que tu peux monter.
- **Limite iOS** : une automatisation Raccourcis ouvre les URL dans **Safari**, pas dans l'app installée (iOS ne permet pas de cibler une web app). Safari et l'app installée ont des stockages séparés : il faut donc te connecter aussi une fois dans Safari pour que l'écran TikTok y montre ta vraie routine et tes heures. C'est expliqué sur la page.
- Dans « Toujours autorisé », on conseille d'autoriser Safari pour que Démarre reste ouvrable pendant le Temps d'arrêt.

## Déploiement
- `vercel.json` : réécriture SPA vers `index.html`, `sw.js` jamais mis en cache (sinon les mises à jour de l'app restent bloquées).
- L'onglet Progrès (Recharts, gros) est chargé à la demande, mais il est quand même dans le cache hors ligne.

## IA gratuite : Gemini (ajouté au déploiement)
- À ta demande, l'Edge Function `ai` utilise **Google Gemini** (offre gratuite) dès qu'une clé Google est présente : secret `GEMINI_API_KEY` (le nom `google` est aussi accepté). Modèle : `gemini-flash-latest` (modifiable avec le secret `GEMINI_MODEL`).
- Sans clé Gemini, elle utilise Claude (`ANTHROPIC_API_KEY`). Les prompts et le format JSON sont les mêmes pour les deux.
- En offre gratuite, Google peut utiliser les requêtes pour améliorer ses modèles, et des limites par minute s'appliquent (message « Limite gratuite atteinte » dans l'app).
- Offre gratuite Supabase : les modèles d'email ne sont pas modifiables. La connexion se fait donc en collant dans l'app le lien reçu par email (appui long → Copier le lien). Le code à 6 chiffres reste accepté si un jour les modèles sont modifiés.
