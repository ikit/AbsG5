-- Lanslevillard : finances par année. Ajoute deux colonnes facultatives, sans toucher aux données existantes.
-- À passer en prod après 20261229-LanslevillardInventaireFinances.sql. Peut être relancé sans risque.
BEGIN;

ALTER TABLE "lanslevillard_expense" ADD COLUMN IF NOT EXISTS "year" integer;
ALTER TABLE "lanslevillard_expense" ADD COLUMN IF NOT EXISTS "paidDate" date;
COMMENT ON COLUMN "lanslevillard_expense"."year" IS 'Année à laquelle la dépense est rattachée';
COMMENT ON COLUMN "lanslevillard_expense"."paidDate" IS 'Date du paiement';

COMMIT;
