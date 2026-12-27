import { Entity, PrimaryGeneratedColumn, Column, OneToOne, JoinColumn } from "typeorm";
import { Exclude } from "class-transformer";
import { Person } from "./Person";

/** Champs du compte qui ne doivent jamais sortir du serveur */
export const USER_SECRET_FIELDS = ["passwordHash", "token"] as const;

/**
 * Retire les champs secrets (empreinte du mot de passe, jeton de session) d'un objet utilisateur reçu du client
 * @param data les données envoyées par le client
 */
export function withoutUserSecrets<T extends object>(data: T): T {
    if (!data || typeof data !== "object") {
        return data;
    }
    const copy: any = { ...data };
    for (const field of USER_SECRET_FIELDS) {
        delete copy[field];
    }
    return copy;
}

@Entity()
export class User {
    @PrimaryGeneratedColumn({ comment: "user_id" })
    id: number;

    @OneToOne(() => Person)
    @JoinColumn()
    person: Person;

    @Column({ comment: "display name of the user", unique: true })
    username: string;

    @Column({ comment: "clean name of the user used for login" })
    usernameClean: string;

    // Jamais renvoyé dans les réponses de l'API (class-transformer) ni dans les diffusions (toJSON)
    @Exclude({ toPlainOnly: true })
    @Column({ comment: "hash of the user password", nullable: true })
    passwordHash: string;

    @Exclude({ toPlainOnly: true })
    @Column({ comment: "Authentication token", nullable: true })
    token: string;

    @Column("json", { comment: "users authorisations", nullable: true })
    roles: any;

    @Column("json", { comment: "Le dernier message en cours d'édition du forum", nullable: true })
    draft: any;

    @Column({ comment: "Le dernier passage enregistré de l'utilisateur sur le site", nullable: true })
    lastTime: Date;

    @Column("json", { comment: "Données concernant l'activité de l'utilisateur", nullable: true })
    activity: any;

    @Column({ comment: "Authentication token", nullable: true })
    rootFamily: string;

    @Column({ comment: "Si le compte est activé ou non", default: true })
    isActive: boolean;

    public fromJSON(json: any) {
        Object.assign(this, json);
        if (json.person) {
            this.person = new Person().fromJSON(json.person);
        }
        return this;
    }

    /**
     * Sérialisation JSON (websocket, journaux...) : sans les champs secrets.
     * Les réponses HTTP passent par class-transformer, qui applique les @Exclude ci-dessus.
     */
    public toJSON() {
        return withoutUserSecrets({ ...this });
    }

    public is(role: string) {
        return Array.isArray(this.roles) && this.roles.indexOf(role) > -1;
    }

    public isNot(role: string) {
        return Array.isArray(this.roles) && this.roles.indexOf(role) === -1;
    }
}
