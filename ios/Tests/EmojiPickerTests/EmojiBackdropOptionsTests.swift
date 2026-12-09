import XCTest
@testable import EmojiPicker

final class EmojiBackdropOptionsTests: XCTestCase {
    func testSanitizedBlurKeepsFractionalValues() {
        XCTAssertEqual(EmojiBackdropOptions.sanitizedBlur(8.5), 8.5)
    }

    func testSanitizedBlurAcceptsIntegers() {
        XCTAssertEqual(EmojiBackdropOptions.sanitizedBlur(NSNumber(value: 8)), 8)
    }

    func testSanitizedBlurClampsNegativeValuesToZero() {
        XCTAssertEqual(EmojiBackdropOptions.sanitizedBlur(-3), 0)
    }

    func testSanitizedBlurMapsNonFiniteValuesToZero() {
        XCTAssertEqual(EmojiBackdropOptions.sanitizedBlur(Double.nan), 0)
        XCTAssertEqual(EmojiBackdropOptions.sanitizedBlur(Double.infinity), 0)
    }

    func testSanitizedBlurMapsNonNumbersToZero() {
        XCTAssertEqual(EmojiBackdropOptions.sanitizedBlur("8"), 0)
        XCTAssertEqual(EmojiBackdropOptions.sanitizedBlur(true), 0)
        XCTAssertEqual(EmojiBackdropOptions.sanitizedBlur(nil), 0)
    }
}
