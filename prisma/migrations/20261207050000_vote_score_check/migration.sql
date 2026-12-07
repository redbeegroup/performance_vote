-- Scores can never be negative (upper bound is enforced per criterion in the app)
ALTER TABLE "Vote" ADD CONSTRAINT "Vote_score_nonneg" CHECK ("score" >= 0);
