import XCTest
@testable import EmojiPicker

private let closeButton = EmojiCloseButtonOptions(size: "medium", position: "right", hidden: false)
private let defaultBackdrop = EmojiBackdropOptions(color: "#00000066", blur: 0)

private func options(presentation: String) -> EmojiPickerPresentOptions {
    EmojiPickerPresentOptions(
        presentation: presentation,
        closeButton: closeButton,
        backdrop: defaultBackdrop,
        dismissOnBackdropTap: true,
        theme: "system"
    )
}

/// Settles every call synchronously with a preset outcome.
private final class RecordingPresenter: EmojiPickerPresenter {
    private let outcome: Result<EmojiPickerResult, EmojiPickerError>
    var callCount = 0

    init(_ outcome: Result<EmojiPickerResult, EmojiPickerError>) {
        self.outcome = outcome
    }

    static func resolving(_ emoji: String?) -> RecordingPresenter {
        RecordingPresenter(.success(EmojiPickerResult(emoji: emoji)))
    }

    static func failing(_ code: String) -> RecordingPresenter {
        RecordingPresenter(.failure(EmojiPickerError(code: code)))
    }

    func present(options: EmojiPickerPresentOptions, completion: @escaping (Result<EmojiPickerResult, EmojiPickerError>) -> Void) {
        callCount += 1
        completion(outcome)
    }
}

private final class Outcomes {
    var results: [Result<EmojiPickerResult, EmojiPickerError>] = []

    var emoji: String? {
        if case .success(let result)? = results.last { return result.emoji }
        return nil
    }

    var errorCode: String? {
        if case .failure(let error)? = results.last { return error.code }
        return nil
    }
}

final class DispatchingEmojiPickerPresenterTests: XCTestCase {
    private func present(
        _ presentation: String,
        native: RecordingPresenter,
        web: RecordingPresenter
    ) -> Outcomes {
        let outcomes = Outcomes()
        DispatchingEmojiPickerPresenter(nativePresenter: native, webFallbackPresenter: web)
            .present(options: options(presentation: presentation)) { outcomes.results.append($0) }
        return outcomes
    }

    func testRoutesAutoToTheNativePresenter() {
        let native = RecordingPresenter.resolving("😀")
        let web = RecordingPresenter.resolving("🎉")

        let outcomes = present("auto", native: native, web: web)

        XCTAssertEqual(native.callCount, 1)
        XCTAssertEqual(web.callCount, 0)
        XCTAssertEqual(outcomes.emoji, "😀")
    }

    func testRoutesWebToTheWebFallbackPresenter() {
        let native = RecordingPresenter.resolving("😀")
        let web = RecordingPresenter.resolving("🎉")

        let outcomes = present("web", native: native, web: web)

        XCTAssertEqual(native.callCount, 0)
        XCTAssertEqual(web.callCount, 1)
        XCTAssertEqual(outcomes.emoji, "🎉")
    }

    func testAutoFallsBackToWebWhenNativeIsUnavailable() {
        let native = RecordingPresenter.failing(ErrorCodes.nativeUnavailable)
        let web = RecordingPresenter.resolving("😀")

        let outcomes = present("auto", native: native, web: web)

        XCTAssertEqual(native.callCount, 1)
        XCTAssertEqual(web.callCount, 1)
        XCTAssertEqual(outcomes.results.count, 1)
        XCTAssertEqual(outcomes.emoji, "😀")
    }

    func testAutoDoesNotFallBackOnCancellation() {
        let native = RecordingPresenter.resolving(nil)
        let web = RecordingPresenter.resolving("😀")

        let outcomes = present("auto", native: native, web: web)

        XCTAssertEqual(web.callCount, 0)
        XCTAssertEqual(outcomes.results.count, 1)
        XCTAssertNil(outcomes.emoji)
        XCTAssertNil(outcomes.errorCode)
    }

    func testAutoReportsTheWebErrorWhenTheFallbackFails() {
        let native = RecordingPresenter.failing(ErrorCodes.nativeUnavailable)
        let web = RecordingPresenter.failing(ErrorCodes.webUnavailable)

        let outcomes = present("auto", native: native, web: web)

        XCTAssertEqual(outcomes.results.count, 1)
        XCTAssertEqual(outcomes.errorCode, ErrorCodes.webUnavailable)
    }

    func testWebDoesNotFallBackToNative() {
        let native = RecordingPresenter.resolving("😀")
        let web = RecordingPresenter.failing(ErrorCodes.webUnavailable)

        let outcomes = present("web", native: native, web: web)

        XCTAssertEqual(native.callCount, 0)
        XCTAssertEqual(outcomes.errorCode, ErrorCodes.webUnavailable)
    }

    func testUnknownPresentationIsTreatedAsAuto() {
        let native = RecordingPresenter.failing(ErrorCodes.nativeUnavailable)
        let web = RecordingPresenter.resolving("😀")

        let outcomes = present("native", native: native, web: web)

        XCTAssertEqual(native.callCount, 1)
        XCTAssertEqual(web.callCount, 1)
        XCTAssertEqual(outcomes.emoji, "😀")
    }
}
