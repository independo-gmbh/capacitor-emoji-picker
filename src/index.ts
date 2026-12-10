import { registerPlugin } from '@capacitor/core';

import type { EmojiPickerPlugin } from './definitions';
import { loadWebPlugin } from './platform/web/load-web-plugin';
import { registerNativeWebBridge } from './platform/web/nativeWebBridge';

export { registerEmojiLocale } from './platform/web/emoji-data-source';
export type { EmojiLocaleLoader } from './platform/web/locale-loader';

const EmojiPicker = registerPlugin<EmojiPickerPlugin>('EmojiPicker', {
    web: loadWebPlugin,
});

registerNativeWebBridge();

export * from './definitions';
export { ErrorCodes } from './core/error-codes';
export { EmojiPicker };
