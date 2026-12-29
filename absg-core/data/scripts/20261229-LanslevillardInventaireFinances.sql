-- Lanslevillard : inventaire de l'appartement et finances (dépenses à couvrir, participations au pot commun).
-- À passer en prod après 20261229-LanslevillardActions.sql et avant de déployer. N'ajoute que des tables.
-- Généré par TypeORM. Les montants sont en centimes.
BEGIN;

CREATE TABLE "lanslevillard_expense" (
    "id" SERIAL NOT NULL,
    "kind" character varying NOT NULL,
    "label" character varying NOT NULL,
    "amountCents" integer NOT NULL,
    "dueDate" date,
    "paid" boolean NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
    "authorId" integer,
    CONSTRAINT "PK_533c4ad0a5720349f825c14c6c2" PRIMARY KEY ("id")
);
COMMENT ON COLUMN "lanslevillard_expense"."id" IS 'id';
COMMENT ON COLUMN "lanslevillard_expense"."kind" IS 'Type: tax, repair, upkeep, other';
COMMENT ON COLUMN "lanslevillard_expense"."label" IS 'Ce qu''il faut payer';
COMMENT ON COLUMN "lanslevillard_expense"."amountCents" IS 'Montant à réunir, en centimes';
COMMENT ON COLUMN "lanslevillard_expense"."dueDate" IS 'À payer avant le';
COMMENT ON COLUMN "lanslevillard_expense"."paid" IS 'Si la dépense a été payée avec le pot commun';
COMMENT ON COLUMN "lanslevillard_expense"."createdAt" IS 'Date d''enregistrement';
COMMENT ON COLUMN "lanslevillard_expense"."authorId" IS 'user_id';

CREATE TABLE "lanslevillard_contribution" (
    "id" SERIAL NOT NULL,
    "amountCents" integer NOT NULL,
    "date" date NOT NULL,
    "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
    "userId" integer,
    "expenseId" integer,
    "authorId" integer,
    CONSTRAINT "PK_c18234ea92af4799f41ecd381c4" PRIMARY KEY ("id")
);
COMMENT ON COLUMN "lanslevillard_contribution"."id" IS 'id';
COMMENT ON COLUMN "lanslevillard_contribution"."amountCents" IS 'Montant versé, en centimes';
COMMENT ON COLUMN "lanslevillard_contribution"."date" IS 'Date du versement';
COMMENT ON COLUMN "lanslevillard_contribution"."createdAt" IS 'Date d''enregistrement';
COMMENT ON COLUMN "lanslevillard_contribution"."userId" IS 'user_id';
COMMENT ON COLUMN "lanslevillard_contribution"."expenseId" IS 'id';
COMMENT ON COLUMN "lanslevillard_contribution"."authorId" IS 'user_id';

CREATE TABLE "lanslevillard_inventory_item" (
    "id" SERIAL NOT NULL,
    "category" character varying NOT NULL,
    "label" character varying NOT NULL,
    "quantity" integer NOT NULL DEFAULT 1,
    "state" character varying NOT NULL,
    "location" character varying,
    "family" character varying,
    "notes" text,
    "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
    "authorId" integer,
    CONSTRAINT "PK_a419c96be8c2bde3dbdbe8c8e35" PRIMARY KEY ("id")
);
COMMENT ON COLUMN "lanslevillard_inventory_item"."id" IS 'id';
COMMENT ON COLUMN "lanslevillard_inventory_item"."category" IS 'Catégorie: linen, kitchen, appliance, clothing, other';
COMMENT ON COLUMN "lanslevillard_inventory_item"."label" IS 'Ce que c''est';
COMMENT ON COLUMN "lanslevillard_inventory_item"."quantity" IS 'Nombre d''exemplaires';
COMMENT ON COLUMN "lanslevillard_inventory_item"."state" IS 'Etat: good, worn, replace';
COMMENT ON COLUMN "lanslevillard_inventory_item"."location" IS 'Où c''est rangé (cave, armoire...)';
COMMENT ON COLUMN "lanslevillard_inventory_item"."family" IS 'Famille propriétaire, uniquement pour les vêtements';
COMMENT ON COLUMN "lanslevillard_inventory_item"."notes" IS 'Précisions (taille, dimensions, défaut...)';
COMMENT ON COLUMN "lanslevillard_inventory_item"."createdAt" IS 'Date d''enregistrement';
COMMENT ON COLUMN "lanslevillard_inventory_item"."authorId" IS 'user_id';

ALTER TABLE "lanslevillard_expense" ADD CONSTRAINT "FK_732ef2f4441167360094a24fd70" FOREIGN KEY ("authorId") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "lanslevillard_contribution" ADD CONSTRAINT "FK_d667174280d5da5a8b64700bb23" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "lanslevillard_contribution" ADD CONSTRAINT "FK_fbaba2af693ee4b530fca1cdda6" FOREIGN KEY ("expenseId") REFERENCES "lanslevillard_expense"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "lanslevillard_contribution" ADD CONSTRAINT "FK_b04ac24ff525c07e5d953fe9361" FOREIGN KEY ("authorId") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "lanslevillard_inventory_item" ADD CONSTRAINT "FK_46357d886999a1b7a53f9c68fbc" FOREIGN KEY ("authorId") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

COMMIT;
