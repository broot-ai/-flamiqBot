-- Язык: lang — что человек выбрал сам, code — язык Telegram при первом входе (пока не выбрал)
ALTER TABLE users ADD COLUMN lang TEXT;
ALTER TABLE users ADD COLUMN code TEXT;
