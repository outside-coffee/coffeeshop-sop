# Carte client Outside

La page publique `/ma-carte#JETON` affiche les points de test à jour et un QR code d’identification en caisse. Le client peut télécharger une image PNG utilisable hors connexion. Aucun compte employé n’est nécessaire. Le CRM crée/remplace le lien personnel ; sa rotation invalide immédiatement l’ancien lien.

Le jeton de 256 bits reste dans le fragment URL : il n’apparaît pas dans la requête de navigation ou les journaux de routage. Seul son SHA-256 est stocké. L’Edge Function reçoit le jeton en POST et ne renvoie ni téléphone, ni liste d’achats. Ne pas publier ces liens personnels. Le QR de la carte contient uniquement son code OUT-… ; le QR de partage du CRM contient le lien privé, destiné au client concerné.

La fonction `customer-wallet` utilise une authentification par ce jeton, avec `verify_jwt=false`. La clé service reste dans les variables serveur Supabase ; elle n’est jamais renvoyée au navigateur. Les tables CRM, tickets et liens sont protégées par RLS. Les réponses clients utilisent `Cache-Control: no-store`.

## Apple Wallet

Prérequis humains : compte Apple Developer, Pass Type ID, certificat de signature associé et clé privée, certificat intermédiaire WWDR. Aucune inscription ou dépense n’est engagée par le code.

Configurer les secrets de l’Edge Function, exclusivement côté serveur :

- `APPLE_WALLET_PASS_TYPE_ID`
- `APPLE_WALLET_TEAM_ID`
- `APPLE_WALLET_SIGNER_CERT` (PEM)
- `APPLE_WALLET_SIGNER_KEY` (PEM)
- `APPLE_WALLET_WWDR` (PEM)
- `APPLE_WALLET_KEY_PASSPHRASE` (si nécessaire)
- `APPLE_WALLET_ICON_BASE64` (PNG du symbole Outside)

Le serveur signe un vrai `.pkpass` avec passkit-generator 3.7.0. Les certificats doivent correspondre aux identifiants. Renouveler les certificats avant expiration. Valider le pass sur un iPhone réel avant d’annoncer sa disponibilité.

## Google Wallet

Prérequis humains : compte émetteur Google Wallet, service account autorisé en développeur, classe Loyalty précréée avec la marque Outside. En mode démonstration, utiliser uniquement les comptes test autorisés ; demander l’accès à la publication avant diffusion générale.

Configurer les secrets serveur :

- `GOOGLE_WALLET_ISSUER_ID`
- `GOOGLE_WALLET_CLASS_ID` (identifiant complet `issuer.classe`)
- `GOOGLE_WALLET_SERVICE_EMAIL`
- `GOOGLE_WALLET_PRIVATE_KEY` (PEM PKCS8 du service account)
- `WALLET_PUBLIC_ORIGIN` (origine HTTPS exacte du site client)

Le serveur crée un JWT RS256 à durée courte, avec un objet stable par code de carte. L’intégration utilise jose 6.3.0. Valider l’ajout avec un compte test avant diffusion. Les labels de boutons sont fonctionnels ; vérifier les visuels officiels et règles de marque au passage en production.

## Périmètre et vérification

Le téléchargement Apple/Google reste indisponible tant que ses secrets manquent. La présence des secrets n’atteste pas leur validité : les essais matériels et les validations émetteur restent nécessaires.

Les passes natifs et l’image servent à identifier la carte. Les points sont affichés à jour sur la page web après actualisation et synchronisation des tickets. Cette version ne met pas en œuvre les notifications Apple, les mises à jour des objets Google ou la consommation de récompenses. Elle ne contient pas de solde rechargeable.

Tests : `node --test scripts/customer-wallet.test.mjs`, `CI=true npm test -- --watchAll=false`, `CI=true npm run build`.
