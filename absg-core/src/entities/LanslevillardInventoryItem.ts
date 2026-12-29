import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { User } from "./User";

/** Un élément présent dans l'appartement de Lanslevillard : linge, matériel de cuisine, vêtements stockés... */
@Entity()
export class LanslevillardInventoryItem {
    @PrimaryGeneratedColumn({ comment: "id" })
    id: number;

    @Column({ comment: "Catégorie: linen, kitchen, appliance, clothing, other" })
    category: string;

    @Column({ comment: "Ce que c'est" })
    label: string;

    @Column("int", { comment: "Nombre d'exemplaires", default: 1 })
    quantity: number;

    @Column({ comment: "Etat: good, worn, replace" })
    state: string;

    @Column("varchar", { comment: "Où c'est rangé (cave, armoire...)", nullable: true })
    location: string;

    @Column("varchar", { comment: "Famille propriétaire, uniquement pour les vêtements", nullable: true })
    family: string;

    @Column("text", { comment: "Précisions (taille, dimensions, défaut...)", nullable: true })
    notes: string;

    @ManyToOne(() => User)
    @JoinColumn()
    author: User;

    @CreateDateColumn({ comment: "Date d'enregistrement" })
    createdAt: Date;
}
