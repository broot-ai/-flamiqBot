-- «Напиши @другу …»: Серийчик передал сообщение. Храним только кто, кому и когда, без текста. uid=0 — человек просил ничего ему не передавать
CREATE TABLE IF NOT EXISTS passes (uid INTEGER NOT NULL, peer INTEGER NOT NULL, ts INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS passes_uid ON passes(uid, ts);
CREATE INDEX IF NOT EXISTS passes_peer ON passes(peer, uid);
