import { describe, it, expect } from 'vitest';
import { mergePhotoDiscussion } from '../../src/middleware/agpaPhotoDiscussionHelper';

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
