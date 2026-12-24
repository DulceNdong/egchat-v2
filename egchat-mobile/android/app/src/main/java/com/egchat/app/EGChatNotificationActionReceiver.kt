package com.egchat.app

import android.app.RemoteInput
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationManagerCompat

/**
 * Recibe "Responder" y "Marcar leído" desde la notificación, sin abrir la app.
 * La acción se persiste y JS la envía en cuanto tenga sesión (igual que las
 * acciones de llamada), de modo que funciona también con la app cerrada.
 */
class EGChatNotificationActionReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != EGChatRichNotification.ACTION_NOTIFICATION) return

        val chatId = intent.getStringExtra(EGChatRichNotification.EXTRA_CHAT_ID) ?: return
        val kind = intent.getStringExtra(EGChatRichNotification.EXTRA_KIND) ?: return

        val text = if (kind == EGChatRichNotification.KIND_REPLY) {
            RemoteInput.getResultsFromIntent(intent)
                ?.getCharSequence(EGChatRichNotification.KEY_TEXT_REPLY)
                ?.toString()
        } else null

        EGChatRichNotification.addPendingAction(context, chatId, kind, text)
        NotificationManagerCompat.from(context).cancel(chatId.hashCode())
        EGChatRichNotification.notifyJs()
    }
}
