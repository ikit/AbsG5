import { describe, it, expect, vi, afterEach } from 'vitest';

// Le module charge des entités TypeORM et la base : on les remplace par des coquilles vides
vi.mock('../../src/entities', () => ({ AgpaPhoto: class {}, Parameter: class {} }));
vi.mock('../../src/middleware/database', () => ({ getRepository: vi.fn() }));
vi.mock('../../src/middleware/model/AgpaContext', () => ({ AgpaContext: class {} }));
vi.mock('../../src/middleware/model/AgpaPhase', () => ({ AgpaPhase: class {} }));

import { getLastStartedEdition } from '../../src/middleware/agpaCommonHelpers';

describe('getLastStartedEdition', () => {
    afterEach(() => {
        delete process.env.AGPA_FORCE_EDITION;
    });

    it('commence une édition le 1er octobre', () => {
        expect(getLastStartedEdition(new Date(2026, 8, 30))).toBe(2025);
        expect(getLastStartedEdition(new Date(2026, 9, 1))).toBe(2026);
        expect(getLastStartedEdition(new Date(2026, 11, 6))).toBe(2026);
    });

    it('reste sur la même édition jusqu\'à fin septembre de l\'année suivante', () => {
        expect(getLastStartedEdition(new Date(2027, 0, 15))).toBe(2026);
        expect(getLastStartedEdition(new Date(2027, 5, 1))).toBe(2026);
        expect(getLastStartedEdition(new Date(2027, 8, 30))).toBe(2026);
    });

    it('respecte l\'édition forcée en debug', () => {
        process.env.AGPA_FORCE_EDITION = '2024';
        expect(getLastStartedEdition(new Date(2026, 11, 6))).toBe(2024);
    });
});
