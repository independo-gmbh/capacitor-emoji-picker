import Foundation

/// Picks between the native and web-fallback presenters by `options.presentation`, so
/// `EmojiPickerService`'s single concurrency guard covers both paths uniformly - from its point
/// of view this is just another `EmojiPickerPresenter`.
///
/// `"web"` goes straight to the web presenter. Anything else is `"auto"`: the native picker
/// first, then the web picker if native reports `NATIVE_UNAVAILABLE`. A dismissal
/// (`emoji == nil`) and every other outcome are passed through, so cancellation never triggers
/// the fallback.
final class DispatchingEmojiPickerPresenter: EmojiPickerPresenter {
    private let nativePresenter: EmojiPickerPresenter
    private let webFallbackPresenter: EmojiPickerPresenter

    init(nativePresenter: EmojiPickerPresenter, webFallbackPresenter: EmojiPickerPresenter) {
        self.nativePresenter = nativePresenter
        self.webFallbackPresenter = webFallbackPresenter
    }

    func present(options: EmojiPickerPresentOptions, completion: @escaping (Result<EmojiPickerResult, EmojiPickerError>) -> Void) {
        if options.presentation == "web" {
            webFallbackPresenter.present(options: options, completion: completion)
            return
        }

        nativePresenter.present(options: options) { [webFallbackPresenter] result in
            if case .failure(let error) = result, error.code == ErrorCodes.nativeUnavailable {
                webFallbackPresenter.present(options: options, completion: completion)
            } else {
                completion(result)
            }
        }
    }
}
