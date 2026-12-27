import { describe, it, expect } from 'vitest';
import {
    mergePhotoDiscussion,
    isPhotoExcluded,
    photoInCompetitionSql,
    appendSystemMessage,
    planPhotoMove
} from '../../src/middleware/agpaPhotoDiscussionHelper';

const now = new Date('2026-12-27T10:00:00.000Z');
const alice = { id: 2, username: 'alice' };

describe('mergePhotoDiscussion', () => {
    it('laisse un admin tout modifier', () => {
        const incoming = { status: 'refused', messages: [] };
        expect(mergePhotoDiscussion({ status: 'checking', messages: [{ id: 1, msg: 'a' }] }, incoming, alice, true, now))
            .toBe(incoming);
    });

    it('passe une photo sans discussion en vérification au premier message', () => {
        const result = mergePhotoDiscussion(null, { status: 'accepted', messages: [{ id: 99, msg: '  Hors sujet ?  ' }] }, alice, false, now);
        expect(result).toEqual({
            status: 'checking',
            messages: [{ id: 2, author: 'alice', date: now.toISOString(), msg: 'Hors sujet ?' }]
        });
    });

    it('empêche un membre de changer le statut', () => {
        const previous = { status: 'refused', messages: [{ id: 1, msg: 'non conforme' }] };
        expect(mergePhotoDiscussion(previous, { status: 'accepted', messages: previous.messages }, alice, false, now))
            .toBe(previous);
        const withMessage = mergePhotoDiscussion(previous, {
            status: 'accepted',
            messages: [...previous.messages, { msg: 'pourtant si' }]
        }, alice, false, now);
        expect(withMessage.status).toBe('refused');
    });

    it('conserve les messages existants même si le client les modifie ou les supprime', () => {
        const previous = { status: 'checking', messages: [{ id: 1, msg: 'premier' }, { id: 3, msg: 'second' }] };
        const result = mergePhotoDiscussion(previous, {
            messages: [{ id: 2, msg: 'réécrit' }, { id: 2, msg: 'réécrit aussi' }, { id: 2, msg: 'nouveau' }]
        }, alice, false, now);
        expect(result.messages.map(m => m.msg)).toEqual(['premier', 'second', 'nouveau']);

        // Un client qui retire des messages n'efface rien
        expect(mergePhotoDiscussion(previous, { status: 'checking', messages: [] }, alice, false, now)).toBe(previous);
    });

    it('ignore les messages vides ou invalides', () => {
        expect(mergePhotoDiscussion(null, { messages: [{ msg: '   ' }, { msg: 42 }, null] }, alice, false, now)).toBeNull();
        expect(mergePhotoDiscussion(null, 'nimporte quoi', alice, false, now)).toBeNull();
    });

    it('tronque les messages trop longs', () => {
        const result = mergePhotoDiscussion(null, { messages: [{ msg: 'x'.repeat(5000) }] }, alice, false, now);
        expect(result.messages[0].msg).toHaveLength(2000);
    });
});

describe('isPhotoExcluded', () => {
    it('n\'exclut que les photos refusées', () => {
        expect(isPhotoExcluded(null)).toBe(false);
        expect(isPhotoExcluded(undefined)).toBe(false);
        expect(isPhotoExcluded({ status: 'accepted', messages: [{ msg: 'ok' }] })).toBe(false);
        expect(isPhotoExcluded({ status: 'checking', messages: [] })).toBe(false);
        expect(isPhotoExcluded({ status: 'refused', messages: [] })).toBe(true);
    });

    it('considère une ancienne discussion sans statut comme un refus', () => {
        expect(isPhotoExcluded({ message: 'Photo marquée comme problématique' })).toBe(true);
    });
});

describe('photoInCompetitionSql', () => {
    it('produit le prédicat pour l\'alias demandé', () => {
        expect(photoInCompetitionSql('ph')).toBe(
            "(ph.error IS NULL OR ph.error::text = 'null' OR COALESCE(ph.error->>'status', 'refused') <> 'refused')"
        );
    });

    it('refuse un alias qui pourrait injecter du SQL', () => {
        expect(() => photoInCompetitionSql('p; DROP TABLE agpa_photo')).toThrow();
    });
});

describe('appendSystemMessage', () => {
    it('ajoute un message sans rendre la photo refusée', () => {
        const result = appendSystemMessage(null, 'Photo déplacée', alice, now);
        expect(result).toEqual({
            status: 'accepted',
            messages: [{ id: 2, author: 'alice', date: now.toISOString(), msg: 'Photo déplacée', system: true }]
        });
        expect(isPhotoExcluded(result)).toBe(false);
    });

    it('conserve le statut et les messages existants', () => {
        const previous = { status: 'refused', messages: [{ id: 1, msg: 'flou' }] };
        const result = appendSystemMessage(previous, 'Photo déplacée', alice, now);
        expect(result.status).toBe('refused');
        expect(result.messages.map(m => m.msg)).toEqual(['flou', 'Photo déplacée']);
    });
});

describe('planPhotoMove', () => {
    const photo = { id: 10, userId: 5, categoryId: 1 };
    const full = [{ id: 20, userId: 5, categoryId: 3 }, { id: 21, userId: 5, categoryId: 3 }];

    it('déplace directement si l\'auteur a de la place', () => {
        expect(planPhotoMove(photo, 3, [full[0]])).toEqual({ action: 'move' });
        expect(planPhotoMove(photo, 3, [])).toEqual({ action: 'move' });
    });

    it('exige un choix si l\'auteur a déjà 2 photos dans la destination', () => {
        expect(() => planPhotoMove(photo, 3, full)).toThrow(/déjà 2 photos/);
    });

    it('remplace ou intervertit avec la photo désignée', () => {
        expect(planPhotoMove(photo, 3, full, 21)).toEqual({ action: 'replace', other: full[1] });
        expect(planPhotoMove(photo, 3, full, null, 20)).toEqual({ action: 'swap', other: full[0] });
    });

    it('refuse les demandes incohérentes', () => {
        expect(() => planPhotoMove(photo, 1, [])).toThrow(/déjà dans cette catégorie/);
        expect(() => planPhotoMove(photo, 3, full, 20, 21)).toThrow(/pas les deux/);
        expect(() => planPhotoMove(photo, 3, full, 99)).toThrow(/même auteur/);
        expect(() => planPhotoMove(photo, 3, [{ id: 30, userId: 6, categoryId: 3 }], 30)).toThrow(/même auteur/);
    });
});
