import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { User } from "./User";

/** Un élément présent dans l'appartement de Lanslevillard : literie, matériel de sport... */
@Entity()
export class LanslevillardInventoryItem {
    @PrimaryGeneratedColumn({ comment: "id" })
    id: number;

    @Column({ comment: "Catégorie: linen, winter, summer" })
    category: string;

    @Column({ comment: "Ce que c'est" })
    label: string;

    @Column("int", { comment: "Nombre d'exemplaires", default: 1 })
    quantity: number;

    @Column({ comment: "Etat: good, worn, replace" })
    state: string;

    @Column("varchar", { comment: "Pièce où c'est rangé", nullable: true })
    location: string;

    // Plus saisie : gardée pour ne pas perdre les informations des anciens vêtements
    @Column("varchar", { comment: "Famille propriétaire (anciens vêtements)", nullable: true })
    family: string;

    @Column("text", { comment: "Notes (taille, dimensions, défaut...)", nullable: true })
    notes: string;

    @ManyToOne(() => User)
    @JoinColumn()
    author: User;

    @CreateDateColumn({ comment: "Date d'enregistrement" })
    createdAt: Date;
}
