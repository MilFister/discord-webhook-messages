-- schema_version: 3
-- Discord Webhook Messages — schéma complet, rejouable sans erreur (MariaDB, utf8mb4).
-- Format : une instruction se termine par « ; » en fin de ligne ; commentaires sur des lignes entières.

CREATE TABLE IF NOT EXISTS settings (
    name       VARCHAR(64)  NOT NULL,
    value      TEXT         NOT NULL,
    updated_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Lot 5 : comptes (identifiant + mot de passe, sans e-mail).
CREATE TABLE IF NOT EXISTS users (
    id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    username      VARCHAR(32)  CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    username_key  VARCHAR(32)  CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    password_hash VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    theme         ENUM('auto', 'light', 'dark') NOT NULL DEFAULT 'auto',
    auth_version  INT UNSIGNED NOT NULL DEFAULT 1,
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_seen_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY users_username_key (username_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX IF NOT EXISTS users_last_seen_at ON users (last_seen_at);

-- Lot 5 : webhooks enregistrés, lien chiffré (sodium_crypto_secretbox, clé app.key).
CREATE TABLE IF NOT EXISTS webhooks (
    id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id        BIGINT UNSIGNED NOT NULL,
    name           VARCHAR(80)     NOT NULL,
    url_ciphertext VARBINARY(512)  NOT NULL,
    url_nonce      BINARY(24)      NOT NULL,
    url_lookup     BINARY(32)      NOT NULL,
    url_hint       CHAR(4)         CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    created_at     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY webhooks_user_lookup (user_id, url_lookup),
    KEY webhooks_user_name (user_id, name),
    CONSTRAINT webhooks_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Lot 5 : messages enregistrés, au format du brouillon v3, sans lien de webhook ni fichiers.
CREATE TABLE IF NOT EXISTS messages (
    id             BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
    user_id        BIGINT UNSIGNED  NOT NULL,
    name           VARCHAR(80)      NOT NULL,
    content        MEDIUMTEXT       CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    format_version TINYINT UNSIGNED NOT NULL DEFAULT 3,
    size_bytes     INT UNSIGNED     NOT NULL,
    embed_count    TINYINT UNSIGNED NOT NULL DEFAULT 0,
    created_at     DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY messages_user_updated (user_id, updated_at),
    CONSTRAINT messages_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Lot 5 : échecs de connexion (5 par quart d'heure). Lignes effacées après 24 h.
CREATE TABLE IF NOT EXISTS login_attempts (
    id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    username_key VARCHAR(32)     CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    ip_hash      BINARY(16)      NOT NULL,
    attempted_at DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX IF NOT EXISTS login_attempts_username ON login_attempts (username_key, attempted_at);
CREATE INDEX IF NOT EXISTS login_attempts_ip ON login_attempts (ip_hash, attempted_at);
CREATE INDEX IF NOT EXISTS login_attempts_at ON login_attempts (attempted_at);

-- Lot 5 : inscriptions par IP (5 par 24 h). Lignes effacées après 48 h.
CREATE TABLE IF NOT EXISTS signup_attempts (
    id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    ip_hash      BINARY(16)      NOT NULL,
    attempted_at DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX IF NOT EXISTS signup_attempts_ip ON signup_attempts (ip_hash, attempted_at);
CREATE INDEX IF NOT EXISTS signup_attempts_at ON signup_attempts (attempted_at);

-- Lot 6 : messages suivis (modification seule). Aucun contenu de message : il reste sur Discord et y est relu à chaque fois.
-- webhook_id passe à NULL si le webhook est supprimé du site : le suivi reste listé mais ne peut plus être modifié.
CREATE TABLE IF NOT EXISTS tracked_messages (
    id                 BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id            BIGINT UNSIGNED NOT NULL,
    webhook_id         BIGINT UNSIGNED NULL,
    name               VARCHAR(80)     NOT NULL,
    discord_message_id VARCHAR(20)     CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    discord_thread_id  VARCHAR(20)     CHARACTER SET ascii COLLATE ascii_bin NULL,
    last_checked_at    DATETIME        NULL,
    created_at         DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at         DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY tracked_messages_user_message (user_id, discord_message_id),
    KEY tracked_messages_webhook (webhook_id),
    CONSTRAINT tracked_messages_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT tracked_messages_webhook_fk FOREIGN KEY (webhook_id) REFERENCES webhooks (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX IF NOT EXISTS tracked_messages_user_name ON tracked_messages (user_id, name);
