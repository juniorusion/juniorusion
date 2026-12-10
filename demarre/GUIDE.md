# GUIDE PAS À PAS : mettre Démarre en ligne et sur ton iPhone

Ce guide ne demande **aucune installation sur ton PC** : tout se fait dans le navigateur (Chrome ou Edge sur Windows), puis sur l'iPhone.
Durée : environ 45 minutes. Suis les étapes **dans l'ordre**.

> 💡 **Si tu te fais aider par Claude dans une autre conversation**, colle-lui ceci :
> « Guide-moi étape par étape, une étape à la fois, avec le fichier `demarre/GUIDE.md` du dépôt https://github.com/juniorusion/juniorusion. Attends que je dise "fait" avant de passer à la suite. Je suis sur Windows et j'ai un iPhone. »
> Puis colle-lui le contenu de ce fichier.

---

## 📝 Avant de commencer : ton « carnet »

Ouvre le **Bloc-notes** de Windows (touche Windows → tape « Bloc-notes » → Entrée). Tout au long du guide, tu y noteras ces valeurs :

```
PROJECT_REF        =
PROJECT_URL        =
ANON_KEY           =
VAPID_PUBLIC_KEY   =
VAPID_PRIVATE_KEY  =
CRON_SECRET        =
ADRESSE_VERCEL     =
```

⚠️ `VAPID_PRIVATE_KEY`, `CRON_SECRET` et ta clé Anthropic sont **secrets** : ne les envoie à personne, et pas non plus dans un chat.

Pour copier le contenu d'un fichier du projet, on fera toujours la même chose :
1. ouvrir le lien GitHub du fichier ;
2. cliquer le bouton **Raw** (en haut à droite du code) ;
3. **Ctrl+A** (tout sélectionner) puis **Ctrl+C** (copier).

---

## ÉTAPE 1 : créer le projet Supabase (5 min)

1. Va sur **https://supabase.com** → clique **Start your project**.
2. Clique **Continue with GitHub** et accepte.
3. S'il te demande de créer une **organisation** : nom `perso`, type **Personal**, plan **Free** → **Create organization**.
4. Clique **New project** et remplis :
   - **Project name** : `demarre`
   - **Database Password** : clique **Generate a password**, puis **Copy** et colle-le dans ton carnet (on ne s'en servira presque pas, mais garde-le).
   - **Region** : **West EU (Paris)**
5. Clique **Create new project**, puis attends 1 à 2 minutes que l'écran indique que le projet est prêt.
6. Regarde l'adresse de la page : `https://supabase.com/dashboard/project/abcdefghijklmnop`
   → la suite de 20 lettres (`abcdefghijklmnop…`) est ton **PROJECT_REF**. Note-la.

✅ **Résultat attendu** : tu es sur la page d'accueil du projet « demarre ».

---

## ÉTAPE 2 : récupérer l'adresse et la clé publique (2 min)

1. Dans le menu de gauche, en bas : **⚙ Project Settings**.
2. Clique **Data API** (ou **API**). Copie **Project URL** (`https://xxxx.supabase.co`) dans ton carnet → **PROJECT_URL**.
3. Clique **API Keys**. Copie la clé **anon public** (longue, commence par `eyJ…`), ou à défaut la clé **Publishable** (commence par `sb_publishable_…`) → **ANON_KEY**.
   - ❌ Ne copie **pas** la clé `service_role` / `secret`.

---

## ÉTAPE 3 : créer les tables (2 min)

1. Ouvre : https://github.com/juniorusion/juniorusion/blob/main/demarre/supabase/dashboard/1_tables.sql → **Raw** → **Ctrl+A**, **Ctrl+C**.
2. Dans Supabase, menu de gauche : **SQL Editor** (icône `>_`).
3. Clique **+ New query** (ou « New SQL snippet »), clique dans la zone de texte, puis **Ctrl+V**.
4. Clique **Run** (en bas à droite) ou fais **Ctrl+Entrée**.
5. Si une fenêtre parle d'« opérations destructrices » ou de « RLS », clique **Run this query** / **Confirm**.

✅ **Résultat attendu** : `Success. No rows returned`.
Vérifie dans **Table Editor** (menu de gauche) : tu vois `blocks`, `sessions`, `settings`, `push_subscriptions`, etc.

❗ Si tu vois `already exists` : les tables sont déjà créées, passe à l'étape suivante.

---

## ÉTAPE 4 : régler la connexion par email (3 min)

1. Menu de gauche : **Authentication**.
2. **Sign In / Providers** (ou « Providers ») → **Email** : vérifie que c'est **activé** (Enabled). Laisse « Allow new users to sign up » **activé** pour l'instant → **Save**.
3. **Emails** (ou « Email Templates ») → onglet **Magic Link** :
   - Dans **Body / Message**, efface tout et colle :
     ```html
     <h2>Connexion à Démarre</h2>
     <p>Ton code : <strong style="font-size:24px">{{ .Token }}</strong></p>
     <p>Ou clique ici (dans un navigateur) : <a href="{{ .ConfirmationURL }}">se connecter</a></p>
     ```
   - **Save**.
4. Même chose dans l'onglet **Confirm signup** (même texte) → **Save**.

> Pourquoi un code ? Sur iPhone, l'app installée ne partage pas sa connexion avec Safari. Tu taperas donc le code à 6 chiffres dans l'app.

---

## ÉTAPE 5 : créer la clé Anthropic (3 min)

1. Va sur **https://console.anthropic.com** et crée un compte ou connecte-toi.
2. **Settings → Billing** (ou « Plans & Billing ») : ajoute une carte et achète **5 $ de crédits**. Ça suffit pour des semaines d'usage perso.
3. **Settings → API Keys → Create Key** → nom `demarre` → **Create**.
4. **Copie la clé** (`sk-ant-…`) : elle ne s'affichera **qu'une fois**. Garde-la dans ton carnet pour l'étape 7.

---

## ÉTAPE 6 : générer les clés de notifications (2 min)

1. Dans Chrome ou Edge, sur n'importe quel onglet (par exemple Supabase), appuie sur **F12** → onglet **Console**.
2. Si Chrome affiche un avertissement sur le collage, tape `allow pasting` puis **Entrée**.
3. Colle ce code puis **Entrée** :
   ```js
   (async()=>{const k=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);const b=u=>btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');const pub=b(await crypto.subtle.exportKey('raw',k.publicKey));const d=(await crypto.subtle.exportKey('jwk',k.privateKey)).d;const s=b(crypto.getRandomValues(new Uint8Array(24)));console.log('VAPID_PUBLIC_KEY = '+pub+'\nVAPID_PRIVATE_KEY = '+d+'\nCRON_SECRET = '+s)})()
   ```
4. Trois lignes s'affichent. Copie-les dans ton carnet (**VAPID_PUBLIC_KEY**, **VAPID_PRIVATE_KEY**, **CRON_SECRET**).
5. Ferme la console (**F12**).

> Ce code tourne uniquement dans ton navigateur : il crée des clés au hasard et ne les envoie nulle part.

---

## ÉTAPE 7 : enregistrer les secrets dans Supabase (4 min)

1. Supabase → menu de gauche : **Edge Functions** → **Secrets** (ou Project Settings → Edge Functions → Secrets).
2. Ajoute ces 6 secrets (**Name** / **Value**). Clique **Add another** entre chaque, puis **Save** (ou « Bulk save ») à la fin :

| Name | Value |
|---|---|
| `ANTHROPIC_API_KEY` | ta clé `sk-ant-…` (étape 5) |
| `VAPID_PUBLIC_KEY` | VAPID_PUBLIC_KEY du carnet |
| `VAPID_PRIVATE_KEY` | VAPID_PRIVATE_KEY du carnet |
| `VAPID_SUBJECT` | `mailto:` suivi de ton email, ex. `mailto:moi@gmail.com` |
| `CRON_SECRET` | CRON_SECRET du carnet |
| `ALLOWED_EMAIL` | ton email (le même que pour te connecter à l'app) |

⚠️ Pas d'espace avant ou après les valeurs.

---

## ÉTAPE 8 : déployer les 3 fonctions serveur (6 min)

On va faire 3 fois la même chose.

### 8a. Fonction `ai`
1. Ouvre https://github.com/juniorusion/juniorusion/blob/main/demarre/supabase/dashboard/ai.ts → **Raw** → **Ctrl+A**, **Ctrl+C**.
2. Supabase → **Edge Functions** → **Deploy a new function** → **Via Editor**.
3. En bas à gauche (ou en haut), change le nom de la fonction en **`ai`** (exactement, en minuscules).
4. Dans l'éditeur, **Ctrl+A** pour sélectionner l'exemple, **Suppr**, puis **Ctrl+V**.
5. **Deploy function**. Attends le message de succès (30 s environ).

### 8b. Fonction `push`
Pareil avec https://github.com/juniorusion/juniorusion/blob/main/demarre/supabase/dashboard/push.ts → nom **`push`**.

### 8c. Fonction `notify-cron`
1. Pareil avec https://github.com/juniorusion/juniorusion/blob/main/demarre/supabase/dashboard/notify-cron.ts → nom **`notify-cron`**.
2. Une fois déployée : ouvre la fonction **notify-cron** → onglet **Details** (ou **Settings**) → désactive **Enforce JWT Verification** (« Verify JWT ») → **Save changes**.
   - Cette fonction est protégée par ton `CRON_SECRET` à la place.

✅ **Résultat attendu** : la liste **Edge Functions** montre `ai`, `push` et `notify-cron`.

---

## ÉTAPE 9 : planifier les notifications (3 min)

1. Ouvre https://github.com/juniorusion/juniorusion/blob/main/demarre/supabase/cron.sql → **Raw** → copie tout.
2. Colle-le dans le **Bloc-notes** (pas encore dans Supabase).
3. Dans le Bloc-notes : **Ctrl+H** (Remplacer) :
   - remplace `TON_PROJECT_REF` par ton **PROJECT_REF** → **Remplacer tout** ;
   - remplace `TON_CRON_SECRET` par ton **CRON_SECRET** → **Remplacer tout**.
4. Copie le résultat → Supabase → **SQL Editor** → **+ New query** → colle → **Run**.

✅ **Résultat attendu** : un tableau avec des numéros (les identifiants des tâches).
**Vérification** (1 à 2 min plus tard), dans une nouvelle requête :
```sql
select status_code, content from net._http_response order by created desc limit 3;
```
→ tu dois voir **200** (et `{}`).
❗ Avec **403**, le CRON_SECRET du SQL ne correspond pas au secret de l'étape 7 : refais l'étape 9 avec la bonne valeur.

---

## ÉTAPE 10 : mettre l'app en ligne avec Vercel (6 min)

1. Va sur **https://vercel.com/signup** → **Hobby** (gratuit) → ton nom → **Continue with GitHub** → accepte.
2. **Add New… → Project**.
3. Dans **Import Git Repository**, trouve `juniorusion` → **Import**.
   - Si le dépôt n'apparaît pas : **Adjust GitHub App Permissions** → autorise `juniorusion/juniorusion` → reviens.
4. Écran **Configure Project** :
   - **Project Name** : `demarre`
   - **Root Directory** : clique **Edit** → choisis le dossier **`demarre`** → **Continue**.
   - **Framework Preset** : doit indiquer **Vite**.
   - Ouvre **Environment Variables** et ajoute ces 3 lignes (Key / Value → **Add**) :

| Key | Value |
|---|---|
| `VITE_SUPABASE_URL` | PROJECT_URL du carnet |
| `VITE_SUPABASE_ANON_KEY` | ANON_KEY du carnet |
| `VITE_VAPID_PUBLIC_KEY` | VAPID_PUBLIC_KEY du carnet |

5. Clique **Deploy** et attends environ 1 minute, jusqu'aux confettis 🎉.
6. Clique **Continue to Dashboard**. En haut, sous **Domains**, tu vois ton adresse, ex. `demarre-xxxx.vercel.app` → note-la dans le carnet (**ADRESSE_VERCEL**, avec `https://` devant).

❗ Si tu as oublié une variable : **Settings → Environment Variables** → ajoute-la → **Deployments** → `⋯` sur le dernier → **Redeploy**.

---

## ÉTAPE 11 : dire à Supabase où est ton app (1 min)

1. Supabase → **Authentication** → **URL Configuration**.
2. **Site URL** : colle ton **ADRESSE_VERCEL** (ex. `https://demarre-xxxx.vercel.app`) → **Save**.
3. **Redirect URLs** → **Add URL** → ton adresse suivie de `/**` (ex. `https://demarre-xxxx.vercel.app/**`) → **Save**.

---

## ÉTAPE 12 : installer sur l'iPhone (3 min)

1. Sur l'iPhone, ouvre **Safari** (pas Chrome) et va sur ton **ADRESSE_VERCEL**.
2. Touche **Partager** (le carré avec une flèche vers le haut, en bas de l'écran).
3. Fais défiler → **Sur l'écran d'accueil** → **Ajouter**.
4. Ferme Safari. Ouvre **Démarre depuis l'icône** de l'écran d'accueil : l'app est en plein écran, sans barre d'adresse.

---

## ÉTAPE 13 : te connecter dans l'app (2 min)

1. Dans l'app : onglet **Réglages** → **Sauvegarde**.
2. Tape ton email (le même que `ALLOWED_EMAIL`) → **Recevoir le lien / code**.
3. Ouvre l'email « Connexion à Démarre » (regarde aussi dans les spams) → repère le **code à 6 chiffres**.
4. Reviens dans l'app → tape le code → **Valider**.

✅ **Résultat attendu** : « Connecté : ton@email » et « Synchro à jour ».

### 🔒 Ensuite : réserver l'app à toi seul
Supabase → **Authentication → Sign In / Providers → Email** → désactive **Allow new users to sign up** → **Save**.

---

## ÉTAPE 14 : activer les notifications (1 min)

(iOS 16.4 ou plus récent : Réglages → Général → Informations → Version d'iOS.)

1. Ouvre Démarre **depuis l'icône**.
2. **Réglages** → **Notifications** → **Activer les notifications** → **Autoriser**.
3. Touche **Tester** : une notification « Démarre 🔔 » doit arriver.

❗ Si rien n'arrive :
- **Réglages iPhone → Notifications → Démarre** : autorise les notifications, les sons et les bannières.
- Vérifie qu'aucun mode **Concentration** (lune) n'est actif.
- Vérifie les secrets VAPID de l'étape 7.

---

## ÉTAPE 15 : tester l'IA (1 min)

1. Accueil → si la file est vide, touche **✨ Découper mon objectif en micro-actions**.
2. Des actions apparaissent en quelques secondes. Touche **Trop dur** pour en avoir une plus petite.

❗ Si l'app affiche une erreur :
- « Clé Anthropic invalide » → refais `ANTHROPIC_API_KEY` à l'étape 7.
- « Utilisateur non autorisé » → `ALLOWED_EMAIL` ≠ ton email de connexion.
- « Connecte-toi » → refais l'étape 13.

---

## ÉTAPE 16 : bloquer TikTok pendant le travail (5 min)

### 16a. Temps d'écran
1. **Réglages iPhone → Temps d'écran** → active-le si besoin (**C'est mon iPhone**).
2. **Temps d'arrêt** → active **Programmé** (ou « Temps d'arrêt programmé »).
3. Règle **De** = début de ton premier bloc, **À** = fin de ton dernier bloc. Démarre te les donne : Réglages → Bloquer TikTok.
4. Active **Bloquer pendant le temps d'arrêt**.
5. Reviens → **Toujours autorisé** :
   - si **TikTok** est dans la liste du haut, touche le **−** rouge pour le retirer ;
   - ajoute **Safari** avec le **+** vert (pour que Démarre reste ouvrable).
6. Conseillé : **Utiliser un code Temps d'écran** et fais-le choisir par quelqu'un d'autre.

### 16b. Raccourci « TikTok ouvre Démarre »
1. Dans Démarre : **Réglages → Bloquer TikTok** → **Copier** l'adresse `…/?from=tiktok`.
2. App **Raccourcis** → onglet **Automatisation** (en bas) → **+** (ou « Nouvelle automatisation »).
3. Choisis **App** → **Choisir** → coche **TikTok** → **OK**. Laisse **Est ouverte** coché.
4. Coche **Exécuter immédiatement** (et désactive « Avertir lors de l'exécution ») → **Suivant**.
5. **Nouvelle automatisation vide** → **Ajouter une action** → tape « URL » → choisis **Ouvrir les URL**.
6. Touche le champ **URL** → colle l'adresse → **OK** (en haut à droite).
7. Teste : ouvre TikTok → Démarre s'ouvre (dans Safari) sur « C'est l'heure de… ».
8. Dans ce Safari, va une fois dans **Réglages → Sauvegarde** et connecte-toi avec le code, pour y retrouver ta routine et tes heures.

---

## 🎉 C'est fini

Le matin : ouvre Démarre → une action → **Démarrer la session**.

### Si quelque chose ne marche pas
| Problème | Où regarder |
|---|---|
| Pas d'email de connexion | Spams ; Supabase n'envoie que quelques emails par heure gratuitement : attends 15 min. |
| Pas de notifications planifiées | Étape 9 (vérification `200`) et Supabase → Edge Functions → `notify-cron` → **Logs**. |
| L'app ne se met pas à jour | Ferme-la complètement (balaye vers le haut) et rouvre-la, deux fois si besoin. |
| Erreur IA | Supabase → Edge Functions → `ai` → **Logs**. |
