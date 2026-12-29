import { Column, CreateDateColumn, Entity, JoinColumn, JoinTable, ManyToMany, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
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

    // Type « date » : renvoyé tel quel au format YYYY-MM-DD, donc sans décalage de fuseau horaire
    @Column("date", { comment: "Quand le faire", nullable: true })
    dueDate: string;

    @ManyToMany(() => User)
    @JoinTable()
    assignees: User[];

    @ManyToOne(() => User)
    @JoinColumn()
    author: User;

    @CreateDateColumn({ comment: "Date d'enregistrement" })
    createdAt: Date;
}
