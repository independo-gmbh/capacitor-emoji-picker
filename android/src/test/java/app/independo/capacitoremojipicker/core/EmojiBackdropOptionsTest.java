package app.independo.capacitoremojipicker.core;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

public class EmojiBackdropOptionsTest {

    @Test
    public void expandsShorthandRgbToOpaqueColor() {
        assertEquals(0xFFFF0000, EmojiBackdropOptions.toColorInt("#F00"));
    }

    @Test
    public void treatsSixDigitHexAsOpaque() {
        assertEquals(0xFF112233, EmojiBackdropOptions.toColorInt("#112233"));
    }

    @Test
    public void reordersEightDigitHexAlphaToAndroidArgb() {
        // #RRGGBBAA -> Android's 0xAARRGGBB.
        assertEquals(0xAA112233, EmojiBackdropOptions.toColorInt("#112233AA"));
    }

    @Test
    public void sanitizeBlurKeepsFractionalValues() {
        assertEquals(8.5, EmojiBackdropOptions.sanitizeBlur(8.5), 0.0);
    }

    @Test
    public void sanitizeBlurAcceptsIntegers() {
        assertEquals(8.0, EmojiBackdropOptions.sanitizeBlur(8), 0.0);
    }

    @Test
    public void sanitizeBlurClampsNegativeValuesToZero() {
        assertEquals(0.0, EmojiBackdropOptions.sanitizeBlur(-3), 0.0);
    }

    @Test
    public void sanitizeBlurMapsNonFiniteValuesToZero() {
        assertEquals(0.0, EmojiBackdropOptions.sanitizeBlur(Double.NaN), 0.0);
        assertEquals(0.0, EmojiBackdropOptions.sanitizeBlur(Double.POSITIVE_INFINITY), 0.0);
    }

    @Test
    public void sanitizeBlurMapsNonNumbersToZero() {
        assertEquals(0.0, EmojiBackdropOptions.sanitizeBlur("8"), 0.0);
        assertEquals(0.0, EmojiBackdropOptions.sanitizeBlur(null), 0.0);
    }
}
