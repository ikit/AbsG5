import 'reflect-metadata';
import { describe, it, expect, vi } from 'vitest';
import { instanceToPlain } from 'class-transformer';

// Les décorateurs TypeORM exigent des métadonnées que Vitest n'émet pas : on les neutralise
// (seuls les décorateurs class-transformer de l'entité nous intéressent ici)
vi.mock('typeorm', () => {
    const noopDecorator = () => () => undefined;
    return {
        Entity: noopDecorator,
        Column: noopDecorator,
        PrimaryGeneratedColumn: noopDecorator,
        OneToOne: noopDecorator,
        OneToMany: noopDecorator,
        ManyToOne: noopDecorator,
        ManyToMany: noopDecorator,
        JoinColumn: noopDecorator,
        JoinTable: noopDecorator
    };
});
import { User, withoutUserSecrets } from '../../src/entities/User';

function makeUser() {
    const user = new User();
    user.id = 7;
    user.username = 'alice';
    user.passwordHash = '$2b$10$secret';
    user.token = 'jwt.secret.token';
    user.roles = ['member'];
    return user;
}

describe('Champs secrets du compte utilisateur', () => {
    it('ne sont pas renvoyés dans les réponses de l\'API (class-transformer)', () => {
        const plain = instanceToPlain({ users: [makeUser()] }) as any;
        expect(plain.users[0]).toMatchObject({ id: 7, username: 'alice', roles: ['member'] });
        expect(plain.users[0]).not.toHaveProperty('passwordHash');
        expect(plain.users[0]).not.toHaveProperty('token');
    });

    it('ne sont pas diffusés par JSON.stringify (websocket, journaux)', () => {
        const json = JSON.parse(JSON.stringify({ payload: { user: makeUser() } }));
        expect(json.payload.user.username).toBe('alice');
        expect(json.payload.user).not.toHaveProperty('passwordHash');
        expect(json.payload.user).not.toHaveProperty('token');
    });

    it('restent disponibles sur l\'entité côté serveur', () => {
        const user = makeUser();
        expect(user.token).toBe('jwt.secret.token');
        expect(user.passwordHash).toBe('$2b$10$secret');
    });

    it('sont retirés des données envoyées par le client', () => {
        const data = withoutUserSecrets({ id: 7, username: 'alice', token: 'forgé', passwordHash: 'forgé' });
        expect(data).toEqual({ id: 7, username: 'alice' });
    });

    it('un objet simple (réponse de connexion) garde son jeton', () => {
        const loginResponse = instanceToPlain({ id: 7, username: 'alice', token: 'jwt.secret.token' }) as any;
        expect(loginResponse.token).toBe('jwt.secret.token');
    });
});
