# SETUP — Installer Démarre depuis Windows (sans Mac)

> 👉 Version plus détaillée, 100 % dans le navigateur (sans Node, sans Git) : **[GUIDE.md](GUIDE.md)**.

Compte environ 45 minutes. Tout est gratuit, sauf l'usage de l'API Claude (facturé à l'usage par Anthropic, quelques centimes par jour pour un seul utilisateur).

Tu vas utiliser :

| Outil | Pour quoi | Coût |
|---|---|---|
| Supabase | base de données, connexion par email, Edge Functions, tâches planifiées | gratuit |
| Vercel | héberger l'app (une adresse en `https://…vercel.app`) | gratuit |
| Console Anthropic | la clé API pour Claude | à l'usage |
| Ton iPhone (iOS 16.4 ou plus) | installer l'app depuis Safari | — |

> Les commandes sont à taper dans **PowerShell** (touche Windows → tape « PowerShell » → Entrée).

---

## 0. Préparer Windows (une seule fois)

1. Installe **Node.js LTS** : https://nodejs.org → bouton « LTS » → installe avec les options par défaut.
2. Installe **Git** : https://git-scm.com/download/win → options par défaut.
3. Ferme et rouvre PowerShell, puis vérifie :
   ```powershell
   node -v
   git --version
   ```
4. Récupère le code :
   ```powershell
   cd $HOME\Documents
   git clone https://github.com/juniorusion/juniorusion.git
   cd juniorusion
   git checkout claude/demarrer-work-planner-pwa-b54c7c
   cd demarre
   npm install
   ```
   Toutes les commandes suivantes se tapent **dans le dossier `demarre`**.

---

## 1. Créer le projet Supabase

1. Va sur https://supabase.com → **Start your project** → connecte-toi (avec GitHub, c'est le plus simple).
2. **New project** :
   - Name : `demarre`
   - Database Password : clique **Generate**, puis **copie-le dans un endroit sûr** (gestionnaire de mots de passe).
   - Region : **West EU (Paris)** (ou la plus proche de toi).
   - **Create new project**, puis attends 1 à 2 minutes.
3. Note **l'identifiant du projet** (Project ref) : c'est la partie `abcdefghijklmnop` de l'adresse `https://supabase.com/dashboard/project/abcdefghijklmnop`.
4. Va dans **Project Settings → API Keys** (ou « API ») et note :
   - **Project URL** : `https://abcdefghijklmnop.supabase.co`
   - la clé **anon / public** (ou « publishable »). Elle est publique, ce n'est pas un secret.
   - ⚠️ Ne mets **jamais** la clé `service_role` / `secret` dans l'app ni sur Vercel.

## 2. Créer les tables (migrations)

**Option simple (copier-coller) :**

1. Supabase → **SQL Editor** → **New query**.
2. Ouvre `supabase\migrations\20261209000001_init.sql` dans le Bloc-notes, copie tout, colle, puis **Run**. Le résultat attendu est « Success. No rows returned ».
3. Recommence avec `supabase\migrations\20261209000002_notifications.sql`.

**Option CLI :**

```powershell
npx supabase login
npx supabase link --project-ref abcdefghijklmnop
npx supabase db push
```
(`link` te demande le mot de passe de la base noté à l'étape 1.)

Vérifie dans **Table Editor** : tu dois voir `blocks`, `micro_actions`, `sessions`, `assessments`, `level_events`, `settings`, `push_subscriptions`, `live_timer` et `notification_log`.

## 3. Régler la connexion par email

1. **Authentication → Sign In / Providers → Email** : vérifie que **Email** est activé. Pour l'instant, laisse « Allow new users to sign up » **activé**.
2. **Authentication → Emails → Magic Link** (modèles d'email) : remplace le contenu par :
   ```html
   <h2>Connexion à Démarre</h2>
   <p>Ton code : <strong style="font-size:24px">{{ .Token }}</strong></p>
   <p>Ou clique ici (dans un navigateur) : <a href="{{ .ConfirmationURL }}">se connecter</a></p>
   ```
   Fais pareil dans le modèle **Confirm signup** (utilisé pour la toute première connexion), puis **Save**.
   > Pourquoi un code ? Sur iPhone, l'app installée et Safari n'ont pas les mêmes cookies. Un lien ouvert depuis Mail te connecte dans Safari, pas dans l'app. Avec le code, tu le tapes directement dans l'app.
3. **Authentication → URL Configuration** : tu rempliras **Site URL** avec ton adresse Vercel à l'étape 7.

## 4. Créer les clés et secrets

### 4a. Clé API Anthropic
1. https://console.anthropic.com → connecte-toi → **Billing** : ajoute un moyen de paiement ou quelques crédits.
2. **API Keys** → **Create Key** → nom `demarre` → copie la clé `sk-ant-…` (elle ne s'affiche qu'une fois).

### 4b. Clés VAPID (notifications)
```powershell
npx web-push generate-vapid-keys
```
Tu obtiens une **Public Key** et une **Private Key**. Garde les deux.

### 4c. Un secret pour la tâche planifiée
```powershell
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
```
Copie la valeur obtenue : c'est ton `CRON_SECRET`.

### 4d. Enregistrer les secrets dans Supabase
Supabase → **Edge Functions → Secrets** (ou Project Settings → Edge Functions) → ajoute :

| Nom | Valeur |
|---|---|
| `ANTHROPIC_API_KEY` | `sk-ant-…` (4a) |
| `VAPID_PUBLIC_KEY` | la Public Key (4b) |
| `VAPID_PRIVATE_KEY` | la Private Key (4b) |
| `VAPID_SUBJECT` | `mailto:ton@email.com` |
| `CRON_SECRET` | la valeur de 4c |
| `ALLOWED_EMAIL` | ton email : seul cet email pourra utiliser l'IA (protège ta clé) |

(En ligne de commande, c'est équivalent à : `npx supabase secrets set ANTHROPIC_API_KEY=sk-ant-... CRON_SECRET=...`.)

> La clé Anthropic et la clé VAPID **privée** ne vont **que** dans ces secrets Supabase. Jamais dans Vercel, jamais dans le code.

## 5. Déployer les Edge Functions

```powershell
npx supabase login
npx supabase link --project-ref abcdefghijklmnop
npx supabase functions deploy ai --use-api
npx supabase functions deploy push --use-api
npx supabase functions deploy notify-cron --no-verify-jwt --use-api
```
- `--use-api` : le paquet est préparé par Supabase, **pas besoin de Docker**.
- `notify-cron` est appelée par la tâche planifiée avec `CRON_SECRET`, d'où `--no-verify-jwt`.

Vérifie dans **Edge Functions** : `ai`, `push` et `notify-cron` apparaissent.

## 6. Planifier les notifications (pg_cron)

1. Ouvre `supabase\cron.sql` dans le Bloc-notes.
2. Remplace `TON_PROJECT_REF` par ton identifiant de projet et `TON_CRON_SECRET` par la valeur de 4c.
3. Supabase → **SQL Editor** → colle → **Run**.
4. Vérifie avec `select * from cron.job;` : tu dois voir `demarre-notify`, qui tourne chaque minute.
5. Une minute plus tard, `select status_code, content from net._http_response order by created desc limit 3;` doit montrer `200`. Un `403` veut dire que le secret ne correspond pas.

## 7. Déployer l'app sur Vercel

1. Sur GitHub, mets le code sur la branche `main` : ouvre https://github.com/juniorusion/juniorusion → **Pull requests → New** → base `main` ← `claude/demarrer-work-planner-pwa-b54c7c` → **Create** → **Merge**. (Tu peux aussi me demander d'ouvrir la pull request.)
2. https://vercel.com → **Sign up with GitHub** (plan Hobby, gratuit).
3. **Add New… → Project** → importe `juniorusion/juniorusion`.
4. **Root Directory** → **Edit** → choisis `demarre`. Le framework détecté est **Vite**.
5. **Environment Variables** : ajoute
   | Nom | Valeur |
   |---|---|
   | `VITE_SUPABASE_URL` | `https://abcdefghijklmnop.supabase.co` |
   | `VITE_SUPABASE_ANON_KEY` | la clé anon / publishable |
   | `VITE_VAPID_PUBLIC_KEY` | la Public Key VAPID (4b) |
6. **Deploy**. À la fin, note ton adresse, par exemple `https://demarre-xxxx.vercel.app`.
   (Pour une adresse plus jolie : Settings → Domains → renomme en `demarre-tonnom.vercel.app`.)
7. Retourne dans Supabase → **Authentication → URL Configuration** :
   - **Site URL** : ton adresse Vercel
   - **Redirect URLs** : ajoute `https://demarre-xxxx.vercel.app/**`

> Plus tard, si tu changes des variables Vercel, fais **Deployments → ⋯ → Redeploy** pour qu'elles soient prises en compte.

### (Optionnel) Lancer l'app sur ton PC
```powershell
copy .env.example .env.local    # puis remplis les 3 valeurs dans .env.local
npm run dev
```
Ouvre http://localhost:5173. Sans `.env.local`, l'app fonctionne en mode local, sans sauvegarde ni IA.

## 8. Installer sur l'iPhone

1. Ouvre ton adresse Vercel dans **Safari**. Ça ne marche pas depuis Chrome sur iPhone.
2. Touche **Partager** (le carré avec une flèche vers le haut) → fais défiler → **Sur l'écran d'accueil** → **Ajouter**.
3. Ouvre **Démarre depuis l'icône** sur l'écran d'accueil : l'app s'affiche en plein écran, sans barre Safari.
4. **Réglages → Sauvegarde** : tape ton email → **Recevoir le lien / code** → tape le **code à 6 chiffres** reçu par email → **Valider**.
5. **Seulement toi** : maintenant que ton compte existe, va dans Supabase → **Authentication → Sign In / Providers → Email** et **désactive « Allow new users to sign up »**. Personne d'autre ne pourra créer de compte.

## 9. Activer les notifications (iOS 16.4+)

Les notifications web ne marchent sur iPhone **que depuis l'app ajoutée à l'écran d'accueil**.

1. Ouvre Démarre **depuis l'icône**.
2. **Réglages → Notifications → Activer les notifications** → **Autoriser**.
3. Touche **Tester** : une notification doit arriver en quelques secondes.
4. Si rien n'arrive, vérifie dans **Réglages iPhone → Notifications → Démarre** qu'elles sont autorisées (bannières + sons), que le mode **Concentration** ne les bloque pas, et que tu es bien connecté dans l'app.

Tu recevras : le début de chaque bloc, la fin de chaque session, la fin de chaque pause, et un rappel si tu n'as rien démarré 15 min après ton premier bloc. Le fuseau horaire utilisé est celui de Réglages.

## 10. Temps d'écran : bloquer TikTok pendant le travail

(Aussi expliqué dans l'app : **Réglages → Bloquer TikTok**.)

1. **Réglages iPhone → Temps d'écran** → active-le si besoin.
2. **Temps d'arrêt** → active **Programmé** → règle les horaires sur tes heures de travail (la page TikTok de l'app te les donne, par exemple 07:00 → 22:30). « Personnaliser les jours » si tu ne travailles pas le week-end.
3. Active **Bloquer pendant le temps d'arrêt**.
4. **Temps d'écran → Toujours autorisé** : vérifie que **TikTok n'y est pas**. Ajoute **Safari** pour que Démarre reste accessible.
5. Recommandé : **Utiliser un code Temps d'écran** choisi par quelqu'un d'autre. Sinon, « Ignorer la limite » est trop facile.

## 11. Raccourcis : TikTok ouvre Démarre

1. Dans l'app Démarre : **Réglages → Bloquer TikTok** → **Copier** l'adresse `https://…/?from=tiktok`.
2. App **Raccourcis** → onglet **Automatisation** → **+** (ou « Nouvelle automatisation »).
3. **App** → **Choisir** → coche **TikTok** → **OK**. Garde **Est ouverte** coché.
4. Coche **Exécuter immédiatement** (et désactive « Avertir lors de l'exécution ») → **Suivant**.
5. **Nouvelle automatisation vide** → **Ajouter une action** → cherche **Ouvrir les URL** → colle l'adresse → **OK**.
6. Teste : ouvre TikTok. Démarre s'ouvre sur « C'est l'heure de… » avec ton statut **TikTok mérité / pas encore**.

> iOS ouvre cette adresse dans **Safari**, pas dans l'icône de l'app. Connecte-toi donc **aussi une fois dans Safari** (Réglages → Sauvegarde, avec le lien ou le code) : l'écran TikTok y affichera ta vraie routine et tes heures du jour.

---

## Dépannage

| Problème | Solution |
|---|---|
| « L'IA a besoin de Supabase » / « Connecte-toi » | Vérifie les variables Vercel et redéploie, puis connecte-toi dans Réglages. |
| L'IA répond « Utilisateur non autorisé » | `ALLOWED_EMAIL` ne correspond pas à l'email de connexion. |
| « Clé Anthropic invalide » | Corrige le secret `ANTHROPIC_API_KEY`, puis redéploie `ai`. |
| Pas de notifications | App ouverte depuis l'icône ? « Tester » marche ? Regarde `select * from net._http_response order by created desc limit 5;` et les **Logs** de `notify-cron` dans Supabase. |
| Pas d'email de connexion | L'envoi d'emails gratuit de Supabase est limité à quelques emails par heure : attends un peu et regarde les spams. |
| L'app ne se met pas à jour sur l'iPhone | Ferme-la complètement (balaye vers le haut) puis rouvre-la, deux fois si besoin. |
| Données différentes entre Safari et l'app | Connecte-toi avec le même email des deux côtés : la synchro fait le reste. |

## Structure du projet

```
demarre/
├─ src/                  app React (écrans dans src/screens, logique dans src/lib)
│  └─ sw.ts              service worker : cache hors ligne + notifications
├─ public/               icônes + manifest
├─ supabase/
│  ├─ migrations/        tables + sécurité (RLS)
│  ├─ functions/ai       appels à Claude (clé côté serveur)
│  ├─ functions/push     notification de test
│  ├─ functions/notify-cron  notifications planifiées
│  └─ cron.sql           planification pg_cron (à coller une fois)
├─ DECISIONS.md          les choix faits et pourquoi
└─ SETUP.md              ce fichier
```
