import type { EmojiPickerOptions, EmojiPickerSkinTone } from '../src/definitions';

describe('EmojiPickerSkinTone', () => {
    it('accepts every skin tone from 0 to 5 as EmojiPickerOptions.skinTone', () => {
        const tones: EmojiPickerSkinTone[] = [0, 1, 2, 3, 4, 5];
        const options: EmojiPickerOptions[] = tones.map((skinTone) => ({ skinTone }));
        expect(options.map((o) => o.skinTone)).toEqual([0, 1, 2, 3, 4, 5]);
    });

    it('rejects values outside 0-5 at compile time', () => {
        // @ts-expect-error 6 is not a skin tone
        const invalid: EmojiPickerSkinTone = 6;
        expect(invalid).toBe(6);
    });
});
