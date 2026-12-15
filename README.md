# FFCAM Formations

[![Keyway Secrets](https://www.keyway.sh/badge.svg?repo=ffcam-aura/ffcam-formations)](https://www.keyway.sh/vaults/ffcam-aura/ffcam-formations)
![Vercel Deploy](https://deploy-badge.vercel.app/vercel/ffcam-formations)
![License](https://img.shields.io/badge/license-MIT-blue)

Application web pour afficher et filtrer les formations du FFCAM (Fédération Française des Clubs Alpins et de Montagne). Cet outil a été construit par des développeurs bénévoles du Comité Régional Auvergne Rhone-Alpes.

**Production** : [https://formations.ffcam-aura.fr](https://formations.ffcam-aura.fr)

## Fonctionnalités

- **Affichage des formations** : Visualisez les formations avec les détails (lieu, discipline, tarifs, dates, places disponibles)
- **Filtrage avancé** : Filtrez par lieu, discipline, dates et disponibilités
- **Notifications par email** : Recevez des alertes pour les nouvelles formations de vos disciplines favorites
- **Protection des emails** : Les adresses email des contacts sont masquées (contre la collecte automatique)
- **Synchronisation automatique** : Mise à jour quotidienne des formations depuis le site FFCAM

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              SOURCES DE DONNÉES                              │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│    ┌──────────────────┐         ┌──────────────────┐                       │
│    │   Site FFCAM     │         │      Clerk       │                       │
│    │ (formations.html)│         │ (Authentification)│                       │
│    └────────┬─────────┘         └────────┬─────────┘                       │
│             │                            │                                  │
└─────────────┼────────────────────────────┼──────────────────────────────────┘
              │                            │
              ▼                            ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              NEXT.JS APPLICATION                             │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                         CRON JOBS (Vercel)                          │   │
│  │  ┌─────────────────────┐    ┌──────────────────────────────────┐   │   │
│  │  │ /api/sync (4h UTC)  │    │ /api/notifications/send (6h UTC)│   │   │
│  │  │                     │    │                                  │   │   │
│  │  │  • Lit page FFCAM   │    │  • Trouve nouvelles formations  │   │   │
│  │  │  • Garde-fou volume │    │  • Match préférences users      │   │   │
│  │  │  • Upsert DB        │    │  • Envoie emails                │   │   │
│  │  │  • Ping healthcheck │    │  • Ping healthcheck email       │   │   │
│  │  └─────────────────────┘    └──────────────────────────────────┘   │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                            API ROUTES                                │   │
│  │  ┌──────────────────┐  ┌────────────────┐  ┌────────────────────┐   │   │
│  │  │ GET /formations  │  │ GET/POST /users│  │ GET /sync/last     │   │   │
│  │  │ (rate limited)   │  │ (auth Clerk)   │  │                    │   │   │
│  │  └──────────────────┘  └────────────────┘  └────────────────────┘   │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                          SERVICES                                    │   │
│  │  ┌────────────────┐ ┌─────────────────┐ ┌────────────────────────┐  │   │
│  │  │ SyncService    │ │ FormationService│ │ NotificationService    │  │   │
│  │  │ • synchronize  │ │ • upsert        │ │ • notifyBatchFormations│  │   │
│  │  │ • pingHealth   │ │ • getRecent     │ │ • matchPreferences     │  │   │
│  │  │ • sendReport   │ │ • getAll        │ │                        │  │   │
│  │  └────────────────┘ └─────────────────┘ └────────────────────────┘  │   │
│  │  ┌────────────────┐ ┌─────────────────┐                              │   │
│  │  │ EmailService   │ │ UserService     │                              │   │
│  │  │ • sendEmail    │ │ • getPreferences│                              │   │
│  │  │ (via SMTP)     │ │ • updatePrefs   │                              │   │
│  │  └────────────────┘ └─────────────────┘                              │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                         REPOSITORIES                                 │   │
│  │  ┌──────────────────────┐  ┌──────────────────┐                     │   │
│  │  │ FormationRepository  │  │ UserRepository   │                     │   │
│  │  │ • upsertFormations   │  │ • findPreferences│                     │   │
│  │  │ • findAll            │  │ • upsertPrefs    │                     │   │
│  │  │ • findRecent         │  │ • findUsersToNotify│                   │   │
│  │  └──────────────────────┘  └──────────────────┘                     │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
└──────────────────────────────────┬──────────────────────────────────────────┘
                                   │
                                   ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                           INFRASTRUCTURE                                     │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌──────────────────┐  ┌──────────────────┐  ┌────────────────────────┐    │
│  │   PostgreSQL     │  │     Brevo        │  │    Healthchecks.io     │    │
│  │   (Neon DB)      │  │   (SMTP Email)   │  │    (Monitoring)        │    │
│  │                  │  │                  │  │                        │    │
│  │ • formations     │  │ • Notifications  │  │ • Ping sync status     │    │
│  │ • disciplines    │  │ • Error reports  │  │ • Email delivery check │    │
│  │ • user_prefs     │  │ • Healthchecks   │  │ • Dead man's switch    │    │
│  │ • lieux          │  │                  │  │                        │    │
│  └──────────────────┘  └──────────────────┘  └────────────────────────┘    │
│                                                                             │
│  ┌──────────────────┐  ┌──────────────────┐                                │
│  │     Sentry       │  │  Vercel Analytics │                               │
│  │   (Errors)       │  │   (Usage stats)   │                               │
│  └──────────────────┘  └──────────────────┘                                │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Technologies

| Catégorie | Technologies |
|-----------|-------------|
| **Framework** | Next.js 16, React 19, TypeScript |
| **Base de données** | PostgreSQL (Neon) + Prisma ORM |
| **Authentification** | Clerk |
| **UI** | Tailwind CSS, Radix UI |
| **Email** | Nodemailer + Brevo SMTP |
| **Monitoring** | Sentry, Healthchecks.io, Vercel Analytics |
| **Secrets** | [Keyway](https://keyway.sh) |
| **Tests** | Vitest, React Testing Library |

## Monitoring & Alerting

L'application utilise plusieurs systèmes de monitoring :

### Healthchecks.io (Dead Man's Switch)

- **Sync healthcheck** : Ping quotidien après synchronisation
  - ✅ Succès : formations synchronisées
  - ⚠️ Partiel : formations en erreur ou écartées (référence illisible) → email d'alerte
  - ❌ Échec : erreur critique ou sync interrompu par le garde-fou → email + ping /fail, `/api/sync` répond 500

### Garde-fou de la synchronisation

Avant toute écriture en base, `SyncService.synchronize` vérifie ce qu'il a récupéré :

- une formation dont la référence ne suit pas le format FFCAM (`isValidReference`, `lib/regions.ts`) est écartée et listée dans l'email de compte rendu ;
- le sync est interrompu, sans rien modifier, si la page ne contient aucune formation valide, ou moins de la moitié des formations vues au sync précédent (page de maintenance, page tronquée, structure modifiée).

Un sync interrompu laisse les données de la veille en place et prévient le mainteneur (email d'erreur et ping `/fail`). Si la baisse est réelle et attendue, relancer le sync ne suffit pas : il faut ajuster le seuil `MIN_SHARE_OF_PREVIOUS_SYNC` dans `services/formation/sync.service.ts`.

- **Email healthcheck** : Email quotidien pour vérifier la délivrabilité
  - Envoyé à une adresse `@hc-ping.com` qui attend un email régulier

### Sentry

- Capture automatique des erreurs frontend et backend
- Monitoring des performances
- Source maps pour debug en production

### Alertes Email

| Événement | Destinataire | Contenu |
|-----------|--------------|---------|
| Erreur critique sync | Admin | Message d'erreur (dont sync interrompu par le garde-fou) |
| Erreurs partielles sync | Admin | Formations en échec et formations écartées |
| Nouvelle formation | Utilisateurs | Formations matchant leurs préférences |

## Variables d'Environnement

Les secrets de ce projet sont gérés via [Keyway](https://keyway.sh), qui synchronise automatiquement les variables d'environnement avec Vercel. Cela permet de :
- Centraliser la gestion des secrets pour toute l'équipe
- Versionner les changements de configuration
- Éviter de partager des `.env` par Slack ou email

Les variables serveur sont validées au démarrage par `env.ts` : une variable obligatoire absente ou invalide fait échouer l'application.

```bash
# Base de données (obligatoires). connect_timeout=15 est ajouté à POSTGRES_URL
# s'il n'y figure pas (réveil de Neon, voir lib/prisma.ts).
POSTGRES_URL="postgresql://..."              # connexion poolée, utilisée par l'application
POSTGRES_URL_NON_POOLING="postgresql://..."  # connexion directe, utilisée par prisma migrate

# Email SMTP, Brevo en production (obligatoires)
SMTP_HOST="smtp-relay.brevo.com"
SMTP_PORT="587"
SMTP_USER="..."
SMTP_PASSWORD="..."
EMAIL_FROM="noreply@xxxxx"
EMAIL_SENDER_NAME="FFCAM Formations"
SYNC_NOTIFICATION_EMAIL="admin@xxxxx"        # reçoit les comptes rendus de sync

# Sécurité CRON (optionnelle dans env.ts, indispensable en production :
# sans elle, /api/sync et /api/notifications/send répondent 401).
# 32 caractères au moins, par exemple : openssl rand -hex 32
CRON_SECRET="..."

# Monitoring (optionnelles)
HEALTHCHECK_SYNC_URL="https://hc-ping.com/your-uuid"
HEALTHCHECK_NOTIFICATIONS_EMAIL="your-uuid@hc-ping.com"

# Authentification Clerk (lues par le SDK Clerk)
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_..."
CLERK_SECRET_KEY="sk_..."

# URL publique du site, pour les liens des emails (production uniquement)
NEXT_PUBLIC_APP_URL="https://formations.ffcam-aura.fr"
```

Variables posées par l'outillage, à ne pas définir à la main :
- `VERCEL_ENV` : posée par Vercel (`development` par défaut en local).
- `SENTRY_AUTH_TOKEN` : envoi des source maps à Sentry pendant le build Vercel.
- `SKIP_ENV_VALIDATION=1` : désactive la validation de `env.ts` pour builder sans secrets (CI).

## Développement

### Prérequis

- Node.js 24 (`nvm use` lit `.nvmrc`)
- pnpm
- PostgreSQL (ou Docker)

### Installation

```bash
# Cloner le projet
git clone git@github.com:ffcam-aura/ffcam-formations.git
cd ffcam-formations

# Installer les dépendances
pnpm install

# Configurer les variables d'environnement : créer .env.local avec les
# variables listées plus haut (POSTGRES_URL et POSTGRES_URL_NON_POOLING
# pointent toutes deux sur la base locale)

# Lancer la base de données (optionnel, si Docker)
docker run --name ffcam-postgres \
  -e POSTGRES_DB=ffcam_formations \
  -e POSTGRES_USER=ffcam_user \
  -e POSTGRES_PASSWORD=ffcam_password \
  -p 5432:5432 \
  -d postgres:15-alpine

# Appliquer les migrations
pnpm prisma migrate dev

# Lancer le serveur de développement
pnpm dev
```

### Commandes utiles

```bash
pnpm dev           # Serveur de développement
pnpm build         # Build production
pnpm test          # Tests unitaires
pnpm test:watch    # Tests en mode watch
pnpm test:coverage # Couverture de tests
pnpm lint          # Linting
pnpm prisma studio # Interface graphique DB
```

### Tests et CI

Les tests (Vitest et React Testing Library) tournent sans base ni réseau : Prisma, SMTP et la page FFCAM sont simulés.

Sur chaque pull request, la CI GitHub (`.github/workflows/ci.yml`) lance `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm test` puis `pnpm build`. Husky lance aussi des vérifications locales avant commit et push (voir `.husky/`).

## API

### Endpoints publics

| Endpoint | Description | Rate Limit |
|----------|-------------|------------|
| `GET /api/formations` | Liste des formations | 60 req/min |
| `GET /api/sync/last` | Date dernière sync | - |

### Endpoints protégés (CRON)

```bash
# Synchronisation manuelle (répond 500 si le sync échoue ou est interrompu)
curl -X GET "https://formations.ffcam-aura.fr/api/sync" \
  -H "Authorization: Bearer YOUR_CRON_SECRET"

# Envoi notifications
curl -X GET "https://formations.ffcam-aura.fr/api/notifications/send" \
  -H "Authorization: Bearer YOUR_CRON_SECRET"
```

### Endpoints utilisateur (Auth Clerk)

| Endpoint | Méthode | Description |
|----------|---------|-------------|
| `/api/users` | GET | Récupérer préférences |
| `/api/users` | POST | Mettre à jour préférences |

**Corps de la requête POST :**
```json
{
  "disciplines": ["Alpinisme", "Escalade"],
  "regions": ["84", "93"],
  "niveaux": ["initiateur-1-formation"]
}
```

`regions` (codes des comités organisateurs, `lib/regions.ts`) et `niveaux` (`lib/niveaux.ts`) sont optionnels : un tableau vide signifie « tous », un champ absent conserve la valeur enregistrée.

## Déploiement

| Élément | Hébergement |
|---------|-------------|
| Application et crons | Vercel |
| Base de données | PostgreSQL sur Neon |
| Emails | Brevo (SMTP) |
| Secrets | Keyway, synchronisé avec Vercel |

Le déploiement en production se fait uniquement par merge sur `main` : Vercel déploie alors automatiquement. Il n'y a pas de déploiement manuel.

Chaque pull request reçoit une preview Vercel, branchée sur la branche Neon `preview` (sans données personnelles) avec un SMTP neutralisé. `CRON_SECRET` n'y est pas défini : les crons y répondent 401.

### Migrations de base de données

Les migrations Prisma (`prisma/migrations`) ne sont pas appliquées par le déploiement. Pour un changement de schéma :

1. `pnpm prisma migrate dev --name nom_de_la_migration` en local ;
2. appliquer la migration sur la base de production Neon (`pnpm prisma migrate deploy` avec les URL de production) avant ou avec le merge, sinon le code déployé interroge des colonnes absentes ;
3. l'appliquer aussi sur la branche Neon `preview` si une preview en dépend (son rôle applicatif n'a pas les droits de modifier le schéma).

`prisma/migrations` est la seule référence du schéma.

### CRON Jobs (Vercel)

Configurés dans `vercel.json` :

| Job | Schedule | Description |
|-----|----------|-------------|
| `/api/sync` | 4h UTC | Synchronisation FFCAM |
| `/api/notifications/send` | 6h UTC | Envoi notifications |

## Contribuer

1. Forkez ce dépôt
2. Créez une branche (`git checkout -b feature/amazing-feature`)
3. Committez vos modifications (`git commit -m 'Add amazing feature'`)
4. Poussez vers la branche (`git push origin feature/amazing-feature`)
5. Ouvrez une Pull Request

## License

Ce projet est sous licence [MIT License](./LICENSE).
