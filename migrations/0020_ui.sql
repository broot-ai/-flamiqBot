-- Оформление приложения: tg — в стиле Telegram, own — своё тёмное
ALTER TABLE users ADD COLUMN ui TEXT NOT NULL DEFAULT 'tg';
