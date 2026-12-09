## ArgoVault

ArgoVault stores encrypted password profiles on the device. Each profile has its own master password and optional biometric unlock. Its Android autofill service can save and fill logins in browsers and native apps. For a linked Android app, ArgoVault checks both the package name and its signing certificate. Users can also transfer an encrypted profile directly between devices on the same local network using a pairing code.

## Source and build

The requested application ID is `com.havelight.pypasswords`. The first build targets arm64-v8a, the architecture shipped upstream. The pinned commit adds English and Traditional Chinese Fastlane metadata to the 0.3.6 release. [Release notes](https://github.com/HaveLightII/ArgoVault/releases/tag/0.3.6) · [Changes since the release](https://github.com/HaveLightII/ArgoVault/compare/0.3.6...2e537c35345ae5f27542562635987b9676b84efd)

Please use F-Droid signing. The upstream APK uses the shared debug key bundled with uber-apk-signer. The recipe builds the Tauri CLI and the app from source and produces an unsigned APK.

## Public development history

The public GitHub repository was created on November 11, 2026. On December 9, 2026, when submission preparation began, GitHub reported 31 APK downloads across ten releases. These counts may include repeat downloads and developer testing. Please assess whether the project qualifies for the existing-users exception to the three-month criterion. [Repository history](https://api.github.com/repos/HaveLightII/ArgoVault) · [Release download counts](https://api.github.com/repos/HaveLightII/ArgoVault/releases?per_page=100)
