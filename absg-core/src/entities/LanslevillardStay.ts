import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { User } from "./User";

/** Une période d'occupation de l'appartement de Lanslevillard (famille, amis, travaux...) */
@Entity()
export class LanslevillardStay {
    @PrimaryGeneratedColumn({ comment: "id" })
    id: number;

    // Type « date » : renvoyé tel quel au format YYYY-MM-DD, donc sans décalage de fuseau horaire
    @Column("date", { comment: "Jour d'arrivée" })
    startDate: string;

    @Column("date", { comment: "Jour de départ" })
    endDate: string;

    @Column("varchar", { comment: "Heure d'arrivée au format HH:MM", length: 5, nullable: true })
    arrivalTime: string;

    @Column("varchar", { comment: "Heure de départ au format HH:MM", length: 5, nullable: true })
    departureTime: string;

    @Column({ comment: "Qui occupe l'appartement" })
    title: string;

    @Column({ comment: "Type d'occupation: gueudelot, guibert, guyomard, letot, all, friends, works" })
    kind: string;

    @Column("int", { comment: "Nombre de personnes", nullable: true })
    guests: number;

    @Column("text", { comment: "Informations utiles sur le séjour", nullable: true })
    notes: string;

    @ManyToOne(() => User)
    @JoinColumn()
    author: User;

    @CreateDateColumn({ comment: "Date d'enregistrement" })
    createdAt: Date;
}
