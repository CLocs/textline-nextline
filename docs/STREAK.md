# Streak presence

The daily streak should feel like the thing you came to protect. Duolingo puts the streak in a large card and gives it a character: happy when the day is done, angry when you are cutting it close. The same idea here is a card on Home, then reminders from the Android shell at noon and before local midnight.

Roadmap: [2.14](ROADMAP.md#214-streak-presence). The home-screen tile is a different surface: [2.12](ROADMAP.md#212-home-widget).

## Already true

Home shows the streak as one mark in the record banner, next to the other counts. Finishing the three daily quotes marks the day done. The day is the phone’s local calendar day.

The Android shell schedules local notifications on the phone’s clock when today is not done. Finishing the three quotes cancels today’s remaining times and queues tomorrow, so a streak finished in one sitting can still notify the next noon. A site left in a browser tab will not reliably fire at noon or 10 PM. The character is not built. The reminders have not been checked on a phone.

## Order

1. The streak widget is half the width of the Home record card, centered at the top. The day count is the large type. A small character sits with it. Happy when today is done. Angry when it is late and today is still open. The other marks stay smaller, under the widget. The card is on Home. The character is not built.
2. The Android shell schedules local notifications when today is not done: noon (“Today's three quotes”), 10:00 PM (“2 hours left”), and 11:30 PM (“30 minutes left”). Finishing the three quotes cancels today’s remaining times and queues tomorrow’s three. The clock is the phone’s. Done in the repo, not checked on a phone.
3. The same times on iOS, after the Android reminders are real on a phone.

## Not this

Server push, a Play listing, and the home-screen tile stay on 2.12. The character is not a second widget.
