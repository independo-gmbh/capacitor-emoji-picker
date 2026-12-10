import type { EmojiLocaleLoader } from './locale-loader';
import loadEnLocale from './locales/en';

const DEFAULT_LOCALE = 'en';

/** A registered locale: its dataset, or a loader called the first time the locale is shown. */
type RegisteredLocale = { readonly data: unknown } | { readonly load: () => Promise<unknown> };

/** Locales registered at runtime by the host app via `registerEmojiLocale`. */
const registeredLocales = new Map<string, RegisteredLocale>();

/** Dataset URLs already resolved for a given locale, so `present()` never re-fetches/re-encodes. */
const cachedDataSources = new Map<string, EmojiDataSource>();

/**
 * Registers emoji data for a locale other than `'en'` (the only one bundled by default). A locale
 * that is not registered shows `'en'` instead; the plugin never fetches datasets from a CDN.
 *
 * Pass a published locale module, which is loaded lazily the first time the picker shows that
 * locale:
 * ```ts
 * import ptLocale from '@independo/capacitor-emoji-picker/locales/pt';
 * registerEmojiLocale(ptLocale);
 * EmojiPicker.present({ locale: ptLocale.locale });
 * ```
 * Or pass a locale code with a dataset you supply yourself: `registerEmojiLocale('pt', data)`.
 * Either way, the host app decides what to import, so its bundler can split each locale into a
 * lazy chunk and unused locales stay out of the build.
 *
 * If a loader fails (for example its chunk cannot load offline), the picker shows `'en'`, and the
 * next open calls the loader again. That retry does not guarantee a new download: some browsers,
 * including WebKit on iOS 16, keep a failed module import for the lifetime of the page, so the
 * locale may only come back after a reload. To show a locale offline, precache its chunk (for
 * example with a service worker) or register its dataset directly.
 */
export function registerEmojiLocale(loader: EmojiLocaleLoader): void;
export function registerEmojiLocale(locale: string, data: unknown): void;
export function registerEmojiLocale(localeOrLoader: string | EmojiLocaleLoader, data?: unknown): void {
    const [locale, entry]: [string, RegisteredLocale] =
        typeof localeOrLoader === 'function'
            ? [localeOrLoader.locale, { load: localeOrLoader }]
            : [localeOrLoader, { data }];
    registeredLocales.set(locale, entry);
    cachedDataSources.delete(locale);
}

/**
 * Encodes the dataset as a base64 `data:` URL.
 *
 * Not a `blob:` object URL: once a locale's data is cached in IndexedDB, `emoji-picker-element`
 * checks it for freshness with a `fetch(dataSource, { method: 'HEAD' })` it never awaits, and the
 * Fetch standard answers only `GET` for `blob:` URLs, so every such check rejected as an unhandled
 * `TypeError` - and the cached copy was never replaced when the dataset changed. A `data:` URL
 * answers `HEAD` too, and is the same on every page load for the same dataset, so the check keeps
 * the cached copy until the dataset itself changes.
 */
function toDataUrl(data: unknown): Promise<string> {
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });
}

/**
 * Resolves a locale's dataset without any network request: a registered locale wins, then the
 * bundled `en`. Any other locale is unavailable, and the caller falls back to `en`.
 */
async function resolveLocaleData(locale: string): Promise<unknown> {
    const registered = registeredLocales.get(locale);
    if (registered) {
        return 'load' in registered ? registered.load() : registered.data;
    }
    if (locale === DEFAULT_LOCALE) {
        return loadEnLocale();
    }
    throw new Error(`Emoji locale '${locale}' is not registered`);
}

/** A dataset URL together with the locale whose data it actually serves. */
export interface EmojiDataSource {
    /** The locale the data belongs to: the requested one, or `'en'` after a fallback. */
    locale: string;
    url: string;
}

/**
 * Returns a `data:` URL serving the emoji dataset for `locale`, without any network request. The
 * page's CSP must allow `data:` in `connect-src` (or `default-src`), because `emoji-picker-element`
 * fetches the URL (see `toDataUrl`). Falls back to `'en'` on any
 * resolution failure (an unregistered locale, a registered loader that fails, etc); the result's
 * `locale` is then `'en'`, so the caller never files English data under the requested locale's
 * IndexedDB database.
 */
export async function getEmojiDataSourceUrl(locale: string = DEFAULT_LOCALE): Promise<EmojiDataSource> {
    const cached = cachedDataSources.get(locale);
    if (cached) {
        return cached;
    }

    // A registration made while this one loads (a lazy loader can take a whole chunk load)
    // replaces it: the outdated result is dropped and the locale is resolved again.
    const registration = registeredLocales.get(locale);
    const isOutdated = () => registeredLocales.get(locale) !== registration;

    let data: unknown;
    try {
        data = await resolveLocaleData(locale);
    } catch {
        if (isOutdated()) {
            return getEmojiDataSourceUrl(locale);
        }
        if (locale === DEFAULT_LOCALE) {
            throw new Error(`Failed to resolve default emoji locale '${DEFAULT_LOCALE}'`);
        }
        return getEmojiDataSourceUrl(DEFAULT_LOCALE);
    }

    const url = await toDataUrl(data);
    if (isOutdated()) {
        return getEmojiDataSourceUrl(locale);
    }
    const source: EmojiDataSource = { locale, url };
    cachedDataSources.set(locale, source);
    return source;
}
