import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { User } from "./User";

/** Un mémo posé sur un jour du calendrier de l'appartement de Lanslevillard */
@Entity()
export class LanslevillardMemo {
    @PrimaryGeneratedColumn({ comment: "id" })
    id: number;

    // Type « date » : renvoyé tel quel au format YYYY-MM-DD, donc sans décalage de fuseau horaire
    @Column("date", { comment: "Jour du calendrier où le mémo est affiché" })
    date: string;

    @Column("text", { comment: "Texte libre" })
    text: string;

    @Column({ comment: "Icône: pen, bulb, star, warning, wrench, parcel, clothing, key, cleaning, shopping" })
    icon: string;

    @Column({ comment: "Personnes concernées (texte libre)", nullable: true })
    people: string;

    @ManyToOne(() => User)
    @JoinColumn()
    author: User;

    @CreateDateColumn({ comment: "Date d'enregistrement" })
    createdAt: Date;
}
