import XCTest
@testable import EmojiPicker

final class EmojiPickerPresentOptionsTests: XCTestCase {
    func testSanitizedLocaleKeepsLocaleCodes() {
        XCTAssertEqual(EmojiPickerPresentOptions.sanitizedLocale("de"), "de")
        XCTAssertEqual(EmojiPickerPresentOptions.sanitizedLocale("zh-hant"), "zh-hant")
        XCTAssertEqual(EmojiPickerPresentOptions.sanitizedLocale("en_GB"), "en_GB")
    }

    func testSanitizedLocaleDropsValuesThatAreNotLocaleCodes() {
        // The value ends up inside a hand-built JSON object inside a single-quoted JS string.
        XCTAssertNil(EmojiPickerPresentOptions.sanitizedLocale("de'); alert(1); ('"))
        XCTAssertNil(EmojiPickerPresentOptions.sanitizedLocale("de\\"))
        XCTAssertNil(EmojiPickerPresentOptions.sanitizedLocale(""))
        XCTAssertNil(EmojiPickerPresentOptions.sanitizedLocale("a-very-long-locale-code-that-is-not-real-at-all"))
        XCTAssertNil(EmojiPickerPresentOptions.sanitizedLocale(NSNumber(value: 42)))
        XCTAssertNil(EmojiPickerPresentOptions.sanitizedLocale(nil))
    }

    func testSanitizedSkinToneKeepsWholeNumbersFromZeroToFive() {
        XCTAssertEqual(EmojiPickerPresentOptions.sanitizedSkinTone(NSNumber(value: 0)), 0)
        XCTAssertEqual(EmojiPickerPresentOptions.sanitizedSkinTone(NSNumber(value: 2)), 2)
        XCTAssertEqual(EmojiPickerPresentOptions.sanitizedSkinTone(NSNumber(value: 5)), 5)
        XCTAssertEqual(EmojiPickerPresentOptions.sanitizedSkinTone(NSNumber(value: 3.0)), 3)
    }

    func testSanitizedSkinToneDropsEverythingElse() {
        XCTAssertNil(EmojiPickerPresentOptions.sanitizedSkinTone(NSNumber(value: 6)))
        XCTAssertNil(EmojiPickerPresentOptions.sanitizedSkinTone(NSNumber(value: -1)))
        XCTAssertNil(EmojiPickerPresentOptions.sanitizedSkinTone(NSNumber(value: 2.5)))
        XCTAssertNil(EmojiPickerPresentOptions.sanitizedSkinTone("2"))
        XCTAssertNil(EmojiPickerPresentOptions.sanitizedSkinTone(NSNumber(value: true)))
        XCTAssertNil(EmojiPickerPresentOptions.sanitizedSkinTone(nil))
    }
}
