-- Покупки в городе: сколько чего лежит у человека
CREATE TABLE IF NOT EXISTS city_goods (uid INTEGER NOT NULL, k TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (uid, k)) WITHOUT ROWID;
-- Счета: new → paid → sent, лишняя оплата refund → refunded
CREATE TABLE IF NOT EXISTS goodbuys (id TEXT PRIMARY KEY, uid INTEGER NOT NULL, k TEXT NOT NULL, stars INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'new', charge TEXT, created INTEGER NOT NULL, updated INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS goodbuys_uid ON goodbuys(uid, created);
-- Подаренные цветы: кому, какие, от кого (имя, под которым даритель был в городе)
CREATE TABLE IF NOT EXISTS city_gifts (id TEXT PRIMARY KEY, uid INTEGER NOT NULL, k TEXT NOT NULL, n TEXT NOT NULL, ts INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS city_gifts_uid ON city_gifts(uid, ts);
