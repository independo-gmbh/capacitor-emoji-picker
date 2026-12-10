import { CapacitorException } from '@capacitor/core';

import { createEmojiPickerError, ErrorCodes } from '../../src/core/error-codes';
import type { EmojiPickerErrorCode } from '../../src/definitions';

describe('ErrorCodes', () => {
    it('lists exactly the documented error codes', () => {
        expect(ErrorCodes).toEqual({
            ALREADY_PRESENTING: 'ALREADY_PRESENTING',
            NATIVE_UNAVAILABLE: 'NATIVE_UNAVAILABLE',
            WEB_UNAVAILABLE: 'WEB_UNAVAILABLE',
        });
    });

    it('rejects codes outside the documented set at compile time', () => {
        // @ts-expect-error NOT_IMPLEMENTED was removed in 9.0.0
        const removed: EmojiPickerErrorCode = 'NOT_IMPLEMENTED';
        expect(removed).toBe('NOT_IMPLEMENTED');
    });
});

describe('createEmojiPickerError', () => {
    it('creates a CapacitorException whose code and message are the error code', () => {
        const error = createEmojiPickerError(ErrorCodes.WEB_UNAVAILABLE);

        expect(error).toBeInstanceOf(CapacitorException);
        expect(error.code).toBe('WEB_UNAVAILABLE');
        expect(error.message).toBe('WEB_UNAVAILABLE');
    });
});
