# Sellaris in the app stores

Both apps open the live app at v.sellarisapp.com, so ordinary updates reach everyone without a new store release.
Inside them the "pay for a plan" buttons are hidden, because the stores do not allow paying for software plans there by other means.

## Android (Google Play)
1. Open a Google Play developer account.
2. Create the app "Sellaris", then upload `app-release.aab` to internal testing first.
3. In Play Console open Test and release, App integrity, and copy the **app signing** SHA-256.
4. Put it in `assetlinks.json` at `https://v.sellarisapp.com/.well-known/assetlinks.json` (see `assetlinks.example.json`). Until then the app shows an address bar.

To build again: raise `versionCode` in `android/app/build.gradle`, set `SELLARIS_KEY_FILE` and `SELLARIS_KEY_PASSWORD`, then run `gradle bundleRelease`.
Keep the upload key safe and private. It is never stored in this folder.

## iPhone and iPad (App Store)
This part needs a Mac with Xcode and an Apple developer account.
1. In `ios/`, run `npm install`, then `npx cap sync ios`, then `npx cap open ios`.
2. Choose your team under Signing. In the App Store create an app with the id `com.sellarisapp.app`.
3. For fingerprint clock-in, put your Team ID in `apple-app-site-association` (see the example file) at `https://v.sellarisapp.com/.well-known/apple-app-site-association`.
4. Product, Archive, then Distribute.

Apple sometimes refuses apps that mainly open a website. If that happens the next step is to add phone-only features, such as push alerts.

## What the stores will ask for
- Privacy page: https://sellarisapp.com/privacy/
- Deleting an account: https://sellarisapp.com/contact/?about=delete
- A test login for their reviewers. Use a made-up business, never a real customer's.
