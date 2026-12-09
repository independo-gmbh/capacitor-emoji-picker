import XCTest
@testable import EmojiPicker

private let defaultCloseButton = EmojiCloseButtonOptions(size: "large", position: "right", hidden: false)
private let defaultBackdrop = EmojiBackdropOptions(color: "#00000066", blur: 0)
private let autoOptions = EmojiPickerPresentOptions(
    presentation: "auto",
    closeButton: defaultCloseButton,
    backdrop: defaultBackdrop,
    dismissOnBackdropTap: true,
    theme: "system"
)

/// A presenter that never calls back, simulating a picker that is still active.
private final class PendingPresenter: EmojiPickerPresenter {
    var capturedCompletion: ((Result<EmojiPickerResult, EmojiPickerError>) -> Void)?

    func present(options: EmojiPickerPresentOptions, completion: @escaping (Result<EmojiPickerResult, EmojiPickerError>) -> Void) {
        capturedCompletion = completion
    }
}

final class EmojiPickerServiceTests: XCTestCase {
    func testSecondConcurrentPresentIsRejected() {
        let presenter = PendingPresenter()
        let service = EmojiPickerService(presenter: presenter)

        service.present(options: autoOptions) { _ in }

        let expectation = expectation(description: "second present rejected")
        service.present(options: autoOptions) { result in
            if case .failure(let error) = result {
                XCTAssertEqual(error.code, ErrorCodes.alreadyPresenting)
                expectation.fulfill()
            }
        }

        wait(for: [expectation], timeout: 1)
    }

    func testPresentAfterCompletionIsAllowedAgain() {
        let presenter = PendingPresenter()
        let service = EmojiPickerService(presenter: presenter)

        var firstEmoji: String?
        service.present(options: autoOptions) { result in
            if case .success(let pickerResult) = result {
                firstEmoji = pickerResult.emoji
            }
        }
        presenter.capturedCompletion?(.success(EmojiPickerResult(emoji: "😀")))
        XCTAssertEqual(firstEmoji, "😀")

        let expectation = expectation(description: "second present accepted")
        service.present(options: autoOptions) { result in
            if case .failure(let error) = result {
                XCTFail("expected no synchronous rejection, got \(error.code)")
            }
            expectation.fulfill()
        }

        presenter.capturedCompletion?(.success(EmojiPickerResult(emoji: nil)))
        wait(for: [expectation], timeout: 1)
    }

    func testAutoFallbackKeepsTheServiceBusyUntilTheWebResult() {
        let nativePresenter = PendingPresenter()
        let webFallbackPresenter = PendingPresenter()
        let service = EmojiPickerService(
            presenter: DispatchingEmojiPickerPresenter(nativePresenter: nativePresenter, webFallbackPresenter: webFallbackPresenter)
        )

        var firstResults: [Result<EmojiPickerResult, EmojiPickerError>] = []
        service.present(options: autoOptions) { firstResults.append($0) }
        nativePresenter.capturedCompletion?(.failure(EmojiPickerError(code: ErrorCodes.nativeUnavailable)))
        XCTAssertTrue(firstResults.isEmpty)

        var secondErrorCode: String?
        service.present(options: autoOptions) { result in
            if case .failure(let error) = result { secondErrorCode = error.code }
        }
        XCTAssertEqual(secondErrorCode, ErrorCodes.alreadyPresenting)

        webFallbackPresenter.capturedCompletion?(.success(EmojiPickerResult(emoji: "😀")))
        if case .success(let result)? = firstResults.last {
            XCTAssertEqual(result.emoji, "😀")
        } else {
            XCTFail("expected the web result, got \(firstResults)")
        }

        var thirdErrorCode: String?
        service.present(options: autoOptions) { result in
            if case .failure(let error) = result { thirdErrorCode = error.code }
        }
        XCTAssertNil(thirdErrorCode)
    }
}
