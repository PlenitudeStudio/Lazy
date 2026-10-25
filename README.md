# Lazy Suzy — Plannings & Stocks

Application web de gestion des **plannings** et des **stocks** d'un établissement de
restauration. Elle s'ouvre dans n'importe quel navigateur (téléphone, tablette,
ordinateur), sans rien installer.

- **Accès administrateur** (mot de passe unique) : tout modifier — personnel, horaires,
  produits, fournisseurs, génération et publication des plannings.
- **Accès salarié** (prénom + code à 4 chiffres) : déclarer ses indisponibilités, demander
  des congés payés, consulter le planning et faire le suivi quotidien du stock.

---

## 1. Ce que fait l'application

### Planning

- Génération automatique de la semaine à partir des horaires d'ouverture, des besoins par
  poste (salle / plancha / wrap), des compétences, des contrats (15, 25, 35, 39 h…), des
  indisponibilités et des congés validés.
- Une ligne par salarié (prénom + heures de contrat), une colonne par jour et une dernière
  colonne **+/−** : les heures planifiées de la semaine affichée moins celles du contrat.
- **Compteur d'heures** : à la publication d'une semaine, l'écart de chaque salarié est
  mémorisé définitivement et les semaines s'additionnent au fil des plannings (le planning
  n'affiche que le +/− de la semaine, le total est dans Admin → Personnel). Repasser une semaine en brouillon la
  ressort du compteur ; la republier ou la corriger réécrit simplement sa ligne, jamais
  deux fois. Le point de départ se saisit dans *Admin → Personnel → Compteur de départ*,
  où le total à ce jour est aussi rappelé.
- **Modification manuelle** de n'importe quelle case : la fenêtre se referme dès
  l'enregistrement et la case retouchée est marquée ✎. Une nouvelle génération repart
  d'une feuille blanche, sauf si l'option « Garder les cases modifiées à la main » est
  cochée avant de générer.
- **Dupliquer sur la semaine suivante** : la semaine affichée est recopiée telle quelle sur
  celle d'après, les horaires décalés de sept jours. Le bouton n'apparaît que si la semaine
  affichée contient des horaires.
- **Publication** : tant qu'une semaine n'est pas publiée, les salariés ne la voient pas.
  Une fois publiée, l'application prépare le message à envoyer à l'équipe (WhatsApp ou
  copier-coller), avec le lien direct vers la semaine.
- Ouverture assurée par un binôme **salle + plancha**, fermeture également à deux : les
  personnes en plus quittent le service plus tôt, de façon décalée (30 min d'écart).
- Arrivée anticipée paramétrable par jour (9h30 le mercredi pour la livraison).
- Jours de repos habituels par salarié, avec une case à cocher pour en tenir compte ou non.
- Impression / export PDF via le bouton **Imprimer / PDF**.
- **Dates de contrat** (*Admin → Personnel → Modifier*) : au lendemain de la date de fin, le
  salarié ne peut plus se connecter et n'apparaît plus sur les plannings suivants ; sa fiche
  passe dans « Anciens salariés » avec son historique. Une semaine où le contrat commence ou
  se termine compte les heures de contrat au prorata des jours couverts.
- Les plannings sont conservés **1 an minimum** (durée allongeable, obligation du Code du travail) puis supprimés
  automatiquement.

### Stocks

- Base de produits avec fournisseur, catégorie, unité de suivi (kg, L, pièce…) et
  conditionnement d'achat (ex. carton de 6 kg).
- **Réception** de marchandise et **sortie** quotidienne en deux clics, en unité ou en
  carton, avec historique horodaté et nominatif des mouvements.
- **Seuil** par produit : « quantité minimale nécessaire entre deux livraisons ».
- **Liste de commande** (Stock → Commandes) : tous les produits dont le stock est égal ou
  inférieur au seuil s'affichent automatiquement, regroupés par fournisseur (un badge signale
  les fournisseurs dont c'est le jour de commande, et un filtre permet de n'afficher qu'eux).
  Chaque produit affiche son stock et son seuil, avec la date de livraison attendue. Liste
  imprimable ou exportable en PDF.
- **Inventaire** (Stock → Inventaire) : saisie des quantités réellement comptées, avec
  l'écart affiché en direct et un récapitulatif à la validation. Les produits laissés vides
  ne sont pas modifiés, et chaque écart est tracé au nom de la personne connectée.
- **Catégories** gérées depuis Admin → Produits : liste déroulante sur les fiches, ajout
  d'une catégorie à la volée, renommage répercuté sur toutes les fiches, et détection des
  doublons d'écriture (« Boissons », « boisson », « BOISSONS ») avec regroupement en un clic.

### To Do List

- **Admin → Recettes** : les recettes du restaurant, avec la quantité de chaque produit
  consommée à une réalisation (ex. sauce barbecue = 3 base barbecue + 0,1 L Jack Daniel's
  + 0,035 L extrait de café).
- **To Do List → Préparer une journée** : n'importe quel salarié coche les recettes à faire
  (par défaut pour le lendemain) avec leur nombre de fois, **et les produits à remonter de
  la réserve** avec leur quantité, puis valide. Une journée peut ne comporter qu'une
  remontée de cave, sans recette. La liste reste ouverte toute la journée : une recette
  déjà réalisée ou un produit déjà remonté s'affiche en vert (« déjà remonté : 6 pièce »)
  et sa case reste libre — la recocher en redemande, sans effacer ce qui a été fait.
- **To Do List → Remontée de cave** : la liste de ce qui doit monter de la réserve. On coche
  ce qui est monté, on valide, et les quantités sont retirées du stock (mouvement tracé
  « Remontée de cave »). Ce qui est validé disparaît de la liste. La liste se modifie et se supprime comme celle des recettes.
- **To Do List → Production à réaliser** : la cuisine coche ce qui a été fait et valide ;
  les ingrédients sont alors retirés du stock, multipliés par le nombre de réalisations,
  et chaque mouvement est tracé au nom de la personne connectée. Ce qui est validé
  disparaît de la liste.
- Le bouton **Modifier la liste** permet, tant qu'une recette n'a pas été réalisée, de
  changer son nombre de fois, de la retirer, d'en ajouter d'autres ou de supprimer toute
  la journée. Ce qui a déjà été réalisé n'est jamais modifiable.
- Si un ingrédient manque, la production est quand même enregistrée (elle a bien eu lieu) :
  le stock descend à zéro et l'écart est signalé pour être recalé par un inventaire.
- Les journées de production sont conservées deux mois.

### Procédures

- **Procédures → Recettes** : pour chaque recette, les ingrédients et la marche à suivre,
  regroupées par catégorie. La réalisation se rédige dans Admin → Recettes.
- **Procédures → Cuisine** : ouverture matin, fermeture après-midi, ouverture après-midi,
  service, fermeture.
- **Procédures → Service** : ouverture matin, fermeture après-midi, ouverture soir,
  fermeture soir.
- L'administrateur rédige chaque section (bouton **Rédiger** puis **Modifier**) et peut
  ajouter ses propres sections ; l'équipe consulte, sans rien pouvoir modifier.
- Chaque section indique qui l'a mise à jour et quand.

### Indisponibilités et congés

- Chaque salarié déclare ses indisponibilités (journée ou service) et demande ses congés.
- **Récapitulatif des 4 prochaines semaines** avec le statut de chaque demande : le salarié
  suit les siennes, l'administrateur voit celles de toute l'équipe.
- Les congés ne bloquent le planning qu'une fois validés par l'administrateur.

### Surveillance technique

- Toute erreur rencontrée par l'application est enregistrée dans **Admin → Incidents**,
  regroupée par type et comptée.
- **Alerte par email** dès qu'un nouveau type d'incident apparaît, si les variables
  `RESEND_API_KEY` et `ALERT_EMAIL` sont renseignées (compte gratuit sur resend.com,
  au plus une alerte par heure et par type).

---

## 2. Mise en ligne (30 minutes, gratuit)

L'application a besoin de deux comptes gratuits : **Supabase** (la base de données SQL) et
**Vercel** (l'hébergement). Aucune carte bancaire n'est demandée.

### Étape 1 — Créer la base de données

1. Aller sur [supabase.com](https://supabase.com) → **Start your project** → se connecter
   avec GitHub ou une adresse email.
2. **New project** : donnez-lui un nom (par exemple `omax`), choisissez une région
   européenne (`Central EU (Frankfurt)`), et **notez le mot de passe** de la base.
3. Une fois le projet créé (2 minutes), ouvrir **SQL Editor** dans le menu de gauche →
   **New query**.
4. Copier **tout** le contenu du fichier [`supabase/schema.sql`](supabase/schema.sql) de ce
   dépôt, le coller dans l'éditeur, puis cliquer sur **Run**. Le message `Success` confirme
   que les tables sont créées (horaires et besoins de la semaine déjà pré-remplis).

### Étape 2 — Récupérer les clés

Dans Supabase : **Project Settings** (roue dentée) → **API**. Deux informations à garder
sous la main :

| Information | Où la trouver |
| --- | --- |
| `SUPABASE_URL` | champ **Project URL** (`https://xxxx.supabase.co`), ou *Settings → Data API* |
| `SUPABASE_SERVICE_ROLE_KEY` | la **clé secrète** : *Settings → API Keys* → section **Secret keys** → `sb_secret_…` (sur les anciens projets : `service_role`) |

⚠️ La clé `service_role` est une clé d'administration : elle ne doit jamais être publiée
ailleurs que dans les variables d'environnement de l'hébergeur.

### Étape 3 — Déployer l'application

1. Aller sur [vercel.com](https://vercel.com) → **Sign up** avec le compte GitHub qui
   héberge ce dépôt.
2. **Add New… → Project** → importer le dépôt `OMAX`.
3. Avant de cliquer sur **Deploy**, ouvrir **Environment Variables** et ajouter :

   | Nom | Valeur |
   | --- | --- |
   | `SUPABASE_URL` | l'URL notée à l'étape 2 |
   | `SUPABASE_SERVICE_ROLE_KEY` | la clé `service_role` |
   | `ADMIN_PASSWORD` | le mot de passe administrateur de votre choix |
   | `SESSION_SECRET` | une longue suite de caractères au hasard (30 signes minimum) |

   Variables facultatives : `RESEND_API_KEY` et `ALERT_EMAIL` pour les alertes par email en
   cas d'incident technique, et `APP_TIMEZONE` si l'établissement n'est pas en `Europe/Paris`
   (les serveurs fonctionnent en UTC : c'est ce réglage qui détermine quel jour est
   « aujourd'hui » pour la cuisine).

4. **Deploy**. Au bout de 2 minutes, Vercel affiche l'adresse de l'application, du type
   `https://omax.vercel.app`. C'est cette adresse à partager avec l'équipe : elle
   fonctionne sur tous les navigateurs.

💡 Sur téléphone, ouvrir l'adresse puis « Ajouter à l'écran d'accueil » : l'application
s'ouvre alors comme une application classique.

### Étape 4 — Premiers réglages

1. Se connecter sur l'onglet **Administrateur** avec le mot de passe choisi.
2. **Admin → Personnel** : ajouter chaque salarié (prénom, heures de contrat, compétences,
   jours de repos habituels) et lui attribuer un **code à 4 chiffres**.
3. **Admin → Horaires & besoins** : les horaires décrits ci-dessous sont déjà en place,
   modifiez-les si besoin.
4. **Admin → Fournisseurs** puis **Admin → Produits** : créer les fournisseurs (avec leurs
   jours de commande et de livraison) puis les produits et leurs seuils.
5. **Planning → Générer le planning**, ajuster les cases à la main si nécessaire, puis
   **Publier**.

---

## 3. Horaires et besoins livrés par défaut

| Jour | Midi | Soir |
| --- | --- | --- |
| Lundi → jeudi | 10h00–14h30 — salle + plancha | 17h45–22h30 — salle + plancha + wrap |
| Mercredi | idem, avec une arrivée à 9h30 pour la livraison | idem |
| Vendredi | 10h00–14h30 — salle + plancha | 17h45–23h30 — salle + plancha + wrap |
| Samedi | 10h00–15h00 — salle + plancha + wrap | 17h45–23h30 — salle + plancha + wrap |
| Dimanche | 10h00–14h30 — salle + plancha | 17h45–22h30 — salle + plancha |

Tout est modifiable dans **Admin → Horaires & besoins**.

## 4. Règles appliquées par le générateur

Modifiables dans **Admin → Réglages** :

- 2 jours de repos minimum par semaine, regroupés si possible ;
- 6 jours travaillés consécutifs au maximum ;
- coupures (midi + soir le même jour) autorisées, avec un plafond hebdomadaire ;
- durée minimale d'un service : 3 h ;
- 4 personnes maximum par service ;
- repos de 11 h entre deux journées : **option désactivée par défaut** (à activer si vous
  souhaitez interdire une fermeture à 23h30 suivie d'une ouverture à 10h) ;
- conservation des plannings : 1 an (minimum légal).

Le générateur répartit d'abord les jours de repos (pour ne pas épuiser l'effectif en début
de semaine), pourvoit les postes en commençant par les plus difficiles à couvrir, rééquilibre
ensuite les heures entre les salariés en dépassement et ceux en dessous de leur contrat, puis
ajuste les heures d'arrivée et de départ. **Seules les personnes formées à l'ouverture
commencent à l'heure d'ouverture** : les autres arrivent une demi-heure plus tard, sauf
s'il faut absolument quelqu'un sur leur poste pour tenir le binôme salle + plancha. Si un
poste reste vacant, il tente un dernier échange à l'intérieur du service (la personne formée bascule sur le poste manquant, son
poste d'origine passe à quelqu'un d'autre).

S'il reste des postes sans personne, le message affiché après la génération les nomme
(« samedi soir — wrap »). Le tableau montre ensuite exactement qui travaille quand :
les cases vides se corrigent à la main en cliquant dessus.

---

## 5. Développement local

```bash
npm install
cp .env.example .env.local   # puis renseigner les 4 variables
npm run dev                  # http://localhost:3000
npm test                     # tests de l'algorithme de planning et des commandes
npm run build                # vérification de la compilation
```

## 6. Sécurité et données

- Toutes les lectures et écritures passent par le serveur : la clé Supabase n'est jamais
  exposée au navigateur.
- Le RLS (Row Level Security) est activé sur toutes les tables, sans politique publique :
  la base n'est pas accessible directement depuis l'extérieur.
- Les codes PIN sont stockés hachés (scrypt), jamais en clair, et le compte est bloqué
  15 minutes après 5 codes erronés (migration 005).
- Les mouvements de stock passent par une fonction SQL qui verrouille la ligne : deux
  personnes qui saisissent en même temps ne peuvent pas s'écraser l'une l'autre.
- La session est un cookie signé, valable 30 jours.
- Pour changer le mot de passe administrateur : modifier `ADMIN_PASSWORD` dans les
  variables d'environnement Vercel, puis redéployer.

---

## 7. Mises à jour de la base

Les évolutions qui ajoutent des tables sont livrées dans `supabase/migrations/`. Pour les
appliquer : ouvrir le **SQL Editor** de Supabase, coller le contenu du fichier, **Run**.
Ces scripts sont relançables sans risque.

| Fichier | Ce qu'il apporte |
| --- | --- |
| `002_incidents.sql` | journal des incidents techniques (Admin → Incidents) |
| `003_production.sql` | recettes et production (Admin → Production, onglet Production) |
| `004_categories.sql` | liste des catégories de produits (Admin → Produits) |
| `005_fiabilite.sql` | mise à jour atomique du stock et blocage après 5 codes erronés |
| `006_procedures.sql` | procédures cuisine et service, réalisation des recettes |
| `007_remontee_cave.sql` | remontée de cave (To Do List → Remontée de cave) |
| `008_compteur_heures.sql` | compteur d'heures cumulé d'une semaine sur l'autre |
| `009_reprogrammer_journee.sql` | refaire dans la journée une recette ou une remontée déjà faite |
| `010_contrats_securite.sql` | dates de contrat des salariés, blocage après 5 mots de passe gérant erronés, plannings conservés 1 an minimum |

## 8. Dépannage

**L'application affiche « Configuration à terminer »**
Cet écran liste désormais l'état de chaque variable (✅ / ❌) : il indique précisément
celle qui manque. Ajoutez-la dans Vercel (*Settings → Environment Variables*), puis
republiez en **décochant « Use existing Build Cache »** : *Deployments* → ⋯ → **Redeploy**.

**Vercel affiche « No Production Deployment »**
Aucune publication n'a encore été créée. Elle se déclenche automatiquement à chaque
modification envoyée sur la branche de production (indiquée sur cette même page), ou
manuellement depuis *Deployments* → **Redeploy**.

**« Réglages introuvables » ou « Base de données injoignable »**
Le script `supabase/schema.sql` n'a pas été exécuté, ou les clés Supabase ne correspondent
pas au bon projet. Relancez le script dans le *SQL Editor* de Supabase (il peut être
exécuté plusieurs fois sans risque), puis vérifiez l'URL et la clé `service_role`.

**Un salarié ne peut pas se connecter**
Son code PIN n'a pas été défini : *Admin → Personnel → Modifier*, saisissez 4 chiffres et
enregistrez. La mention « code à définir » signale les comptes concernés.

**Le planning laisse des postes vides**
Le message affiché après la génération nomme les postes concernés. Les causes habituelles :
compétence manquante dans l'équipe (à cocher dans *Admin → Personnel*), congés,
indisponibilités, ou contraintes de repos trop strictes (modifiables dans *Admin →
Réglages*). La case se remplit aussi à la main en cliquant dessus.

---

Audit technique et légal en vue de la commercialisation : [docs/AUDIT-COMMERCIALISATION.md](docs/AUDIT-COMMERCIALISATION.md).
