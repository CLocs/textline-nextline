# Google Play internal testing

How Textline reaches invited friends through Play's internal testing track. Written Dec 13, 2026. Related: [WIDGET.md](WIDGET.md#distribution).

Internal testing gets Textline to up to 100 invited friends through the Play Store, with automatic updates. The app stays invisible to everyone else: it can't be found in search, and there's no review wait.

## Steps

- [x] **Colin:** Sign up for a personal [Play Console](https://play.google.com/console/signup) account ($25 one time).
- [ ] **Colin:** Finish the account checks on the Play Console home page: verify identity (an ID upload, which can take a few days), declare trader status, sign in to the Play Console app on an Android phone, and verify the contact phone number. Create app stays greyed out until these pass.
- [x] **Claude:** Add release signing to the build config (`android/app/build.gradle` reads `android/keystore.properties`, which git ignores).
- [ ] **Colin:** Make the upload key with the command under Upload key, then back it up.
- [ ] **Claude:** Build the release bundle (`app-release.aab`).
- [ ] **Colin:** Create the app in Play Console: name it Textline, choose App, choose Free, and accept the declarations.
- [ ] **Colin:** Fill in App content with the answers below, and paste in the privacy policy link.
- [ ] **Colin:** Go to Testing, then Internal testing. Create a release, upload the `.aab`, and accept Play App Signing.
- [ ] **Colin:** Under the Testers tab, make an email list of friends' Google accounts. Copy the opt-in link and send it to them.
- [ ] **Colin:** Add the two signing fingerprints in Google Cloud, using the Google sign-in section at the end of this doc.
- [ ] **Colin:** Uninstall the old test copy from your phone, open the opt-in link, then install from Play.

For each later update, Claude bumps the version number and builds a new bundle. Then you upload it to the same internal testing track, and testers get it like any other app update.

## Upload key

The upload key proves to Play that a new bundle came from you. It lives outside the repo, so git can never pick it up. Google holds the real app-signing key through Play App Signing, so if the upload key is ever lost, Play support can reset it. That makes this lower-stakes than it sounds.

**Make it.** In PowerShell, run the two commands below. keytool asks for a password and a few name fields. Your name alone is fine, and you can leave the rest blank. Use the same password for the key when it asks.

```powershell
mkdir $HOME\keys
& "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -v -keystore $HOME\keys\textline-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

**Tell the build where it is.** Create `android\keystore.properties` in the repo with the four lines below and your real password. Git ignores this file once the config change is in.

```properties
storeFile=C:/Users/YOUR_USER/keys/textline-upload.jks
storePassword=YOUR_PASSWORD
keyAlias=upload
keyPassword=YOUR_PASSWORD
```

**Back it up.** Put `textline-upload.jks` and its password in your password manager. Most password managers can hold a file attachment. Also keep a second copy of the `.jks` file on a USB stick or in a private cloud folder. Never send the file or the password in chat, email, or a commit.

## Store listing

Only invited testers see this listing, so it stays plain and names no films. Screenshots should show the UI with Cue and the streak tile, not film stills or posters.

| Field | Text |
| --- | --- |
| App name (30 max) | Textline |
| Short description (80 max) | Guess the next line. Keep your daily streak going with friends. |
| Category | Word (Games), or Entertainment |
| Contact email | An address you're happy for testers to see |
| Website | https://textlinenextline.com |

**Full description**

> Textline is a small word game for a group of friends. You see a line of dialogue and guess what comes next.
>
> Play three lines a day to keep your streak alive. Cue, the little speech bubble on your home screen, shows your streak at a glance and nudges you before the day runs out.
>
> Send a line to a friend, play each other's mini-games, and compare streaks.
>
> Textline is invite-only and sign-in is with Google.

**Graphics Play asks for:** a 512 × 512 icon (Cue from `design/mascot-v1`), a 1024 × 500 feature graphic, and 2 to 8 phone screenshots. I can make the icon and feature graphic from the Cue SVGs.

## Privacy policy

Play needs this at a public link. The simplest home is a page on the site, such as `textlinenextline.com/privacy`. I can add that page once you OK it. The draft below matches what the API stores today. Fill in the contact email.

> **Textline privacy policy**
>
> Effective December 13, 2026.
>
> Textline is a small game for invited friends, run by Colin as an individual. This policy covers the website and the Android app.
>
> **What we collect.** When you sign in with Google or by email link, we store your email address and display name. If you add a profile photo, we store that too. As you play, we store your guesses, scores, streaks, the lines you star or love, your friends and groups, and the lines and chat messages you send to friends. If you opt in to the daily quote email, we store that choice.
>
> **What stays on your phone.** The Android app keeps your streak and today's line on the device for the home-screen tile, and it schedules streak reminders locally. These are not sent anywhere.
>
> **How we use it.** Only to run the game: sign you in, save your progress, show friends your streak and shared lines, and send the emails you asked for. There are no ads, no analytics trackers, and nothing is sold or shared for marketing.
>
> **Who processes it.** Cloudflare hosts the site and the data. Google handles Google sign-in. Resend sends sign-in and daily emails.
>
> **Who can see it.** Friends you connect with can see your display name, photo, streak, and what you send them. Nobody else can.
>
> **Deleting your data.** Email \[CONTACT EMAIL\] from your account address. We'll delete your account and its data within 30 days.
>
> **Children.** Textline is not meant for children under 13.
>
> **Changes.** If this policy changes, we'll update the date above.
>
> **Contact.** \[CONTACT EMAIL\]

## App content answers

These go in Play Console under Policy, then App content. Answer honestly. Film dialogue can include swearing, so the rating says so, and an adult audience keeps the app out of Play's stricter rules for children's apps.

| Form | Answer |
| --- | --- |
| Privacy policy | The link from the Privacy policy section |
| Ads | No, the app has no ads |
| App access | Some functionality is restricted. Note: "Sign in with Google is required. Textline is invite-only for friends." |
| Target audience | 18 and over only |
| Content rating category | Game (trivia and word) |
| Violence, sexual content, drugs, gambling | No |
| Language | Yes, some quotes from films may contain strong language |
| Users can interact or exchange content | Yes, invited friends can send lines and chat messages |
| Shares user location | No |
| Digital purchases | No |
| News, health, financial, or government app | No |
| Exact alarms, if asked | Used for the noon, 10:00 PM, and 11:30 PM streak reminders, which the user turns on |

### Data safety (not needed yet)

Google doesn't require this form while the app is only on internal testing ([Play help](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en)). Here are the answers for when it widens.

| Data type | Collected | Shared | Why | Optional |
| --- | --- | --- | --- | --- |
| Email address | Yes | No | Account management, app functionality | Required |
| Name (display name) | Yes | No | App functionality | Required |
| Photos (profile photo) | Yes | No | App functionality | Optional |
| Messages (lines and chats to friends) | Yes | No | App functionality | Optional |
| App interactions (guesses, scores, streaks) | Yes | No | App functionality | Required |

Other answers: data is encrypted in transit (HTTPS), and users can ask for deletion by email. Widening past internal testing will also need an account deletion link, and the API has no delete-account route yet.

## Google sign-in fingerprints

Continue with Google in the app only works for builds whose signing fingerprint Google Cloud knows. Play re-signs the app with its own key, so the Play build needs its own entry. Skip this and sign-in fails in the Play build, even though the website still works. No code change is needed.

1. In Play Console, open the app, then Test and release, then App integrity, then App signing. Copy the **SHA-1** under App signing key certificate, and the **SHA-1** under Upload key certificate.
2. In [Google Cloud Console](https://console.cloud.google.com/), choose the same project that holds the web sign-in client. Go to APIs & Services, then Credentials, then Create credentials, then OAuth client ID.
3. Choose Android as the type. Enter `com.textlinenextline.app` as the package name and paste the first SHA-1. Click Create.
4. Repeat step 3 with the second SHA-1.
5. Still in APIs & Services, open the OAuth consent screen. If its status is Testing, add each friend's Google address as a test user. If it says In production, there's nothing to do.
