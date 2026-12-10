package app.independo.capacitoremojipicker.core;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import org.junit.Test;

public class EmojiPickerPresentOptionsTest {

    @Test
    public void sanitizeLocaleKeepsLocaleCodes() {
        assertEquals("de", EmojiPickerPresentOptions.sanitizeLocale("de"));
        assertEquals("zh-hant", EmojiPickerPresentOptions.sanitizeLocale("zh-hant"));
        assertEquals("en_GB", EmojiPickerPresentOptions.sanitizeLocale("en_GB"));
    }

    @Test
    public void sanitizeLocaleDropsValuesThatAreNotLocaleCodes() {
        // The value ends up inside a hand-built JSON object inside a single-quoted JS string.
        assertNull(EmojiPickerPresentOptions.sanitizeLocale("de'); alert(1); ('"));
        assertNull(EmojiPickerPresentOptions.sanitizeLocale("de\\"));
        assertNull(EmojiPickerPresentOptions.sanitizeLocale(""));
        assertNull(EmojiPickerPresentOptions.sanitizeLocale("a-very-long-locale-code-that-is-not-real-at-all"));
        assertNull(EmojiPickerPresentOptions.sanitizeLocale(42));
        assertNull(EmojiPickerPresentOptions.sanitizeLocale(null));
    }

    @Test
    public void sanitizeSkinToneKeepsWholeNumbersFromZeroToFive() {
        assertEquals(Integer.valueOf(0), EmojiPickerPresentOptions.sanitizeSkinTone(0));
        assertEquals(Integer.valueOf(2), EmojiPickerPresentOptions.sanitizeSkinTone(2));
        assertEquals(Integer.valueOf(5), EmojiPickerPresentOptions.sanitizeSkinTone(5));
        assertEquals(Integer.valueOf(3), EmojiPickerPresentOptions.sanitizeSkinTone(3.0));
    }

    @Test
    public void sanitizeSkinToneDropsEverythingElse() {
        assertNull(EmojiPickerPresentOptions.sanitizeSkinTone(6));
        assertNull(EmojiPickerPresentOptions.sanitizeSkinTone(-1));
        assertNull(EmojiPickerPresentOptions.sanitizeSkinTone(2.5));
        assertNull(EmojiPickerPresentOptions.sanitizeSkinTone("2"));
        assertNull(EmojiPickerPresentOptions.sanitizeSkinTone(true));
        assertNull(EmojiPickerPresentOptions.sanitizeSkinTone(null));
    }
}
