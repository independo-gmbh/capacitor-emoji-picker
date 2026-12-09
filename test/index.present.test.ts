const presented = jest.fn();

// Stands in for the real sheet: each presentation stays open, so a second present() overlaps it.
jest.mock('../src/platform/web/WebEmojiPickerPresenter', () => ({
    WebEmojiPickerPresenter: class {
        public present(): Promise<never> {
            presented();
            return new Promise<never>(() => undefined);
        }
    },
}));

import { EmojiPicker } from '../src';

const flush = async (): Promise<void> => {
    for (let i = 0; i < 20; i += 1) {
        await Promise.resolve();
    }
};

describe('EmojiPicker.present on web', () => {
    it('rejects a second call made before the web implementation has loaded with ALREADY_PRESENTING', async () => {
        void EmojiPicker.present();
        const second = EmojiPicker.present();

        await expect(second).rejects.toMatchObject({ code: 'ALREADY_PRESENTING' });
        await flush();
        expect(presented).toHaveBeenCalledTimes(1);
    });
});
