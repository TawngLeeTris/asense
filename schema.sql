CREATE DATABASE IF NOT EXISTS asense
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE asense;

CREATE TABLE IF NOT EXISTS users (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(80) NOT NULL,
    email VARCHAR(254) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at INT UNSIGNED NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY users_email_unique (email)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS login_fails (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    rate_key VARCHAR(300) NOT NULL,
    ts INT UNSIGNED NOT NULL,
    PRIMARY KEY (id),
    KEY login_fails_rate_key_ts (rate_key(191), ts),
    KEY login_fails_ts (ts)
) ENGINE=InnoDB;
