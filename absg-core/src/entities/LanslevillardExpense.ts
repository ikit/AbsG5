import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { User } from "./User";

/** Une dépense à couvrir pour l'appartement de Lanslevillard : impôt foncier, réparation, entretien... */
@Entity()
export class LanslevillardExpense {
    @PrimaryGeneratedColumn({ comment: "id" })
    id: number;

    @Column({ comment: "Type: tax, repair, upkeep, other" })
    kind: string;

    @Column({ comment: "Ce qu'il faut payer" })
    label: string;

    // En centimes : pas d'erreur d'arrondi dans les additions
    @Column("int", { comment: "Montant à réunir, en centimes" })
    amountCents: number;

    @Column("date", { comment: "À payer avant le", nullable: true })
    dueDate: string;

    @Column({ comment: "Si la dépense a été payée avec le pot commun", default: false })
    paid: boolean;

    @ManyToOne(() => User)
    @JoinColumn()
    author: User;

    @CreateDateColumn({ comment: "Date d'enregistrement" })
    createdAt: Date;
}
