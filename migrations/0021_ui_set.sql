-- Выбирал ли человек оформление сам. Пока нет — прежний вид и шторка о новой теме
ALTER TABLE users ADD COLUMN ui_set INTEGER NOT NULL DEFAULT 0;
UPDATE users SET ui_set=1 WHERE ui='own';
