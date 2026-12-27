-- Кто вошёл в город по ссылке. Сама ссылка лежит в meta под ключом city_key, в коде её нет
CREATE TABLE IF NOT EXISTS city_pass (uid INTEGER PRIMARY KEY, ts INTEGER NOT NULL) WITHOUT ROWID;
