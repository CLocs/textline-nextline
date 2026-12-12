# Home widget

The tile on the phone home screen that shows the daily streak, whether today is done, and the day’s line. Duolingo keeps a streak visible without opening the app. That glance is why a native shell exists.

Add to Home Screen already pins the PWA. A website cannot draw a widget. Android draws the tile in the shell. iOS needs a WidgetKit extension in an App Store build. The site only feeds the data.

Roadmap: [2.12](ROADMAP.md#212-home-widget). The Android shell is in the repo and loads `https://textlinenextline.com`. A debug APK is not a store listing. iOS, push, and offline are still later. The 10:00 PM and 11:30 PM reminders are local notifications in [2.14](ROADMAP.md#214-streak-presence), not server push.

## Order

1. Android tile in a thin shell. Three facts, for a signed-in player: streak, done today or not, the day’s line. The shell is `android/` (Capacitor). The tile is `StreakWidget`. Opening the app on Home writes the tile. A later site deploy lets Home push the full line through `WidgetBridge`. Until then the shell reads the streak and the line of the day off the page that is already live.
2. The same tile on iOS. WidgetKit beside the web view.
3. Push, offline, and store polish wait until the tile is real on a phone.

## Not decided

- What the tile shows when nobody is signed in — for now it says Sign in. With no saved tile it says Open the app.
- A countdown (“till next time”) or only done / not yet. The streak today is a calendar day, and the tile says Done today or Not yet.
- What the tile shows when the API is unreachable — it keeps the last good streak and line.
