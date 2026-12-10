## ArgoVault

ArgoVault stores encrypted password profiles on the device. Each profile has its own master password and optional biometric unlock. Its Android autofill service can save and fill logins in browsers and native apps. For a linked Android app, ArgoVault checks both the package name and its signing certificate. Users can also transfer an encrypted profile directly between devices on the same local network using a pairing code.

## Source and build

The requested application ID is `com.havelight.pypasswords`. The first build is version 0.3.7 (version code 3007) and targets arm64-v8a, the architecture shipped upstream. The pinned commit is the 0.3.7 release tag, which includes the English and Traditional Chinese Fastlane metadata. [Release notes](https://github.com/HaveLightII/ArgoVault/releases/tag/0.3.7) · [Fastlane metadata at the tag](https://github.com/HaveLightII/ArgoVault/tree/0.3.7/fastlane/metadata/android)

Please use F-Droid signing. The upstream APK uses the shared debug key bundled with uber-apk-signer. The recipe builds the Tauri CLI and the app from source and produces an unsigned APK.

## Earlier request

A request for 0.3.6 was closed on December 9, 2026. The maintainer noted that the source repository had no Fastlane metadata and cited Quality Control point 6 of the inclusion policy. The metadata is now on the default branch and in the 0.3.7 release tag. [Earlier request](https://gitlab.com/fdroid/fdroiddata/-/merge_requests/61406)

## Public development history

The public GitHub repository was created on November 11, 2026, so it reaches three months of public development on February 11, 2027. On December 11, 2026, GitHub reported 34 APK downloads across eleven releases. These counts may include repeat downloads and developer testing. [Repository history](https://api.github.com/repos/HaveLightII/ArgoVault) · [Release download counts](https://api.github.com/repos/HaveLightII/ArgoVault/releases?per_page=100)
