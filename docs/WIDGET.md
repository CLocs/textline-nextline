# Home widget

The tile on the phone home screen that shows the daily streak, whether today is done, and the day’s line. Duolingo keeps a streak visible without opening the app. That glance is why a native shell exists.

Add to Home Screen already pins the PWA. A website cannot draw a widget. Android draws the tile in the shell. iOS needs a WidgetKit extension in an App Store build. The site only feeds the data.

Roadmap: [2.12](ROADMAP.md#212-home-widget). The Android shell is in the repo and loads `https://textlinenextline.com`. A debug APK is not a store listing. iOS, push, and offline are still later. The 10:00 PM and 11:30 PM reminders are local notifications in [2.14](ROADMAP.md#214-streak-presence), not server push.

## On the Android tile

Signed in, the tile shows the streak count, Done today or Not yet, and the day’s line. Signed out, it says Sign in. With no saved tile, it says Open the app. If the streak API is unreachable, the tile keeps the last good streak and line. The day is the phone’s calendar day and ends at local midnight.

Opening the app on Home writes the tile through `WidgetBridge`. Finishing today’s three quotes writes it again. The shell also reads the streak and the line off the Home page that is already open, so that read does not wait on a site deploy. The tile has not been checked on a phone.

## Order

1. Android tile in the shell. Done in the repo, not checked on a phone.
2. The same tile on iOS. WidgetKit beside the web view.
3. Push, offline, and store polish wait until the tile is real on a phone.

## Not decided

- A countdown (“till next time”). The tile says Done today or Not yet.
