package com.zuno.app.core.live

import com.google.firebase.auth.FirebaseAuth
import com.zuno.app.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

data class LiveKitCredentials(
    val serverUrl: String,
    val participantToken: String,
    val roomName: String,
    val role: String,
)

/**
 * Requests short-lived LiveKit credentials from the ZUNO server.
 * The LiveKit API secret is never stored in the Android app.
 */
object LiveKitTokenClient {
    suspend fun request(action: String, roomName: String): LiveKitCredentials =
        withContext(Dispatchers.IO) {
            require(action == "host" || action == "viewer") { "Invalid LIVE role." }
            val user = FirebaseAuth.getInstance().currentUser
                ?: throw IllegalStateException("Please sign in before opening LIVE.")
            val idToken = user.getIdToken(false).await().token
                ?: throw IllegalStateException("Could not verify your ZUNO sign-in.")

            val connection = (URL("${BuildConfig.ZUNO_API_BASE_URL}/api/livekit-token")
                .openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 15_000
                readTimeout = 20_000
                doOutput = true
                setRequestProperty("Authorization", "Bearer $idToken")
                setRequestProperty("Content-Type", "application/json; charset=utf-8")
            }

            try {
                val requestBody = JSONObject()
                    .put("action", action)
                    .put("roomName", roomName)
                    .toString()
                connection.outputStream.bufferedWriter(Charsets.UTF_8).use { it.write(requestBody) }

                val status = connection.responseCode
                val stream = if (status in 200..299) connection.inputStream else connection.errorStream
                val responseText = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }.orEmpty()
                val response = runCatching { JSONObject(responseText) }
                    .getOrElse { JSONObject() }

                if (status !in 200..299) {
                    throw IllegalStateException(
                        response.optString("error").ifBlank { "LIVE connection could not be prepared." }
                    )
                }

                LiveKitCredentials(
                    serverUrl = response.getString("serverUrl"),
                    participantToken = response.getString("token"),
                    roomName = response.getString("roomName"),
                    role = response.optString("role", action),
                )
            } finally {
                connection.disconnect()
            }
        }
}
