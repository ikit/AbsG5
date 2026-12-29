import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { LanslevillardExpense } from "./LanslevillardExpense";
import { User } from "./User";

/** Ce qu'une personne met dans le pot commun de Lanslevillard, pour une dépense ou sans objet précis */
@Entity()
export class LanslevillardContribution {
    @PrimaryGeneratedColumn({ comment: "id" })
    id: number;

    @Column("int", { comment: "Montant versé, en centimes" })
    amountCents: number;

    @Column("date", { comment: "Date du versement" })
    date: string;

    @ManyToOne(() => User)
    @JoinColumn()
    user: User;

    // Si la dépense est supprimée, l'argent versé reste dans le pot
    @ManyToOne(() => LanslevillardExpense, { nullable: true, onDelete: "SET NULL" })
    @JoinColumn()
    expense: LanslevillardExpense;

    @ManyToOne(() => User)
    @JoinColumn()
    author: User;

    @CreateDateColumn({ comment: "Date d'enregistrement" })
    createdAt: Date;
}
