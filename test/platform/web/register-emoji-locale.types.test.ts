import { registerEmojiLocale } from '../../../src';
import type { EmojiLocaleLoader } from '../../../src';
import ptLocale from '../../../src/platform/web/locales/pt';

describe('registerEmojiLocale types', () => {
    it('accepts a published locale module directly', () => {
        const loader: EmojiLocaleLoader<'pt'> = ptLocale;
        expect(() => registerEmojiLocale(loader)).not.toThrow();
    });

    it('still accepts a locale code with its dataset', () => {
        expect(() => registerEmojiLocale('xx', [{ emoji: '😀' }])).not.toThrow();
    });

    it('rejects a locale code without a dataset at compile time', () => {
        // @ts-expect-error a code alone is not a loader
        expect(() => registerEmojiLocale('pt')).not.toThrow();
    });
});
