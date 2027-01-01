-- Lanslevillard : suppression des heures d'arrivée et de départ des séjours, retirées du site (les dates restent).
-- À passer APRÈS avoir déployé : l'ancienne version du serveur lit encore ces colonnes. Peut être relancé sans risque.
-- ATTENTION : les heures déjà saisies sont définitivement perdues.
BEGIN;

ALTER TABLE "lanslevillard_stay" DROP COLUMN IF EXISTS "arrivalTime";
ALTER TABLE "lanslevillard_stay" DROP COLUMN IF EXISTS "departureTime";

COMMIT;
