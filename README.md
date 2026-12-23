# GoResto

Plateforme complète de découverte, réservation de tables, commande par QR code, point de vente (POS), affichage cuisine (KDS) et fidélisation pour les restaurants en Algérie.

---

## Table des matières

- [Fonctionnalités principales](#fonctionnalités-principales)
- [Stack technique](#stack-technique)
- [Architecture du projet](#architecture-du-projet)
- [Prérequis](#prérequis)
- [Installation et démarrage](#installation-et-démarrage)
- [Variables d'environnement](#variables-denvironnement)
- [Base de données & Seed](#base-de-données--seed)
- [Scripts disponibles](#scripts-disponibles)
- [Sécurité & Tests](#sécurité--tests)
- [Déploiement](#déploiement)

---

## Fonctionnalités principales

### Espace Client & Découverte (`/`, `/restaurants`, `/decouvrir`)
- **Annuaire géographique** : Recherche et filtrage des restaurants par wilaya (`/restaurants/[wilayaSlug]`) et commune, gamme de prix, cuisine et disponibilité.
- **Fiches restaurants** (`/restaurant/[slug]`) : Menu interactif, photos (couverture, galerie, menu), horaires d'ouverture, avis vérifiés et formulaire de réservation en ligne.
- **Réservation & Suivi** (`/reservation/[referenceCode]`) : Confirmation instantanée, gestion des statuts, score de fiabilité client et widget intégrable (`/embed/[restaurantSlug]`).
- **Commande à table par QR Code** (`/t/[qrToken]`) et **À emporter** (`/r/[restaurantId]`) : Consultation du menu en direct, ajout au panier, suggestions d'upsell et suivi de préparation.
- **Compte client** (`/account`) : Historique des réservations, profil, passeport gastronomique, listes personnalisées et programme de fidélité **GoPoints** (`/account/loyalty`, paliers Bronze / Argent / Or).

### Espace Pro / Restaurateur (`/pro`)
- **Tableau de bord & Cockpit** (`/pro`, `/pro/roi`) : Indicateurs de performance, taux d'occupation, analytics et coût matière (*food cost*).
- **Gestion des réservations** (`/pro/reservations`) : Calendrier, liste d'attente (*waitlist*), réservations en ligne, walk-in et téléphone, gestion des no-shows.
- **Plan de salle & Tables** (`/pro/tables`) : Statuts en direct (`FREE`, `OCCUPIED`, `RESERVED`, `DIRTY_CLEANING`), sessions de table et génération de QR codes.
- **POS (Point de Vente)** (`/pro/pos`) : Prise de commande serveur, gestion des remises, paiements multiples (`CASH`, `CIB`, `EDAHABIA`, `GOPOINTS`, `QR_CODE`, etc.), partage d'addition (*split payment*) et tickets thermiques.
- **KDS (Kitchen Display System)** (`/pro/kds`) : Écran cuisine par station de préparation (`HOT_KITCHEN`, `COLD_KITCHEN`, `BAR`, `PASTRY`, `GRILL`) avec suivi des plats (`QUEUED` → `COOKING` → `READY` → `SERVED`).
- **Menu & Import IA** (`/pro/menu`) : Gestion des catégories et plats, import de menu et transcription assistée par photo (Gemini Vision / OpenAI Vision).
- **Finances, CRM & Marketing** (`/pro/finances`, `/pro/promotions`) : Clôture de caisse journalière, campagnes de réactivation client, créneaux promotionnels et gestion d'équipe (`/pro/team`) avec rôles granulaires (`OWNER`, `MANAGER`, `SERVER`, `WAITER`, `KITCHEN`, `CASHIER`, `STAFF`).
- **Onboarding partenaire** (`/pro/onboarding`, `/devenir-partenaire`).

### Espace Administration (`/admin`)
- **Validation KYB & Modération** (`/admin/restaurants`, `/admin/reviews`) : Approbation des restaurants (`PENDING_REVIEW` → `ACTIVE`), modération des avis.
- **Support & Signalements** (`/admin/reports`, `/admin/users`, `/admin/activity`) : Gestion des litiges, comptes utilisateurs, journaux d'audit.
- **Suivi des bugs & Auto-fix** (`/admin/bugs`, `/api/bug-reports`) : Collecte des rapports de bugs et workflow GitHub Actions associé (`.github/workflows/ai-bug-fix.yml`, `scripts/ai-autofix-agent.ts`).

---

## Stack technique

| Couche | Technologies |
| --- | --- |
| **Framework** | [Next.js 16](https://nextjs.org/) (App Router, React 19, TypeScript 5) |
| **Style & UI** | [Tailwind CSS 4](https://tailwindcss.com/), [Lucide React](https://lucide.dev/), `clsx`, `tailwind-merge` |
| **Base de données** | PostgreSQL (Supabase) + [Prisma ORM 5](https://www.prisma.io/) |
| **Authentification** | [NextAuth v5](https://authjs.dev/) (`next-auth@beta`, `@auth/prisma-adapter`, `bcryptjs`) |
| **Validation & Utilitaires** | [Zod 4](https://zod.dev/), `date-fns`, `date-fns-tz`, `nanoid`, `qrcode.react` |
| **IA (optionnel)** | Gemini Vision / OpenAI Vision (transcription photo de menu) |
| **Tests & Lint** | `tsx --test` (Node test runner), ESLint 9 (`eslint-config-next`) |

---

## Architecture du projet

```text
goresto/
├── prisma/
│   ├── schema.prisma          # Modèles PostgreSQL (Users, Restaurants, POS, KDS, Réservations, Fidélité…)
│   ├── seed.ts                # Jeu de données complet (wilayas, communes, restaurants, menus, utilisateurs…)
│   └── seed-live-tables.ts    # Seed ciblé pour les tables et sessions en direct
├── public/                    # Assets statiques, images, manifeste PWA et service worker
├── scripts/
│   └── ai-autofix-agent.ts    # Agent d'automatisation de correctifs
├── src/
│   ├── app/                   # Routes App Router (public, /pro, /admin, /account, /api, /embed, /t, /r)
│   ├── components/            # Composants UI réutilisables (admin, brand, dashboard, pro, public…)
│   ├── hooks/                 # Hooks React personnalisés
│   ├── lib/                   # Utilitaires (auth, prisma, sécurité, reçus thermiques, WhatsApp, tickets…)
│   ├── modules/               # Logique métier et Server Actions par domaine :
│   │   ├── admin/             # Actions d'administration & modération
│   │   ├── ai/                # Modules IA
│   │   ├── analytics/         # Calculs food cost & indicateurs
│   │   ├── audit/             # Journalisation d'audit
│   │   ├── auth/              # Inscription, connexion & onboarding partenaire
│   │   ├── crm/               # CRM & réactivation clients
│   │   ├── gamification/      # Passeport & récompenses
│   │   ├── gopoints/          # Programme de fidélité GoPoints
│   │   ├── inventory/         # Gestion de stock
│   │   ├── pos/               # Caisse, calculs, split payment, sessions de table
│   │   ├── pro/               # Cockpit, KDS, menus, horaires, promos, équipe, paramètres
│   │   ├── public/            # Requêtes publiques
│   │   ├── qr/                # Commande QR à table, à emporter & upsell
│   │   ├── reports/           # Signalements & litiges
│   │   ├── reservations/      # Disponibilités, moteur de réservation, fiabilité
│   │   └── reviews/           # Avis clients
│   ├── proxy.ts               # Proxy / middleware applicatif
│   └── types/                 # Déclarations TypeScript (ex. next-auth.d.ts)
├── .env.example               # Exemple de configuration d'environnement
├── next.config.ts             # Configuration Next.js & en-têtes de sécurité
├── package.json               # Dépendances et scripts npm
└── tsconfig.json              # Configuration TypeScript
```

---

## Prérequis

- **Node.js** 20+ (recommandé : LTS)
- **npm** ou **pnpm**
- Une base de données **PostgreSQL** (ex. Supabase avec URL poolée et URL directe)

---

## Installation et démarrage

1. **Installer les dépendances**

```bash
npm install
# ou
pnpm install
```

2. **Configurer les variables d'environnement**

```bash
cp .env.example .env.local
```

Renseignez ensuite vos clés dans `.env.local` (et `.env` si nécessaire pour la CLI Prisma).

3. **Générer le client Prisma et appliquer le schéma**

```bash
npx prisma generate
npx prisma db push
```

4. **Peupler la base de données (seed)**

```bash
npx prisma db seed
```

5. **Lancer le serveur de développement**

```bash
npm run dev
```

L'application est accessible sur [http://localhost:3000](http://localhost:3000).

---

## Variables d'environnement

Référez-vous au fichier [`.env.example`](.env.example) :

| Variable | Description | Obligatoire |
| --- | --- | --- |
| `DATABASE_URL` | Chaîne de connexion PostgreSQL (pooler transactionnel, port `6543` sur Supabase avec `?pgbouncer=true`) | Oui |
| `DIRECT_URL` | Chaîne de connexion directe PostgreSQL pour les migrations Prisma (port `5432`) | Oui |
| `AUTH_SECRET` | Secret NextAuth v5 (`openssl rand -base64 32`) | Oui |
| `AUTH_URL` | URL canonique de l'application (ex. `http://localhost:3000`) | Oui |
| `NEXT_PUBLIC_APP_URL` | URL publique exposée côté client | Oui |
| `GEMINI_API_KEY` | Clé API Gemini pour la transcription photo de menus | Non |
| `OPENAI_API_KEY` | Clé API OpenAI pour la transcription photo de menus | Non |

> **Important :** Ne commitez jamais vos fichiers `.env` / `.env.local` contenant des secrets ou mots de passe de base de données.

---

## Base de données & Seed

- Schéma principal : [`prisma/schema.prisma`](prisma/schema.prisma)
- Seed complet : [`prisma/seed.ts`](prisma/seed.ts) (`npx prisma db seed`)
- Seed tables en direct : [`prisma/seed-live-tables.ts`](prisma/seed-live-tables.ts) (`npx tsx prisma/seed-live-tables.ts`)

Pour inspecter vos données visuellement :

```bash
npx prisma studio
```

---

## Scripts disponibles

| Commande | Description |
| --- | --- |
| `npm run dev` | Démarre le serveur Next.js en mode développement |
| `npm run build` | Compile l'application pour la production |
| `npm run start` | Démarre le serveur de production |
| `npm run lint` | Exécute ESLint sur le projet |
| `npm run test` | Lance la suite de tests unitaires (`tsx --test "src/**/__tests__/*.test.ts"`) |

---

## Sécurité & Tests

- **En-têtes HTTP de sécurité** configurés dans [`next.config.ts`](next.config.ts) via `SECURITY_HEADERS` (`src/lib/security-headers.ts`).
- **Validation des entrées** avec Zod sur les modules critiques (POS, réservations, authentification, etc.).
- **Tests unitaires** disponibles dans `src/lib/__tests__/` et `src/modules/**/__tests__/`, exécutables avec `npm run test`.

---

## Déploiement

L'application est conçue pour un déploiement Next.js standard (ex. **Vercel**) connecté à une base **PostgreSQL / Supabase** :

1. Configurez toutes les variables d'environnement requises sur votre plateforme d'hébergement.
2. Exécutez les migrations/push Prisma lors du déploiement (`npx prisma generate && npx prisma db push`).
3. Lancez `npm run build` puis `npm run start`.
