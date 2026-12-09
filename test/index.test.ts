import { ErrorCodes } from '../src';
import type { EmojiPickerErrorCode } from '../src';

describe('package root', () => {
    it('exports ErrorCodes and the EmojiPickerErrorCode type', () => {
        const code: EmojiPickerErrorCode = ErrorCodes.WEB_UNAVAILABLE;
        expect(code).toBe('WEB_UNAVAILABLE');
    });
});
