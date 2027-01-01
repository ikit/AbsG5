import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { User } from "./User";

/** Une dépense à couvrir pour l'appartement de Lanslevillard : impôt foncier, réparation, entretien... */
@Entity()
export class LanslevillardExpense {
    @PrimaryGeneratedColumn({ comment: "id" })
    id: number;

    @Column({ comment: "Poste: tax, electricity, charges, repair (travaux), upkeep, other" })
    kind: string;

    @Column({ comment: "Ce qu'il faut payer" })
    label: string;

    // Vide pour les dépenses saisies avant le suivi par année (voir expenseYear)
    @Column("int", { comment: "Année à laquelle la dépense est rattachée", nullable: true })
    year: number;

    // En centimes : pas d'erreur d'arrondi dans les additions
    @Column("int", { comment: "Montant à réunir, en centimes" })
    amountCents: number;

    @Column("date", { comment: "À payer avant le", nullable: true })
    dueDate: string;

    @Column({ comment: "Si la dépense a été payée avec le pot commun", default: false })
    paid: boolean;

    @Column("date", { comment: "Date du paiement", nullable: true })
    paidDate: string;

    @ManyToOne(() => User)
    @JoinColumn()
    author: User;

    @CreateDateColumn({ comment: "Date d'enregistrement" })
    createdAt: Date;
}
