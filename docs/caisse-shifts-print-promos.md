# Comptes, impression et promotions de la caisse

Les comptes techniques « Caisse matin » et « Caisse soir » utilisent le rôle `cashier` et la colonne `caisse_shift`. Un compte unique existe par shift. Ils ne sont pas membres du planning ou de la liste des employés. Ils peuvent ouvrir la caisse et le CRM ; les tables SOP sont protégées par une politique restrictive. Les fonctions d’import et de gestion restent réservées aux rôles existants autorisés.

La connexion caisse affiche les comptes caisse ; les autres connexions les masquent. Leurs paniers, tickets et opérations de fidélité restent séparés par identifiant sur chaque appareil. Chaque nouveau ticket conserve le nom du compte qui l’a créé. Ce découpage ne constitue pas un verrouillage horaire : le compte matin n’est pas limité à certaines heures.

Un administrateur connecté à `/caisse` trouve « Comptes caisse » dans les commandes de session. Il peut définir un PIN, activer/désactiver les comptes et les créer s’ils n’existent pas. Les PIN des comptes caisse ne sont pas conservés en clair dans `profiles` ni dans le stockage local. Les opérations utilisent l’Edge Function `manage-team-user`, qui vérifie le compte administrateur actif côté serveur.

La fonction initiale `setup-caisse-accounts` est désactivée (HTTP 410, JWT requis). Aucun identifiant ou PIN n’est livré dans le dépôt.

## Impression

Depuis un ticket validé ou rouvert dans l’historique, choisir 58 ou 80 mm puis « Imprimer le ticket ». Le navigateur ouvre sa boîte d’impression ; sélectionner l’imprimante USB installée sur le poste, le papier et les marges adaptés. L’application imprime uniquement le ticket ouvert, et ne marque pas l’impression comme réussie si la boîte est annulée. Les styles d’impression ne s’appliquent qu’en présence du ticket.

L’USB direct depuis une tablette dépend de son système, du modèle et du pilote/service d’impression disponible. Cette version ne transmet pas de commandes ESC/POS, n’imprime pas silencieusement et ne configure pas le matériel. L’impression est aussi utilisable en PDF ou hors connexion quand la caisse a été préparée sur l’appareil.

Le document porte « TICKET DE TEST · NON FISCAL ». La caisse reste une simulation, sans paiement réel ni écriture de vente importée.

## Promotions

Une remise manuelle par commande : pourcentage ou montant en DT, applicable à tout le ticket ou à une famille du panier. Le nom est facultatif. Les montants sont calculés en millimes ; la remise ne peut pas dépasser les produits concernés. Le sous-total, la remise et le total net sont visibles sur le ticket et à l’impression.

La promotion est conservée avec la commande, restaurée lors d’une modification puis recalculée sur le panier modifié. Retirer la promotion restaure le sous-total. Vider la commande la retire. Les points fidélité sont calculés à partir du total net.

Aucune offre commerciale n’est activée automatiquement : pas d’horaires, de code promo, de cumul ni de tarif combo automatique dans cette version.
