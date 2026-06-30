# Loto Prisma V1.2

Application PWA indépendante pour générer des grilles :

- EuroMillions : 5 numéros de 1 à 50 + 2 étoiles de 1 à 12
- Loto : 5 numéros de 1 à 49 + 1 numéro Chance de 1 à 10
- Crescendo : 10 numéros de 1 à 25 + lettre automatique parmi S, A, M, E, D, I
- Amigo : 7 numéros de 1 à 28

## Nouveautés V1.2

- Ajout de Crescendo
- Ajout d’Amigo
- Onglets jeu plus complets
- Options Crescendo : Journée ou horaire 13h à 19h, 1 à 3 samedis
- Options Amigo : mise indicative 2 €, 4 €, 6 €, 8 € et 1 ou 2 tirages
- Historique local
- Boutons Copier et WhatsApp
- PWA installable avec service worker
- Route Vercel `/api/latest-result.js` pour centraliser les liens de vérification officiels

## Déploiement Vercel

1. Importer le dossier dans GitHub.
2. Connecter le dépôt à Vercel.
3. Framework Preset : Other.
4. Build command : laisser vide.
5. Output directory : laisser vide ou `.`.
6. Déployer.

## Important

Loto Prisma est un outil de génération et d’organisation personnelle. Il ne vend aucun ticket et ne garantit aucun gain. Les résultats et règlements officiels doivent toujours être vérifiés sur FDJ.
