package com.egchat.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat

/**
 * Mantiene viva una llamada en curso cuando la app pasa a segundo plano.
 * Equivalente Android de los background modes de audio/CallKit de iOS.
 */
class EGChatCallForegroundService : Service() {

    companion object {
        const val NOTIFICATION_ID = 41001
        private const val CHANNEL_ACTIVE_CALL = "egchat-active-call"
        private const val EXTRA_VIDEO = "isVideo"

        fun start(context: Context, callId: String, callerName: String, isVideo: Boolean) {
            val intent = Intent(context, EGChatCallForegroundService::class.java).apply {
                putExtra("callId", callId)
                putExtra("callerName", callerName)
                putExtra(EXTRA_VIDEO, isVideo)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }

        fun stop(context: Context) {
            context.stopService(Intent(context, EGChatCallForegroundService::class.java))
        }

        private fun createChannel(context: Context) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
            val manager = context.getSystemService(NotificationManager::class.java) ?: return
            if (manager.getNotificationChannel(CHANNEL_ACTIVE_CALL) != null) return
            manager.createNotificationChannel(
                NotificationChannel(
                    CHANNEL_ACTIVE_CALL,
                    "Llamada en curso",
                    NotificationManager.IMPORTANCE_LOW
                ).apply {
                    description = "Mantiene la llamada activa en segundo plano"
                    setShowBadge(false)
                    setSound(null, null)
                }
            )
        }

        private fun buildNotification(
            context: Context,
            callId: String,
            callerName: String,
            isVideo: Boolean
        ): Notification {
            createChannel(context)

            val openIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra("callId", callId)
                putExtra("action", "open_call")
            }
            val pendingFlags = PendingIntent.FLAG_UPDATE_CURRENT or
                (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0)

            val openPending = PendingIntent.getActivity(
                context, callId.hashCode(), openIntent, pendingFlags
            )

            val endIntent = Intent(context, EGChatCallActionReceiver::class.java).apply {
                action = "com.egchat.app.CALL_ACTION"
                putExtra("callId", callId)
                putExtra("action", "end")
            }
            val endPending = PendingIntent.getBroadcast(
                context, (callId + "end").hashCode(), endIntent, pendingFlags
            )

            val title = if (isVideo) "Videollamada en curso" else "Llamada en curso"

            return NotificationCompat.Builder(context, CHANNEL_ACTIVE_CALL)
                .setSmallIcon(
                    context.resources.getIdentifier("notification_icon", "drawable", context.packageName)
                        .takeIf { it != 0 } ?: android.R.drawable.ic_menu_call
                )
                .setContentTitle(title)
                .setContentText(callerName.ifBlank { "EGCHAT" })
                .setCategory(NotificationCompat.CATEGORY_CALL)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setOngoing(true)
                .setAutoCancel(false)
                .setContentIntent(openPending)
                .addAction(0, "Colgar", endPending)
                .build()
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val callId = intent?.getStringExtra("callId") ?: run {
            stopSelf()
            return START_NOT_STICKY
        }
        val callerName = intent.getStringExtra("callerName") ?: "EGCHAT"
        val isVideo = intent.getBooleanExtra(EXTRA_VIDEO, false)

        val notification = buildNotification(this, callId, callerName, isVideo)

        val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            if (isVideo) {
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE or
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA
            } else {
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
            }
        } else {
            0
        }

        return try {
            ServiceCompat.startForeground(this, NOTIFICATION_ID, notification, type)
            START_NOT_STICKY
        } catch (_: Exception) {
            // Sin permiso de micrófono/cámara o arranque no permitido: no dejamos
            // un servicio fantasma; la llamada seguirá mientras la app esté visible.
            stopSelf()
            START_NOT_STICKY
        }
    }

    override fun onDestroy() {
        try {
            ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        } catch (_: Exception) { }
        super.onDestroy()
    }
}
