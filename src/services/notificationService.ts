import type { ActiveAlarm } from '../types';
import { formatOffsetLabel, formatTimeDisplay } from '../utils/dateUtils';

export type NotificationSupportStatus =
  | 'granted'
  | 'default'
  | 'denied'
  | 'unsupported';

export function getNotificationStatus(): NotificationSupportStatus {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationSupportStatus> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

export async function dispatchSystemNotification(
  alarm: ActiveAlarm,
  onOpenTask: (instanceId: string) => void,
): Promise<void> {
  if (getNotificationStatus() !== 'granted') return;

  const { instance, offsetMinutes, isSnooze, isMissed } = alarm;
  const timeLabel = formatTimeDisplay(instance.startTime);
  const offsetLabel = isSnooze
    ? 'Snoozed reminder'
    : isMissed
      ? `Missed reminder (${formatOffsetLabel(offsetMinutes)})`
      : formatOffsetLabel(offsetMinutes);

  const title = instance.title;
  const body = `${timeLabel} · ${offsetLabel}${instance.description ? `\n${instance.description}` : ''}`;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, {
          body,
          tag: alarm.id,
          renotify: false,
          requireInteraction: instance.priority === 'urgent',
          icon: '/pwa-192x192.svg',
          badge: '/pwa-192x192.svg',
          data: { instanceId: instance.instanceId },
        } as NotificationOptions);
        return;
      }
    }

    const notif = new Notification(title, {
      body,
      tag: alarm.id,
      requireInteraction: instance.priority === 'urgent',
      icon: '/pwa-192x192.svg',
    });
    notif.onclick = () => {
      window.focus();
      onOpenTask(instance.instanceId);
      notif.close();
    };
  } catch {
    // Notification API may fail in restricted contexts; in-app alarm modal still handles it.
  }
}
