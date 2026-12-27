-- Игрушки Серийчика: чьи, когда куплены и какую человек держит рядом (worn=1)
CREATE TABLE IF NOT EXISTS toys (uid INTEGER NOT NULL, k TEXT NOT NULL, ts INTEGER NOT NULL, worn INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (uid, k)) WITHOUT ROWID;
-- Счета за игрушки: new → paid → sent, лишняя оплата refund → refunded
CREATE TABLE IF NOT EXISTS toybuys (id TEXT PRIMARY KEY, uid INTEGER NOT NULL, k TEXT NOT NULL, stars INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'new', chat INTEGER NOT NULL DEFAULT 0, charge TEXT, created INTEGER NOT NULL, updated INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS toybuys_uid ON toybuys(uid, created);
