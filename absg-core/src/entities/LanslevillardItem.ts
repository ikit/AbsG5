import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { LanslevillardStay } from "./LanslevillardStay";
import { User } from "./User";

/** Une chose à prévoir pour l'appartement de Lanslevillard : à ramener, travaux à faire... */
@Entity()
export class LanslevillardItem {
    @PrimaryGeneratedColumn({ comment: "id" })
    id: number;

    @Column({ comment: "Type: bring (à ramener), work (travaux), other (divers)" })
    kind: string;

    @Column({ comment: "Ce qu'il faut ramener ou faire" })
    label: string;

    @Column({ comment: "Si c'est fait", default: false })
    done: boolean;

    @ManyToOne(() => LanslevillardStay, { nullable: true, onDelete: "SET NULL" })
    @JoinColumn()
    stay: LanslevillardStay;

    @ManyToOne(() => User)
    @JoinColumn()
    author: User;

    @CreateDateColumn({ comment: "Date d'enregistrement" })
    createdAt: Date;
}
