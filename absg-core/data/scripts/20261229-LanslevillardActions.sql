-- Lanslevillard : une chose à prévoir a maintenant une date et une ou plusieurs personnes qui s'en chargent.
-- À passer en prod après 20261229-Lanslevillard.sql et avant de déployer.
-- Ce qui était confié à un séjour prend la date d'arrivée de ce séjour.
-- Les noms des contraintes sont ceux que génère TypeORM.
BEGIN;

ALTER TABLE lanslevillard_item ADD "dueDate" date;
COMMENT ON COLUMN lanslevillard_item."dueDate" IS 'Quand le faire';
UPDATE lanslevillard_item i SET "dueDate" = s."startDate" FROM lanslevillard_stay s WHERE s.id = i."stayId";
ALTER TABLE lanslevillard_item DROP COLUMN "stayId";

CREATE TABLE lanslevillard_item_assignees_user (
    "lanslevillardItemId" integer NOT NULL,
    "userId" integer NOT NULL,
    CONSTRAINT "PK_e3bc8062ea86e5011a7eb454259" PRIMARY KEY ("lanslevillardItemId", "userId"),
    CONSTRAINT "FK_9327631b0deb7b81069e65fd863" FOREIGN KEY ("lanslevillardItemId")
        REFERENCES lanslevillard_item(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "FK_2b9603c861a8d4b31c95569668b" FOREIGN KEY ("userId")
        REFERENCES "user"(id) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "IDX_9327631b0deb7b81069e65fd86" ON lanslevillard_item_assignees_user ("lanslevillardItemId");
CREATE INDEX "IDX_2b9603c861a8d4b31c95569668" ON lanslevillard_item_assignees_user ("userId");

COMMIT;
