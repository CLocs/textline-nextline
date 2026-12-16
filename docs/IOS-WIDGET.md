# iOS streak widget: plan

The iPhone version of the Android home tile: Cue, the big streak number on the ticket stub, and the mood that changes at 10:00 PM, 11:30 PM and midnight. This is a plan. No code has changed.

Roadmap: [2.12](ROADMAP.md#212-home-widget), step 2 in [WIDGET.md](WIDGET.md). Reminders on iOS are step 3 in [STREAK.md](STREAK.md).

## Short answer

Yes, it is feasible, and most of the hard thinking is already done on Android. The same shape works on iOS: a Capacitor iOS app that loads `https://textlinenextline.com`, plus a WidgetKit extension that draws the tile. The Swift is small. The real costs are outside the code: a Mac, an Apple Developer account, and TestFlight.

A website cannot make an iPhone widget. Add to Home Screen gives an icon, not a widget.

## What you need

| Need | Why | Cost |
| --- | --- | --- |
| A Mac that runs Xcode 27 | Capacitor 9 needs Xcode 27 or later to build for iOS. Windows cannot build or sign an iPhone app. | Your own or a borrowed Mac, a Mac mini, or a rented cloud Mac by the month |
| Apple Developer Program, individual | Needed for App Groups (how the app hands the streak to the widget), for signing, and for TestFlight | $99 a year |
| An iPhone | To check the tile on a real home screen. The simulator is fine for layout, not for the 10 PM change. | One you or a friend has |
| A Google Cloud iOS OAuth client | For native Google sign-in, like the Android client | Free |

Xcode Cloud comes with the Developer Program (25 hours a month) and can build and upload to TestFlight without a Mac on your desk. It does not replace a Mac for setting up the widget target and looking at it in the simulator, so treat it as a later convenience.

## How it maps from Android

| Android today | iOS equivalent |
| --- | --- |
| `StreakWidget` + `RemoteViews` layouts (narrow and wide) | A WidgetKit extension in SwiftUI: small (Cue + count) and medium (adds the line of the day) |
| `WidgetStore` in SharedPreferences | App Group `UserDefaults` (`group.com.textlinenextline.app`), readable by both the app and the widget. The session token goes in a shared Keychain group. |
| `WidgetPageReader` reading `localStorage` and the Home card | The same JavaScript, injected into the WKWebView, posting to a `WKScriptMessageHandler` |
| `WidgetBridgePlugin.setTile` | The same Capacitor plugin name, written in Swift, so the site needs no change |
| `CueMood.java` | `CueMood.swift`, the same rules: done, asleep, urgent from 23:30, worried from 22:00, else waiting |
| `WidgetFade` alarms at 22:00, 23:30, midnight | A timeline. The widget hands iOS entries for now, 22:00, 23:30 and the next midnight, and iOS swaps them on time. No alarms needed. |
| `refreshStreak` calling `/api/daily/streak` | The same call inside the timeline provider. iOS limits background refreshes (roughly a few dozen a day), which is plenty here. |
| `ReminderScheduler` (two local notifications) | `UNCalendarNotificationTrigger` at 22:00 and 23:30. Simpler than Android: no exact alarm permission. |
| `ShellSignIn` (Credential Manager) | Google Sign-In for iOS SDK. Google blocks its web sign-in inside an app web view on iOS too. |
| Cue vector drawables | The `design/mascot-v1` SVGs in the widget's asset catalog |

The timeline is the nice part. Every mood change is known in advance, so the tile turns amber at 10 PM and coral at 11:30 PM even if the phone never wakes the app.

## Risks to know about

- **Sign-in rules.** Apple's guideline 4.8 says an app that offers Google sign-in must also offer an equally private option, usually Sign in with Apple. TestFlight with a few invited friends is unlikely to be held to that hard, but the first external TestFlight build is reviewed against the guidelines, and the App Store would require it. Plan on Sign in with Apple before anything wider.
- **"Just a website" review.** Apple can reject apps that are only a web view (guideline 4.2). The native widget, reminders and sign-in are what make this more than a wrapper. This matters for external TestFlight review and the App Store, not for internal testing.
- **The API must accept the iOS client.** `/api/auth/google` checks the Google token's audience. The iOS client ID has to be added to what it accepts.
- **Three copies of the mood rules.** `cueMood.ts`, `CueMood.java` and `CueMood.swift` must agree. A small shared table of test cases (time, last finish, expected mood) keeps them honest.
- **Rights.** TestFlight keeps this low profile, like Play internal testing. Invite friends by email. Do not turn on the TestFlight public link, which anyone can pass around. The App Store is a public listing and needs the [COPYRIGHT.md](COPYRIGHT.md) question settled first.

## TestFlight for friends

TestFlight is the iOS version of Play internal testing.

- **Internal testers:** up to 100 people, but each must be a user on your App Store Connect team. No review. Awkward for friends, fine for you.
- **External testers:** up to 10,000, invited by email. The first build of each version goes to App Review, usually a day or so. Later builds often skip a full review.
- Each build runs for 90 days, then testers need a newer one.

For friends, external testers by email is the right ring.

## Alternatives

1. **Web only (installed site).** No widget at all. iOS does allow web push for a site added to the home screen (iOS 16.4 and newer), so the 10 PM and 11:30 PM reminders could come from the site. That needs server push, which the roadmap has kept off for now. Good for reminders, useless for the tile.
2. **Scriptable widget.** The free Scriptable app can draw a home-screen widget from a short script that calls `/api/daily/streak`. No Mac, no $99. But each friend installs Scriptable, pastes a script and a session token, and the look is limited. A stopgap for you alone, not for friends.
3. **Free Apple account, your phone only.** Xcode can install on your own iPhone without paying, but the install lapses every 7 days and cannot go to friends. Still needs a Mac.
4. **The plan below.** The only route that gives friends a real Cue tile.

## Plan

Effort is focused working time. "Your hands" marks steps only you can do: accounts, payment, identity checks, anything on the Mac or phone.

| Phase | What | Effort | Your hands |
| --- | --- | --- | --- |
| 0. Accounts | Enroll in the Apple Developer Program (identity check can take a day or two). Line up a Mac with Xcode 27 and an iPhone. | 1–2 h plus waiting | Yes, all of it |
| 1. iOS shell | Add `@capacitor/ios`, `npx cap add ios`, same app id. App loads the site and opens on a phone. Add `ios:sync` and `ios:open` scripts. | ½ day | Run Xcode on the Mac, pick your team for signing |
| 2. Sign-in | Google Sign-In SDK, the same `Continue with Google` button swap, token traded at `/api/auth/google`. iOS OAuth client in Google Cloud. API accepts the iOS client ID. | 1–1½ days | Create the OAuth client; deploy the API change |
| 3. Bridge and storage | App Group, shared Keychain, the page reader in Swift, `WidgetBridge` plugin in Swift. | 1 day | Turn on App Groups in the developer portal (Xcode can do it for you) |
| 4. Widget | WidgetKit target, `CueMood.swift`, small and medium tiles, mood colors, Cue assets, the 22:00 / 23:30 / midnight timeline, API refresh, tap opens Home. Shared mood test cases. | 2–3 days | Add the widget on your phone and live with it for a couple of evenings |
| 5. Reminders | Local notifications at 22:00 and 23:30, cleared when today is done. | ½ day | Allow notifications on the phone |
| 6. TestFlight | App Store Connect record, privacy policy link (`site/privacy.html`), archive and upload, external group by email. | ½–1 day plus review | Yes: App Store Connect forms, upload, inviting friends |
| Later | Sign in with Apple, lock-screen widget, App Store listing if the rights question is settled. | 1–2 days | Decide |

Total: about 6 to 9 working days of build time, plus the waiting on Apple. Phases 1 to 5 can be written from Windows, but each has to be built and checked on the Mac.

## Not decided

- Which Mac: buy, borrow, or rent.
- Whether you have an iPhone to test on, or which friend does.
- Whether to add Sign in with Apple before the first external TestFlight build or wait to see if review asks.
