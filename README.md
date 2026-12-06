# Cadence — Personal Weekly Task & Reminder Application

A local-first, privacy-preserving personal weekly task and persistent reminder application built with React, Vite, TypeScript, Tailwind CSS, IndexedDB, and PWA capabilities.

## Features

- **Local-First Persistence (IndexedDB)**: All tasks, recurring series, per-occurrence overrides, categories, fired-reminder logs, and settings are stored locally in your browser's IndexedDB. No backend or external database is used.
- **Flexible Recurrence Engine**:
  - Does not repeat, Every day, Every week (with individual weekday selection), Every month, or Custom intervals (every N days/weeks/months).
  - Optional end date or indefinite recurrence.
  - Edit or delete **Only this occurrence**, **This and future occurrences**, or **Entire recurring series**.
  - Completing one occurrence never completes the entire recurring series.
- **Multiple Reminders & Persistent Alarm Overlay**:
  - Default reminders at **20 min before**, **10 min before**, **5 min before**, and **At scheduled time**, plus custom intervals.
  - Dedicated in-app alarm modal with Web Audio synthesized alarm tones (`chime`, `bell`, `pulse`, `gentle`), configurable volume, **Mark as Done**, **Snooze** (5m/10m/15m/30m or configured default), **Open Task**, and **Dismiss** (keeps task pending).
  - Duplicate prevention via persisted `firedReminders` log, plus automatic detection of missed reminders when reopening the app.
- **Views**: Today Dashboard, Weekly Planner (Mon–Sun with drag-and-drop rescheduling), Upcoming, Overdue, Monthly Calendar, Completed, Global Search (`Ctrl+K`), and Settings.
- **Dark & Light Themes** + **JSON Export/Import** backup & restore.

## Running Locally

```bash
npm install
npm run dev
```

To test the production build and Service Worker / PWA installation locally:

```bash
npm run build
npm run preview
```

To run the unit test suite (recurrence, DST calendar math, and reminder engine):

```bash
npx vitest run
```

## Installing as a PWA (Windows & Android)

1. Serve the production build (`npm run preview`) or host the `dist/` folder over HTTPS (or `localhost`).
2. **Windows (Chrome / Edge)**: Click the install icon in the address bar or use the **Install App** button in the sidebar/Settings.
3. **Android (Chrome)**: Open the browser menu (`⋮`) and tap **Install app** or **Add to Home screen**, or tap **Install App** in Settings.

## Notification Permissions

- When you first open Cadence, you can grant notification permission from the banner on the Today view or in **Settings → Notifications**.
- If notifications are denied, Cadence still displays the prominent in-app alarm modal and plays audio alerts while open, and explains how to re-enable browser notifications in site settings.

## Backup & Restore

- Go to **Settings → Local Data, Backup & App Installation**.
- Click **Export JSON Backup** to download a complete snapshot of your tasks, overrides, categories, and settings.
- Click **Import JSON Backup** to restore from a previously exported `.json` file.

## Browser & PWA Limitations

- **Background execution**: Standard web browsers and installed PWAs cannot guarantee arbitrary JavaScript execution or scheduled alarms when the app is completely closed or suspended by Windows or Android battery optimization.
- **Best practice**: Keep Cadence open in a pinned browser tab or installed PWA window for real-time alarms and audio alerts.
- **Missed reminder recovery**: Whenever you reopen Cadence, it checks `lastActiveAt` against your scheduled reminders and immediately surfaces any reminders missed while the app was closed (without duplicating already-acknowledged reminders).
