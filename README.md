# OG Life

A shared calendar and shopping list app for couples, kept in notebooks on a bookshelf. Plans are events, which have a day, or to-dos, which can be done on any day of their week. The Calendar holds them on two pages: Month (a month and the day chosen in it) and Agenda (to read and to tick off: the to-dos of this week, then everything from today on). A reminder has a day and a time, when both people get an alert, and stands among the plans of its day. Built with React + TypeScript + Vite, deployed as a PWA on Vercel, with optional Android native app for home screen widgets.

Goals have a book of their own: for a day, for any day of a week or a month, or something to aim for. Only their writer can see them, unless they are shared with the partner.

Ticked goals build brick pictures on the shelves around the books: today's to the left, this week's below, and one of your own for the month to the right. A swipe looks around, and a tap puts in what has been earned. Finished ones go in the picture album, which has the shelf at the bottom to itself. How goals become bricks is in `src/lib/bricks`, the pictures themselves are in `src/scene/bricks`, and `test/shelf` shows them with made-up goals.

The Notes book has a contents page that writes itself, and a page for each note that both people can write on at the same time. A note that is torn out can be put back for 30 days.

## Quick Start (Web)

```bash
npm install
npm run dev
```

Create a `.env` file:

```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_SITE_URL=https://your-vercel-url.vercel.app
VITE_ONESIGNAL_APP_ID=your-onesignal-app-id
```

### Checks

```bash
npm run lint
npm test        # save queue, undo, recurrence and list parsing
npm run build
```

### Saving and offline use

The Shopping book sorts what is written by aisle (`src/lib/shopping/aisleOf.ts`, from the words in `aisleWords.ts`), in the order each person walks their shop. A thing keeps its row for good: crossing it out or circling it only says whether it is on the list, so its amount and aisle are there the next time.

Calendar changes, ticked-off events, reminders, goals and shopping changes appear at once and go into a queue on the device (`src/lib/outbox.ts`). The queue is sent in order, retried after a dropped connection, and survives a reload. If the server refuses a change, it is undone on screen and named in a message. The last loaded lists are kept in `localStorage`, so the app opens without a connection. Signing out clears both.

A note is kept on the device with every letter (`src/lib/notes/saving`) and sent a moment later, with the version it was written on. If the other person saved first, both versions are put together line by line (`merge.ts`). Where both changed the same line, both lines stay, each with a name. `stories.test.ts` plays two people writing at random, with lost replies and no signal.

Partner settings can be read offline but need a connection to save.

### Without an account

Nobody has to sign in before they want to connect with a partner or get alerts. Until then they are a guest (`src/lib/guest`), whose planner is on their device only and asks the server for nothing. Each kind of list has one full copy (`held.ts`) in the place where an account has its queue, and the pages of the Notes book stay drafts. `src/lib/source.ts` says where the lists of a person come from.

When somebody signs in, everything written here goes into the queue of their account (`bringAlong.ts`). That happens by itself for the account that was made here, which its email tells. For any other the app asks first, as what is here could be somebody else's. The link in the email signs in too, but where somebody else is signed in it only confirms (`linkForAnother.ts`). A device where somebody with an account has signed out opens the sign-in page, because an empty planner would look like a loss.

## Android App with Widgets

The Android app wraps the same web app but adds **home screen widgets** for Calendar and Shopping that work even when the app is closed.

### Prerequisites

- [Android Studio](https://developer.android.com/studio) (latest stable)
- JDK 17+

### Build & Run

```bash
# Build web + sync to Android
npm run android
```

This opens Android Studio. Then:

1. Connect your phone via USB (enable USB debugging)
2. Click **Run** (green play button)
3. The app installs on your phone

### Adding Widgets

1. Open the OG Life app and **sign in** (this stores your session for the widgets)
2. Long-press your home screen → **Widgets**
3. Find **OG Life** → drag **OG Calendar** or **OG Shopping** to your home screen
4. The widget loads your data from Supabase

### How It Works

- When you sign in, the web app calls the native `OgWidgets.syncSession()` plugin
- Your Supabase access token is stored in Android SharedPreferences
- Widgets read that token and call PostgREST directly (no WebView needed)
- Widgets auto-refresh every 30 minutes, plus instantly when you change data in the app

### Sideloading the APK

To share with your partner without the Play Store:

1. In Android Studio: **Build → Build Bundle(s) / APK(s) → Build APK(s)**
2. Find the APK in `android/app/build/outputs/apk/debug/app-debug.apk`
3. Send it to your partner (AirDrop, email, cloud link)
4. On their phone: open the APK and allow "Install from unknown sources"

## Project Structure

```
src/                  # React web app
android/              # Capacitor Android shell + widgets
  app/src/main/
    java/com/oglife/app/
      MainActivity.kt           # Capacitor bridge + plugin registration
      OgWidgetsPlugin.kt        # Receives session from web
      widgets/
        CalendarWidgetProvider.kt
        ShoppingWidgetProvider.kt
        WidgetSessionManager.kt  # SharedPreferences storage
        SupabaseWidgetClient.kt  # HTTP calls to PostgREST
    res/
      layout/widget_*.xml       # Widget layouts
      xml/widget_*_info.xml     # Widget metadata
supabase/             # SQL schema, migrations, edge functions
```

## Supabase Setup

Run these in order in the Supabase SQL Editor:

1. `supabase/schema.sql` — tables, RLS, triggers
2. `supabase/rpc_calendar_month.sql` — efficient calendar queries
3. `supabase/push_partner_alerts.sql` — shopping/calendar push triggers
4. `supabase/calendar_event_reminders.sql` — 30-min-before reminders
5. `supabase/calendar_event_advance_reminders.sql` — day/week-before reminders
6. `supabase/shared_space.sql` — partner invitations, profile thumbnails, shared notes, reminders, activity, event assignments and end times
7. `supabase/event_checks.sql` — shared ticks on calendar events

8. Deploy `send-push-notification` with its configured webhook secret and OneSignal secrets. Run `supabase/notification_delivery.sql` after the other scripts.
9. `supabase/usage_limits.sql` — faster access rules, the "has anything changed?" check, limits on what one account can add, and a nightly tidy-up
10. `supabase/week_plans.sql` — to-dos, for any day of a week
11. `supabase/push_queue.sql` — which alerts are sent, to whom and when; also groups and retries them. Set `time_zone` in `og_push_config` to the clock your events use
12. `supabase/shopping_aisles.sql` — the aisle someone moved a thing to, and the day it was last bought. It stands on its own, so it can be run at any time after 1. Until then the app sorts by name only and leaves out the choice of aisle
13. `supabase/shopping_alerts.sql` — tells the other person when something that was bought before goes back on the list. Run it after 11, which only does so for things that are new
14. `supabase/goals.sql` — goals and their ticks, private to the person who wrote them unless shared
15. `supabase/notes_book.sql` — the pages of the Notes book: who wrote on them last, 20,000 letters each, and torn-out pages for 30 days. Either person can take away a note or a reminder
16. `supabase/goal_alerts.sql` — an alert for a goal, at the time its bell is set to. Deploy `send-push-notification` again, then run it after 11 and 14, and before the app that has the bell is published
17. `supabase/bricks.sql` — who ticked a goal, when, and whether both did it together, and each person's birthstone, for the brick pictures. Run it after 14 and 16, and before the app that has the pictures is published
18. `supabase/album.sql` — the finished pictures in the picture album, kept as they were when they went in. It stands on its own, so it can be run at any time after 1. Until then the app works them out from the goals, so a change to an old goal changes them too

To run any of 3 to 17 again, start at 3 and carry on through 17. The later scripts replace parts of the earlier ones.

To add to-dos to a project that already has the rest, deploy `send-push-notification` again, run 10 and then 11, and only then publish the app. The app that is already out works with all three. The new one cannot save a to-do, or change when anything is, until 10 has been run.

To add goals to a project that already has the rest, run only 14, before the new app is published. Without it, goals can be neither loaded nor saved.

To add goals for a month to a project that already has the rest, run 14, 16 and 17 right after each other, before the new app is published. In between no goal can be saved. Copies of the app from before work with it, but don't show goals for a month in a list of their own.

To add the pages of the Notes book to a project that already has the rest, run only 15, before the new app is published. Without it, notes can be read but not written. Copies of the app from before work with it. Then deploy `send-push-notification` again: until then, the alert of a reminder opens Notes and not the agenda.

The shared space migration keeps existing links and events and removes instant linking by email. In-app invitations require a confirmed OG Life account and expire after seven days. Linked partners can see all plans regardless of assignment, but a goal only while it is shared.

The Home wallpaper, space name, accent colour, widget preferences and half-written words stay on the device. Only the small profile photo is shared with linked accounts.

### Usage

The app asks `space_version()` whether anything has changed and downloads only the lists that differ. Until `usage_limits.sql` has been run it downloads every list each time. Raise `SAVED_SHAPE` in `src/lib/versions.ts` whenever a saved list gains or loses a field.

`select pg_size_pretty(pg_database_size(current_database()))` shows the database size. The free plan allows 500 MB and 5 GB of downloads a month.

## Notifications

The web app uses a OneSignal worker scoped to `/onesignal/`. Install the web app on the Home Screen on iPhone. The Android APK uses the native OneSignal SDK with the same public app ID. Configure [Firebase Cloud Messaging in OneSignal](https://documentation.onesignal.com/docs/en/android-sdk-setup) for Android delivery. Keep service-account keys out of the repo and APK.

In Account, enable notifications and choose **Send test notification** to check your own registered devices. Tests are limited to one per account per minute. A queued test or provider acceptance does not confirm receipt. Web push is disabled in local previews by default.

| Alert                      | When                                                                     | Who                                  |
| -------------------------- | ------------------------------------------------------------------------ | ------------------------------------ |
| Starting soon              | About half an hour before anything with a time, repeating or not         | The person the plan is for, or both  |
| Tomorrow                   | One summary at 7 pm, only when something is on. Daily plans are left out | The person each plan is for, or both |
| Birthdays and yearly plans | A week before                                                            | The person the plan is for, or both  |
| Calendar                   | A minute or two after a plan still to come is added, moved or cancelled  | The other person                     |
| Shopping, Notes            | A minute or two after something is added                                 | The other person                     |
| Reminder due               | At the time set, catching up for 15 minutes                              | Both                                 |
| Goals                      | At the time its bell is set to, unless it is ticked or skipped           | Who wrote it, or both if it is shared |

Each person can turn off each kind in Settings, except goals, which have a bell each; `alert_settings` holds the choices, and no row means the defaults. What is ticked off sends nothing; of something that repeats, that is only the day that was ticked. News from a partner is grouped, and waits from 10 pm to 8 am unless it changes a plan that starts before noon. A to-do is still to come until the Sunday of its week, is left out of the evening summary, and sends nothing when it is moved on from a week that has ended. Reminder text, note text and what a private goal says stay out of alerts, except reminders and private goals for people who choose to see them. Alerts name the partner once they have picked a display name, and say “Your partner” until then. Invitations stay in-app. The rules are in `supabase/push_queue.sql`; the repeat rules there must match `src/lib/calendarOccurrences.ts`, and `src/lib/weekPlans.ts` for to-dos.

Run `deno test --allow-env supabase/tests/notifications_test.ts` to check the handler with a simulated provider. A secret-authenticated webhook request with `{"type":"health"}` reads aggregate statistics for the last ten API messages without sending a push.

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS, Vite
- **Backend**: Supabase (Postgres, Auth, Edge Functions)
- **Push**: OneSignal
- **Native**: Capacitor (Android)
