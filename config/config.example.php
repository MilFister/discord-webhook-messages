<?php

/**
 * Exemple de configuration — Discord Webhook Messages.
 *
 * NE PAS mettre de vrais accès dans ce fichier : il est suivi par git et ne contient
 * que des valeurs factices.
 *
 * Le vrai fichier est config/config.local.php (ignoré par git). Il est écrit
 * automatiquement par install.php (étape 4) ; on ne le crée à la main que pour
 * un poste de développement, en copiant ce modèle.
 *
 * Ordre de résolution (détaillé dans docs/architecture.md, § « Configuration ») :
 *   1. variables d'environnement lues par getenv() : DB_HOST, DB_NAME, DB_USER,
 *      DB_PASSWORD (et DB_PORT, facultative). Dès que DB_NAME est définie et non vide,
 *      TOUT le bloc « db » vient de l'environnement ;
 *   2. sinon, le bloc « db » de config/config.local.php ;
 *   3. sinon, la base est considérée comme « non configurée ».
 *
 * Le fichier se contente de renvoyer un tableau : appelé directement depuis le web,
 * il n'affiche rien. La garde ci-dessous double cette protection.
 */

declare(strict_types=1);

if (!defined('APP_ROOT')) {
    http_response_code(404);
    exit;
}

return [
    'db' => [
        // install.php n'accepte que « localhost » (ou 127.0.0.1) : base locale o2switch.
        'host' => 'localhost',
        'port' => 3306,
        // Sur o2switch, le nom et l'utilisateur sont préfixés par l'identifiant cPanel.
        'name' => 'exemple_webhook',
        'user' => 'exemple_utilisateur',
        // Laisser vide ici. Le vrai mot de passe n'est jamais écrit dans ce fichier d'exemple.
        'password' => '',
    ],
    'app' => [
        // Clé de chiffrement des webhooks enregistrés : 32 octets encodés en base64,
        // générée par install.php avec sodium_crypto_secretbox_keygen().
        // Vide ici : aucune clé réelle dans le dépôt.
        'key' => '',
        // Chemin de base du site, utilisé seulement quand un chemin absolu est
        // indispensable (chemin des cookies). « / » à la racine d'un domaine,
        // « /sous-dossier/ » sinon. La variable MILFORGE_BASE_PATH, si elle existe,
        // l'emporte sur cette valeur.
        'base_path' => '/',
    ],
];
