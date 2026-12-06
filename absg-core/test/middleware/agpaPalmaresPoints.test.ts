import { describe, it, expect, vi } from 'vitest';

// Les entités TypeORM ne se chargent pas sans base : on ne garde que l'énumération utile
vi.mock('../../src/entities', () => ({
    AgpaPhoto: class {},
    AgpaAwardType: { honor: 'honor', nominated: 'nominated', bronze: 'bronze', sylver: 'sylver', gold: 'gold', diamond: 'diamond' }
}));
vi.mock('../../src/middleware/database', () => ({ getRepository: vi.fn() }));
vi.mock('../../src/middleware/agpaCommonHelpers', () => ({ checkValidYear: vi.fn(), getMaxArchiveEdition: vi.fn() }));
vi.mock('../../src/middleware/model/AgpaPalmares', () => ({ AgpaPalmares: class {} }));

import { palmaresPoints } from '../../src/middleware/agpaPalmaresHelper';

// Barème du règlement (section III. Palmarès)
describe('palmaresPoints', () => {
    it('suit le barème du règlement', () => {
        expect(palmaresPoints('diamond' as any)).toBe(6);
        expect(palmaresPoints('gold' as any)).toBe(4);
        expect(palmaresPoints('sylver' as any)).toBe(3);
        expect(palmaresPoints('bronze' as any)).toBe(2);
        expect(palmaresPoints('nominated' as any)).toBe(1);
    });

    it('ne donne aucun point pour un AGPA d\'honneur', () => {
        expect(palmaresPoints('honor' as any)).toBe(0);
    });
});
