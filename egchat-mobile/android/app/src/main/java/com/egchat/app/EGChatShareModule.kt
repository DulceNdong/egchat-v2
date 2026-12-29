package com.egchat.app

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.OpenableColumns
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.facebook.react.uimanager.ViewManager
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

private object EGChatShareStore {
    private const val PREFS = "egchat_share"
    private const val PENDING = "pending_share"

    fun put(context: Context, json: String) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit().putString(PENDING, json).apply()
    }

    fun peek(context: Context): String? =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(PENDING, null)

    fun take(context: Context): String? {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val value = prefs.getString(PENDING, null)
        prefs.edit().remove(PENDING).apply()
        return value
    }

    fun clear(context: Context) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().remove(PENDING).apply()
    }
}

/**
 * Equivalente Android de la Share Extension de iOS.
 *
 * MainActivity entrega aquí el Intent ACTION_SEND / ACTION_SEND_MULTIPLE. Se
 * guarda un marcador con las URIs originales (aún con permiso de lectura) y la
 * copia real a cache se hace cuando JS pide el contenido, ya en segundo plano.
 */
class EGChatShareModule(private val context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {

    companion object {
        const val NAME = "EGChatShareModule"

        @Volatile private var instance: EGChatShareModule? = null

        fun setInstance(module: EGChatShareModule?) { instance = module }

        /** Guarda el contenido de un Intent de "compartir" si lo es. */
        fun captureIntent(context: Context, intent: Intent?) {
            if (intent == null) return
            val action = intent.action
            if (action != Intent.ACTION_SEND && action != Intent.ACTION_SEND_MULTIPLE) return

            val marker = JSONObject()
            val text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString()
            val mime = intent.type

            if (action == Intent.ACTION_SEND) {
                val uri = streamUri(intent)
                if (uri != null) {
                    marker.put("type", kindFor(mime))
                    marker.put("uri", uri.toString())
                    marker.put("mimeType", mime ?: "")
                } else if (!text.isNullOrBlank()) {
                    marker.put("type", "text")
                    marker.put("text", text)
                } else return
            } else {
                val uris = streamUris(intent)
                if (uris.isEmpty()) {
                    if (!text.isNullOrBlank()) {
                        marker.put("type", "text")
                        marker.put("text", text)
                    } else return
                } else {
                    val files = JSONArray()
                    uris.forEach { uri ->
                        files.put(JSONObject().apply {
                            put("type", kindFor(context.contentResolver.getType(uri) ?: mime))
                            put("uri", uri.toString())
                            put("mimeType", context.contentResolver.getType(uri) ?: mime ?: "")
                        })
                    }
                    marker.put("type", "multiple")
                    marker.put("files", files)
                }
            }

            if (action == Intent.ACTION_SEND && !text.isNullOrBlank()) {
                marker.put("text", text)
            }

            EGChatShareStore.put(context, marker.toString())
            instance?.notifyJs()
        }

        private fun streamUri(intent: Intent): Uri? =
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
            } else {
                @Suppress("DEPRECATION")
                intent.getParcelableExtra(Intent.EXTRA_STREAM)
            }

        private fun streamUris(intent: Intent): List<Uri> =
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri::class.java) ?: emptyList()
            } else {
                @Suppress("DEPRECATION")
                intent.getParcelableArrayListExtra<Uri>(Intent.EXTRA_STREAM) ?: emptyList()
            }

        private fun kindFor(mime: String?): String = when {
            mime == null -> "file"
            mime.startsWith("image/") -> "image"
            mime.startsWith("video/") -> "video"
            mime.startsWith("audio/") -> "audio"
            else -> "file"
        }
    }

    init { setInstance(this) }

    override fun getName() = NAME

    override fun invalidate() {
        setInstance(null)
        super.invalidate()
    }

    @ReactMethod fun addListener(eventName: String) { }
    @ReactMethod fun removeListeners(count: Int) { }

    @ReactMethod
    fun getSharedContent(promise: Promise) {
        try {
            val raw = EGChatShareStore.take(context) ?: run {
                promise.resolve(null as Any?)
                return
            }
            promise.resolve(materialize(context, raw))
        } catch (e: Exception) {
            promise.reject("SHARE_READ", e)
        }
    }

    @ReactMethod
    fun clearSharedContent() {
        EGChatShareStore.clear(context)
    }

    private fun notifyJs() {
        try {
            context.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                .emit("sharedContent", null)
        } catch (_: Exception) { }
    }

    // ── Copia el marcador a archivos reales de la app ────────────────────────

    private fun materialize(context: Context, raw: String): WritableMap? {
        val marker = try { JSONObject(raw) } catch (_: Exception) { return null }
        val type = marker.optString("type", "file")
        val map = Arguments.createMap()
        map.putString("type", type)
        map.putString("mimeType", marker.optString("mimeType", ""))
        marker.optString("text", "").takeIf { it.isNotBlank() }?.let { map.putString("text", it) }

        if (type == "text") return map

        if (type == "multiple") {
            val array = Arguments.createArray()
            val files = marker.optJSONArray("files") ?: JSONArray()
            for (i in 0 until files.length()) {
                val file = files.optJSONObject(i) ?: continue
                val copied = copyUri(context, file.optString("uri"), file.optString("mimeType")) ?: continue
                array.pushMap(Arguments.createMap().apply {
                    putString("type", file.optString("type", kindFor(file.optString("mimeType"))))
                    putString("uri", copied)
                    putString("mimeType", file.optString("mimeType", ""))
                })
            }
            map.putArray("files", array)
            return map
        }

        val copied = copyUri(context, marker.optString("uri"), marker.optString("mimeType")) ?: return null
        map.putString("uri", copied)
        return map
    }

    private fun copyUri(context: Context, rawUri: String, mime: String?): String? {
        if (rawUri.isBlank()) return null
        return try {
            val uri = Uri.parse(rawUri)
            val name = queryName(context, uri) ?: "shared_${System.currentTimeMillis()}"
            val dir = File(context.cacheDir, "shared").apply { mkdirs() }
            val safe = name.replace(Regex("[^A-Za-z0-9._-]"), "_").takeLast(60)
            val dest = File(dir, "${System.currentTimeMillis()}_$safe")
            context.contentResolver.openInputStream(uri)?.use { input ->
                dest.outputStream().use { output -> input.copyTo(output, 8192) }
            } ?: return null
            Uri.fromFile(dest).toString()
        } catch (_: Exception) { null }
    }

    private fun queryName(context: Context, uri: Uri): String? = try {
        context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
            ?.use { cursor -> if (cursor.moveToFirst()) cursor.getString(0) else null }
    } catch (_: Exception) { null }
}

class EGChatSharePackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext) =
        listOf(EGChatShareModule(reactContext))

    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
        emptyList()
}
