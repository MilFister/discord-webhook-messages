-- schema_version: 1
-- Discord Webhook Messages — schéma complet, rejouable sans erreur (MariaDB, utf8mb4).
-- Format : une instruction se termine par « ; » en fin de ligne ; commentaires sur des lignes entières.

CREATE TABLE IF NOT EXISTS settings (
    name       VARCHAR(64)  NOT NULL,
    value      TEXT         NOT NULL,
    updated_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
