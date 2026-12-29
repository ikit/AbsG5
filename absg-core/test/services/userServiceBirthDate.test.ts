import { describe, it, expect, vi, beforeEach } from 'vitest';

const { repos } = vi.hoisted(() => ({ repos: new Map<any, any>() }));
// Les vraies entités TypeORM ne se chargent pas sous Vitest (pas de métadonnées de décorateurs)
vi.mock('../../src/entities', () => {
    class Person {
        fromJSON(json: any) { return Object.assign(this, json); }
    }
    class User {
        person: any;
        fromJSON(json: any) {
            Object.assign(this, json);
            if (json.person) this.person = new Person().fromJSON(json.person);
            return this;
        }
    }
    return { User, Person, LogPassag: class {}, LogModule: {}, withoutUserSecrets: (data: any) => ({ ...data }) };
});
vi.mock('../../src/middleware/logger', () => ({ logger: { notice: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() } }));
vi.mock('../../src/middleware/commonHelper', () => ({ cleanString: (s: string) => s, sendEmail: vi.fn(), saveImage: vi.fn() }));
vi.mock('../../src/middleware', () => ({ hashPassword: vi.fn(), createToken: vi.fn(), createResetToken: vi.fn(), checkToken: vi.fn() }));
vi.mock('../../src/middleware/database', () => ({ getRepository: (entity: any) => repos.get(entity) }));

import { User, Person } from '../../src/entities';
import { userService } from '../../src/services/UserService';

let stored: any;
const saveUserRow = vi.fn(async (u: any) => u);

beforeEach(() => {
    saveUserRow.mockClear();
    stored = (new User() as any).fromJSON({ id: 5, username: 'u5', isActive: true, person: { id: 7, dateOfBirth: null } });
    repos.set(User, { findOne: vi.fn(async () => stored), save: saveUserRow });
    repos.set(Person, { save: vi.fn(async (p: any) => p) });
    userService.initService();
});

describe('saveUser - date de naissance obligatoire', () => {
    it('refuse une édition sans date', async () => {
        await expect(userService.saveUser({ id: 5, person: { id: 7, dateOfBirth: null } })).rejects.toThrow(/obligatoire/);
        expect(saveUserRow).not.toHaveBeenCalled();
    });

    it('enregistre la date saisie', async () => {
        const saved = await userService.saveUser({ id: 5, person: { id: 7, dateOfBirth: '1980.05.12' } });
        expect(saved.person.dateOfBirth).toBe('1980.05.12');
    });

    it('permet de désactiver un compte sans date', async () => {
        const saved = await userService.saveUser({ id: 5, isActive: false, person: { id: 7, dateOfBirth: null } });
        expect(saved.isActive).toBe(false);
    });
});

describe('createUser - date de naissance obligatoire', () => {
    it('refuse une création sans date', async () => {
        repos.get(User).findOne.mockResolvedValue(null);
        const data = { id: -1, username: 'nouveau', password: 'x', roles: ['member'], person: { dateOfBirth: null } };
        await expect(userService.createUser(data)).rejects.toThrow(/obligatoire/);
        expect(saveUserRow).not.toHaveBeenCalled();
    });
});
