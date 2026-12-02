package com.zuno.app.core.firebase

import android.content.Context
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreSettings
import com.google.firebase.firestore.PersistentCacheSettings
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.storage.FirebaseStorage

class ZunoFirebaseProvider(context: Context) {

    private val app: FirebaseApp? = runCatching {
        if (FirebaseApp.getApps(context).isNotEmpty()) {
            FirebaseApp.getInstance()
        } else {
            FirebaseApp.initializeApp(context)
        }
    }.getOrNull()

    val isConfigured: Boolean
        get() = app != null && app.options.projectId == ZunoFirebaseConfig.PROJECT_ID

    val configurationStatusMessage: String?
        get() = when {
            app == null ->
                "Missing google-services.json. Download it from Firebase Console (${ZunoFirebaseConfig.PROJECT_ID}) for package com.zuno.app and place it in android-app/app/google-services.json."
            app.options.projectId != ZunoFirebaseConfig.PROJECT_ID ->
                "Connected Firebase project (${app.options.projectId}) does not match ${ZunoFirebaseConfig.PROJECT_ID}."
            else -> null
        }

    val auth: FirebaseAuth by lazy {
        val firebaseApp = requireNotNull(app) {
            configurationStatusMessage ?: "Firebase is not initialized."
        }
        FirebaseAuth.getInstance(firebaseApp)
    }

    val firestore: FirebaseFirestore by lazy {
        val firebaseApp = requireNotNull(app) {
            configurationStatusMessage ?: "Firebase is not initialized."
        }
        // Connect explicitly to ZUNO's named Firestore database, never (default)
        FirebaseFirestore.getInstance(
            firebaseApp,
            ZunoFirebaseConfig.FIRESTORE_DATABASE_ID
        ).apply {
            firestoreSettings = FirebaseFirestoreSettings.Builder()
                .setLocalCacheSettings(
                    PersistentCacheSettings.newBuilder()
                        .setSizeBytes(50L * 1024L * 1024L)
                        .build()
                )
                .build()
        }
    }

    val storage: FirebaseStorage by lazy {
        val firebaseApp = requireNotNull(app) {
            configurationStatusMessage ?: "Firebase is not initialized."
        }
        FirebaseStorage.getInstance(firebaseApp, ZunoFirebaseConfig.STORAGE_BUCKET_URL)
    }

    val messaging: FirebaseMessaging by lazy {
        FirebaseMessaging.getInstance()
    }
}
