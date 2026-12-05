# Comptes, impression et promotions de la caisse

Les comptes techniques « Caisse matin » et « Caisse soir » utilisent le rôle `cashier` et la colonne `caisse_shift`. Un compte unique existe par shift. Ils ne sont pas membres du planning ou de la liste des employés. Ils peuvent ouvrir la caisse et le CRM ; les tables SOP sont protégées par une politique restrictive. Les fonctions d’import et de gestion restent réservées aux rôles existants autorisés.

La connexion caisse affiche les comptes caisse ; les autres connexions les masquent. Leurs paniers, tickets et opérations de fidélité restent séparés par identifiant sur chaque appareil. Chaque nouveau ticket conserve le nom du compte qui l’a créé. Ce découpage ne constitue pas un verrouillage horaire : le compte matin n’est pas limité à certaines heures.

Un administrateur connecté à `/caisse` trouve « Comptes caisse » dans les commandes de session. Il peut définir un PIN, activer/désactiver les comptes et les créer s’ils n’existent pas. Les PIN des comptes caisse ne sont pas conservés en clair dans `profiles` ni dans le stockage local. Les opérations utilisent l’Edge Function `manage-team-user`, qui vérifie le compte administrateur actif côté serveur.

La fonction initiale `setup-caisse-accounts` est désactivée (HTTP 410, JWT requis). Aucun identifiant ou PIN n’est livré dans le dépôt.

## Impression

Depuis un ticket validé ou rouvert dans l’historique, choisir 58 ou 80 mm puis « Imprimer le ticket ». Le navigateur ouvre sa boîte d’impression ; sélectionner l’imprimante USB installée sur le poste, le papier et les marges adaptés. L’application imprime uniquement le ticket ouvert, et ne marque pas l’impression comme réussie si la boîte est annulée. Les styles d’impression ne s’appliquent qu’en présence du ticket.

L’USB direct depuis une tablette dépend de son système, du modèle et du pilote/service d’impression disponible. Cette version ne transmet pas de commandes ESC/POS, n’imprime pas silencieusement et ne configure pas le matériel. L’impression est aussi utilisable en PDF ou hors connexion quand la caisse a été préparée sur l’appareil.

Le document porte « TICKET DE TEST · NON FISCAL ». La caisse reste une simulation, sans paiement réel ni écriture de vente importée.

## Codes promo gérés dans le SOP

Les managers et administrateurs gèrent les codes dans `/codes-promo` : code unique, libellé, type (pourcentage ou montant DT), valeur, famille ou ticket complet, activation et dates facultatives. Les dates sont inclusives en heure de Tunisie. Un nouveau code est désactivé tant que le responsable ne choisit pas de l’activer.

La caisse ne permet plus de saisir une remise libre : elle sélectionne un code de la liste et l’applique. Le code et ses conditions sont conservés dans le ticket, son impression et l’historique. Une seule remise à la fois, sans dépasser les produits concernés. Les points sont calculés sur le total net.

En ligne, le code est revérifié avant la validation du ticket. S’il a été modifié, désactivé ou a expiré, la caisse bloque cette validation et demande une nouvelle sélection ou le retrait du code. Fermer le paiement pendant cette vérification annule la validation.

Hors connexion, seules les conditions enregistrées sur l’appareil sont disponibles. La liste indique sa date de chargement ; les dates de validité sont contrôlées localement. Une désactivation effectuée dans le SOP ne peut être connue de la caisse tant qu’elle reste hors connexion. Aucun quota ou nombre maximal d’utilisations n’est géré dans cette version.

Les anciens tickets avec une remise libre restent imprimables. Pour modifier et revalider une ancienne commande, retirer la remise libre ou choisir un code géré dans le SOP. Aucun code commercial n’a été créé automatiquement.
