# Home widget

The tile on the phone home screen that shows the daily streak, whether today is done, and the day’s line. Duolingo keeps a streak visible without opening the app. That glance is why a native shell exists.

Add to Home Screen already pins the PWA. A website cannot draw a widget. Android draws the tile in the shell. iOS needs a WidgetKit extension in an App Store build. The site only feeds the data.

Roadmap: [2.12](ROADMAP.md#212-home-widget). The Android shell is in the repo and loads `https://textlinenextline.com`. A debug APK is not a store listing. iOS, push, and offline are still later. The noon, 10:00 PM, and 11:30 PM reminders are local notifications in [2.14](ROADMAP.md#214-streak-presence), not server push.

## On the Android tile

Signed in, the tile shows the streak count, Done today or Not yet, and the day’s line. Signed out, it says Sign in. With no saved tile, it says Open the app. If the streak API is unreachable, the tile keeps the last good streak and line. The day is the phone’s calendar day and ends at local midnight.

Opening the app on Home writes the tile through `WidgetBridge`. Finishing today’s three quotes writes it again. The shell also reads the streak and the line off the Home page that is already open, so that read does not wait on a site deploy. The tile has not been checked on a phone.

## Order

1. Android tile in the shell. Done in the repo, not checked on a phone.
2. The same tile on iOS. WidgetKit beside the web view.
3. Push, offline, and store polish wait until the tile is real on a phone.

## Prove this iteration

There is no APK in the repo. This machine has no JDK and no Android Studio, so one has not been built.

1. Install Android Studio. It brings the JDK and the SDK.
2. From this checkout, including the uncommitted shell changes, run `npm run android:open`, or `cd android && ./gradlew :app:assembleDebug`.
3. The file is `android/app/build/outputs/apk/debug/app-debug.apk`.
4. Send that file to one phone. Allow install from that source.
5. Open Textline and sign in. The app loads `https://textlinenextline.com`. Long-press the home screen, choose Widgets, and add **Daily streak**. It should show the streak, Done today or Not yet, and the day’s line.
6. Allow notifications. On Android 12 and newer, also allow Alarms & reminders for Textline, or the two times can arrive late.
7. With today still open, set the phone clock to 9:59 PM and confirm the 10:00 notification, then set the clock back. Finish today’s three. The 11:30 reminder should be gone, and the tile should say Done today.

The shell reads the streak off the page it already has open, so this check does not wait on a deploy of this branch. A later deploy makes the site call the same reminder bridge.

## Distribution

1. **This phone.** The debug APK above. Its signature belongs to the machine that built it. A rebuild on another computer will not update that install.
2. **A few invites.** One release APK, signed with a keystore you keep, sent as a file. Every later build uses that same key, or the phone has to uninstall first. There is no update channel. Stay here while you can still talk to every installer.
3. **A list.** Play Console internal testing: an email list and an opt-in link, with updates through Play. That needs a Play account, an Android App Bundle, and a privacy policy on the listing. It is not a public launch. Closed testing is the wider ring. Production is the public listing.
4. **iOS.** There is no APK for an iPhone. TestFlight, then the App Store, and the tile is a WidgetKit extension.

The installed site stays how everyone else opens Textline. Server push stays off this ladder.

## Not decided

- A countdown (“till next time”). The tile says Done today or Not yet.
