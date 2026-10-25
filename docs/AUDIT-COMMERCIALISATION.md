# Audit technique et légal — préparation à la commercialisation

*Audit réalisé le 21 octobre 2026 par lecture du code (pas de test d'intrusion).
Les points juridiques sont à faire valider par un avocat ou un DPO.*

**En bref** : le code est solide pour **un seul restaurant**, mais pas prêt à être vendu à
d'autres. Quatre blocages : application mono-établissement, authentification trop faible
pour un usage pro, conservation des plannings non conforme au Code du travail, et aucun
cadre RGPD ou contractuel.

Les cases `[ ]` servent de suivi : cochez-les au fur et à mesure.

---

## ✅ Points forts déjà en place

- Codes PIN hachés (scrypt + sel) et comparaison résistante aux attaques temporelles.
- Cookie de session signé (HMAC), échéance signée, `httpOnly`, `secure` en production, `sameSite=lax`.
- Clé Supabase uniquement côté serveur (`server-only`).
- RLS activé sur toutes les tables, sans règle publique : aucune lecture directe depuis Internet.
- Chaque action serveur vérifie le rôle (admin / salarié) ; un salarié ne modifie que ses
  propres indisponibilités et congés.
- Blocage de 15 min après 5 codes PIN erronés.
- En-têtes de sécurité (`X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`),
  en-tête `X-Powered-By` retiré.
- Peu de données personnelles (prénom, heures) et un seul cookie technique : pas de bandeau
  cookies nécessaire.

---

## 🔴 Critique — bloquant pour vendre

### 1. Multi-établissements (multi-tenant)

Aujourd'hui `ADMIN_PASSWORD`, la table `settings` et les postes (`salle` / `plancha` / `wrap`,
écrits en dur dans `src/lib/types.ts`) valent pour un seul restaurant.

- [ ] Table `organizations` (établissements) et colonne `organization_id` sur chaque table.
- [ ] Règles RLS Supabase isolant chaque client. Aujourd'hui toute l'autorisation repose sur
      le code applicatif (clé `service_role`) : un seul oubli exposerait les données de tous.
- [ ] Postes et compétences paramétrables par établissement.
- [ ] Gestion de plusieurs restaurants pour un même gérant.

### 2. Comptes et authentification

- [x] Limite d'essais sur le mot de passe gérant : 5 erreurs par adresse IP (20 au total)
      bloquent 15 minutes (migration 010).
- [ ] **Mot de passe admin unique et partagé**, sans limite d'essais (`loginAdmin` dans
      `src/actions/auth.ts`) → comptes nominatifs (email + mot de passe robuste ou passkey),
      double authentification pour les gérants, réinitialisation par email.
- [x] **Secret de session de repli** : sans `SESSION_SECRET`, `src/lib/auth.ts` utilise
      `ADMIN_PASSWORD` puis la valeur fixe `"omax-dev-secret"` → un oubli de configuration
      permet de fabriquer un cookie admin. En production, refuser de démarrer sans secret.
- [ ] **Sessions de 30 jours non révocables** — *en partie fait : le compte est revérifié à
      chaque page (désactivé ou contrat terminé = déconnecté) et changer le mot de passe gérant
      déconnecte les sessions gérant ; reste à stocker les sessions en base.* : un salarié désactivé ou supprimé garde
      l'accès jusqu'à 30 jours (`is_active` n'est pas revérifié dans `getSession`) ; la
      déconnexion efface le cookie mais un cookie volé reste valable → sessions stockées en
      base, plus courtes, révocables.
- [ ] **Liste des prénoms publique** sur `/connexion` : données personnelles visibles par
      toute personne connaissant l'adresse → adresse ou code propre à chaque établissement,
      ou enregistrement de l'appareil.
- [ ] Code PIN de 4 chiffres (10 000 combinaisons) : acceptable avec le blocage, mais
      envisager 6 chiffres.

### 3. Conservation des plannings (Code du travail)

Par défaut les plannings sont purgés après 31 jours (minimum réglable : 7 jours).

- Les documents de décompte du temps de travail doivent être tenus à disposition de
  l'inspection du travail pendant **1 an** (art. D3171-16).
- Les rappels de salaire se prescrivent par **3 ans** (art. L3245-1) : en cas de litige
  prud'homal, le client n'aurait plus de preuve.

- [x] Conserver au moins 1 an (minimum imposé dans le code et par la migration 010).
- [ ] Idéalement 3 ans en archive.
- [x] Dates de début et de fin de contrat : au lendemain de la fin, le salarié perd l'accès et
      disparaît des plannings suivants, son historique restant conservé.
- [ ] À la suppression d'un salarié, anonymiser plutôt qu'effacer (aujourd'hui suppression
      en cascade des horaires).

---

## 🟠 Important

### Sécurité technique

- [x] Page `/diagnostic` publique : révèle l'état de la configuration et le nom des tables →
      la réserver à l'admin.
- [ ] Ajouter une politique de sécurité du contenu (CSP avec nonces) et HSTS.
- [x] `npm audit` : 4 vulnérabilités (3 élevées, dont `sharp`) → `npm audit fix`.
      Reste une faille dans le `postcss` embarqué par Next.js (sert seulement à compiler nos
      propres styles à la publication) : elle demande de passer à Next.js 16.
- [ ] Dependabot ou Renovate, et passage à Next.js 16.
- [ ] Intégration continue (GitHub Actions) : typecheck, lint, tests et audit à chaque push.
- [ ] Validation des formulaires par schéma (ex. Zod) au lieu de la lecture manuelle.
- [ ] Migrations versionnées et appliquées automatiquement (CLI Supabase) au lieu du
      copier-coller SQL. Certaines fonctions ont un repli moins sûr si une migration manque
      (ex. `adjustStock` sans la migration 005 : stock mal calculé si deux validations
      simultanées).
- [ ] Hébergement : offre Supabase payante (pas de mise en veille), sauvegardes avec
      restauration à un instant donné, testées régulièrement, base en UE.
- [ ] Supervision des erreurs (ex. Sentry) et des disponibilités.
- [ ] Procédure de violation de données : notification CNIL sous 72 h (art. 33 RGPD).
- [ ] Renommer les restes de l'ancien nom (`omax` dans `package.json`, cookie `omax_session`).

### RGPD — vous serez sous-traitant de chaque restaurant

- [ ] Contrat de sous-traitance (art. 28) avec chaque client, listant vos propres
      sous-traitants (Supabase, hébergeur, Resend) et la localisation des données.
- [ ] Politique de confidentialité / notice d'information des salariés (art. 13).
- [ ] Modèle de registre des traitements à fournir aux clients (art. 30).
- [ ] Champs « motif » libres (indisponibilités, congés) : risque de données de santé
      (art. 9) → mention « ne pas indiquer de motif médical » ou liste fermée de motifs.
- [ ] Traçabilité nominative des mouvements de stock = dispositif permettant de contrôler
      l'activité : le client doit informer les salariés (L1222-4) et consulter le CSE s'il
      en a un (L2312-38). Le prévoir dans la documentation client.
- [ ] Durées de conservation définies et appliquées pour chaque type de données
      (mouvements de stock, indisponibilités, incidents…).
- [ ] Export des données d'un salarié (droit d'accès et portabilité).
- [ ] Ne jamais ajouter d'outil de mesure d'audience sans consentement (art. 82 loi
      Informatique et Libertés).

### Droit du travail dans le produit

Le générateur de planning ne vérifie pas :

- [ ] 11 h de repos quotidien (L3131-1) ;
- [ ] 35 h de repos hebdomadaire consécutives (L3132-2) ;
- [ ] durées maximales journalière et hebdomadaire (règles particulières de la convention HCR) ;
- [ ] pause de 20 min après 6 h de travail ;
- [ ] délai de prévenance des temps partiels ;
- [ ] règles propres aux salariés mineurs.

- [ ] Au minimum des alertes à l'écran, et une clause dans les conditions générales :
      l'outil aide à construire le planning, l'employeur reste responsable.
- [ ] Le compteur repose sur les heures **prévues**, pas **réalisées**. Le décompte légal
      exige les heures réelles (D3171-8) → relevé des heures réalisées (émargement), bon
      argument commercial.

---

## 🟡 Pour un produit commercial

### Juridique et administratif

- [ ] Mentions légales (LCEN).
- [ ] Conditions générales B2B : responsabilité plafonnée, engagement de disponibilité
      (SLA), réversibilité des données.
- [ ] Assurance responsabilité civile professionnelle.
- [ ] Vérification INPI du nom commercial et dépôt de marque.
- [ ] Data Act européen (applicable depuis septembre 2025) : export complet des données et
      changement de prestataire facilité.
- [ ] Facturation électronique : réception obligatoire pour toutes les entreprises dès
      septembre 2026, émission pour les PME en septembre 2027 → plateforme agréée.

### Produit

- [ ] Inscription et accueil des nouveaux clients.
- [ ] Abonnement et paiement (ex. Stripe).
- [ ] Notifications par email ou push (planning publié, congé validé…).
- [ ] Tests de bout en bout (Playwright).
- [ ] Application installable sur l'écran d'accueil (PWA).
- [ ] Accessibilité (RGAA) : non obligatoire en B2B pour une petite structure, mais appréciée.

---

## Ordre conseillé

1. **Corrections rapides** (sans impact pour les utilisateurs actuels) :
   - [x] secret de session obligatoire en production ;
   - [x] limite d'essais sur le mot de passe admin ;
   - [x] `/diagnostic` réservé à l'admin ;
   - [x] vérification du compte (actif, contrat en cours) à chaque requête ;
   - [x] `npm audit fix` ;
   - [x] conservation des plannings ≥ 1 an.
2. **Multi-établissements** isolés par RLS, comptes nominatifs, sessions révocables.
3. **Cadre RGPD et contractuel**, sauvegardes, supervision, intégration continue.
4. **Alertes droit du travail** et relevé des heures réalisées.
