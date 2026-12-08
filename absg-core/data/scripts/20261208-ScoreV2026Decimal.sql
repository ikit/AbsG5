-- Note V2026 avec 2 décimales : la colonne passe d'entier à double precision.
-- À passer en prod avant de lancer « Recalculer le palmarès V2026 » (Supervision > Badges).
-- Les valeurs existantes sont conservées (converties), puis remplacées par le recalcul.
ALTER TABLE agpa_photo ALTER COLUMN "scoreV2026" TYPE double precision;
COMMENT ON COLUMN agpa_photo."scoreV2026" IS 'Note V2026 sur 100 (2 décimales)';
