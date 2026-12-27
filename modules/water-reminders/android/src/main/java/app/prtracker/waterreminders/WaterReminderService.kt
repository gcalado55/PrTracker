package app.prtracker.waterreminders

import android.content.Context
import expo.modules.notifications.notifications.model.Notification
import expo.modules.notifications.notifications.model.NotificationBehaviorRecord
import expo.modules.notifications.service.NotificationsService
import expo.modules.notifications.service.delegates.ExpoPresentationDelegate
import expo.modules.notifications.service.interfaces.PresentationDelegate

/**
 * Shows only the newest water reminder. Android groups two or more by itself, and tapping
 * that group opens the app without saying which notification it was, so not on Water.
 * Runs with the app closed, which is why it can't be done in JavaScript.
 */
class WaterReminderService : NotificationsService() {
  override fun getPresentationDelegate(context: Context): PresentationDelegate = NewestReminderOnly(context)
}

private class NewestReminderOnly(context: Context) : ExpoPresentationDelegate(context) {
  override fun presentNotification(notification: Notification, behavior: NotificationBehaviorRecord?) {
    val id = notification.notificationRequest.identifier
    if (id.startsWith(PREFIX)) {
      val older = getAllPresentedNotifications()
        .map { it.notificationRequest.identifier }
        .filter { it.startsWith(PREFIX) && it != id }
      if (older.isNotEmpty()) dismissNotifications(older)
    }
    super.presentNotification(notification, behavior)
  }

  private companion object {
    /** The same as in src/features/water/reminder-schedule.ts. */
    const val PREFIX = "water:"
  }
}
