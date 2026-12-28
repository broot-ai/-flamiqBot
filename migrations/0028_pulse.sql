-- Сколько разных людей заходило: k='h' по часам, k='d' по дням (московское время). Только числа, без имён
CREATE TABLE IF NOT EXISTS pulse (k TEXT NOT NULL, t INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (k, t)) WITHOUT ROWID;
