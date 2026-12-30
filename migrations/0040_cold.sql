-- cold=1 — Серийчик написал человеку, с которым ещё не знаком: такое бывает один раз за 90 дней
ALTER TABLE passes ADD COLUMN cold INTEGER NOT NULL DEFAULT 0;
