package com.zuno.app.data.repository

import android.app.Activity
import com.google.firebase.FirebaseException
import com.google.firebase.Timestamp
import com.google.firebase.auth.FacebookAuthProvider
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.auth.PhoneAuthCredential
import com.google.firebase.auth.PhoneAuthOptions
import com.google.firebase.auth.PhoneAuthProvider
import com.google.firebase.auth.userProfileChangeRequest
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.zuno.app.core.firebase.ZunoFirebaseConfig
import com.zuno.app.core.firebase.ZunoFirebaseProvider
import com.zuno.app.core.model.PrivateUser
import com.zuno.app.core.model.PublicProfile
import com.zuno.app.core.model.UserRole
import com.zuno.app.core.model.ZunoDomainRules
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.tasks.await
import java.util.concurrent.TimeUnit
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

sealed interface PhoneOtpStepResult {
    data class CodeSent(val verificationId: String) : PhoneOtpStepResult
    data class AutoVerified(val credential: PhoneAuthCredential) : PhoneOtpStepResult
}

data class SyncedAuthSession(
    val firebaseUser: FirebaseUser,
    val publicProfile: PublicProfile,
    val privateUser: PrivateUser,
)

class AuthRepository(
    private val provider: ZunoFirebaseProvider,
) {
    fun observeAuthUsers(): Flow<FirebaseUser?> = callbackFlow {
        if (!provider.isConfigured) {
            trySend(null)
            awaitClose {}
            return@callbackFlow
        }
        val auth = provider.auth
        val listener = FirebaseAuth.AuthStateListener { firebaseAuth ->
            trySend(firebaseAuth.currentUser)
        }
        auth.addAuthStateListener(listener)
        trySend(auth.currentUser)
        awaitClose { auth.removeAuthStateListener(listener) }
    }

    suspend fun signInWithEmail(email: String, password: String): SyncedAuthSession {
        requireConfigured()
        val result = provider.auth
            .signInWithEmailAndPassword(email.trim(), password)
            .await()
        val user = result.user ?: error("Sign in failed.")
        return syncUserProfileToFirestore(user)
    }

    suspend fun signUpWithEmail(displayName: String, email: String, password: String): SyncedAuthSession {
        requireConfigured()
        val cleanName = displayName.trim().take(80).ifEmpty { "ZUNO Creator" }
        val result = provider.auth
            .createUserWithEmailAndPassword(email.trim(), password)
            .await()
        val user = result.user ?: error("Account creation failed.")
        runCatching {
            user.updateProfile(userProfileChangeRequest { this.displayName = cleanName }).await()
        }
        return syncUserProfileToFirestore(user, preferredName = cleanName)
    }

    suspend fun sendPasswordReset(email: String) {
        requireConfigured()
        provider.auth.sendPasswordResetEmail(email.trim()).await()
    }

    suspend fun signInWithGoogleIdToken(idToken: String): SyncedAuthSession {
        requireConfigured()
        val credential = GoogleAuthProvider.getCredential(idToken, null)
        val result = provider.auth.signInWithCredential(credential).await()
        val user = result.user ?: error("Google sign-in failed.")
        return syncUserProfileToFirestore(user)
    }

    suspend fun signInWithFacebookAccessToken(token: String): SyncedAuthSession {
        requireConfigured()
        val credential = FacebookAuthProvider.getCredential(token)
        val result = provider.auth.signInWithCredential(credential).await()
        val user = result.user ?: error("Facebook sign-in failed.")
        return syncUserProfileToFirestore(user)
    }

    suspend fun sendPhoneOtp(
        rawPhone: String,
        activity: Activity,
    ): PhoneOtpStepResult {
        requireConfigured()
        val normalized = ZunoDomainRules.normalizePhoneNumber(rawPhone)
        if (!Regex("^\\+[1-9]\\d{7,14}$").matches(normalized)) {
            throw IllegalArgumentException("Enter a valid mobile number (e.g. +923001234567 or 03001234567).")
        }
        return suspendCancellableCoroutine { cont ->
            val callbacks = object : PhoneAuthProvider.OnVerificationStateChangedCallbacks() {
                override fun onVerificationCompleted(credential: PhoneAuthCredential) {
                    if (cont.isActive) {
                        cont.resume(PhoneOtpStepResult.AutoVerified(credential))
                    }
                }

                override fun onVerificationFailed(e: FirebaseException) {
                    if (cont.isActive) {
                        cont.resumeWithException(e)
                    }
                }

                override fun onCodeSent(
                    verificationId: String,
                    token: PhoneAuthProvider.ForceResendingToken,
                ) {
                    if (cont.isActive) {
                        cont.resume(PhoneOtpStepResult.CodeSent(verificationId))
                    }
                }
            }
            val options = PhoneAuthOptions.newBuilder(provider.auth)
                .setPhoneNumber(normalized)
                .setTimeout(60L, TimeUnit.SECONDS)
                .setActivity(activity)
                .setCallbacks(callbacks)
                .build()
            PhoneAuthProvider.verifyPhoneNumber(options)
        }
    }

    suspend fun signInWithPhoneCredential(
        credential: PhoneAuthCredential,
        displayName: String,
    ): SyncedAuthSession {
        requireConfigured()
        val result = provider.auth.signInWithCredential(credential).await()
        val user = result.user ?: error("Phone verification failed.")
        val cleanName = displayName.trim().take(80)
        if (cleanName.isNotEmpty() && user.displayName.isNullOrBlank()) {
            runCatching {
                user.updateProfile(userProfileChangeRequest { this.displayName = cleanName }).await()
            }
        }
        return syncUserProfileToFirestore(user, preferredName = cleanName.ifEmpty { null })
    }

    suspend fun confirmPhoneOtp(
        verificationId: String,
        otpCode: String,
        displayName: String,
    ): SyncedAuthSession {
        requireConfigured()
        val cleanOtp = otpCode.trim()
        if (!Regex("^\\d{4,8}$").matches(cleanOtp)) {
            throw IllegalArgumentException("Enter the 6-digit OTP verification code.")
        }
        val credential = PhoneAuthProvider.getCredential(verificationId, cleanOtp)
        return signInWithPhoneCredential(credential, displayName)
    }

    fun signOut() {
        if (provider.isConfigured) {
            provider.auth.signOut()
        }
    }

    suspend fun syncUserProfileToFirestore(
        firebaseUser: FirebaseUser,
        preferredName: String? = null,
    ): SyncedAuthSession {
        requireConfigured()
        val db = provider.firestore
        val uid = firebaseUser.uid
        val email = (firebaseUser.email ?: "").trim().take(200)
        val phoneNumber = (firebaseUser.phoneNumber ?: "").trim().take(40)
        val rawProvider = firebaseUser.providerData.firstOrNull { it.providerId != "firebase" }?.providerId ?: "google.com"
        val authProvider = when (rawProvider) {
            "facebook.com" -> "facebook"
            "phone" -> "phone"
            "password" -> "email"
            else -> "google"
        }

        val isOwner = ZunoDomainRules.isVerifiedOwner(email, firebaseUser.isEmailVerified)
        val fallbackName = when {
            isOwner -> "Muhammad Asif"
            !preferredName.isNullOrBlank() -> preferredName.trim().take(80)
            !firebaseUser.displayName.isNullOrBlank() -> firebaseUser.displayName!!.trim().take(80)
            email.isNotBlank() -> email.substringBefore("@").take(80)
            phoneNumber.isNotBlank() -> phoneNumber.take(80)
            else -> "ZUNO Creator"
        }
        val safePhotoUrl = (firebaseUser.photoUrl?.toString() ?: "").take(75_000)

        val publicRef = db.collection("publicProfiles").document(uid)
        val privateRef = db.collection("users").document(uid)

        val pubSnap = publicRef.get().await()
        val privSnap = privateRef.get().await()

        val existingPubName = pubSnap.getString("displayName")
        val existingPrivName = privSnap.getString("displayName")
        val resolvedName = (existingPubName ?: existingPrivName ?: fallbackName).take(80)

        val existingPubZunoId = pubSnap.getString("zunoId")?.takeIf { Regex("^\\d{5,10}$").matches(it) }
        val existingPrivZunoId = privSnap.getString("zunoId")?.takeIf { Regex("^\\d{5,10}$").matches(it) }
        val resolvedZunoId = existingPubZunoId ?: existingPrivZunoId ?: allocateUniqueZunoId(db, uid)

        if (!pubSnap.exists()) {
            publicRef.set(
                mapOf(
                    "uid" to uid,
                    "zunoId" to resolvedZunoId,
                    "displayName" to resolvedName,
                    "photoUrl" to safePhotoUrl,
                    "role" to if (isOwner) "owner" else "creator",
                    "blueTickActive" to isOwner,
                    "followersCount" to 0L,
                    "bio" to "",
                    "isVisible" to true,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            ).await()
        } else {
            val patch = mutableMapOf<String, Any>(
                "displayName" to resolvedName,
                "photoUrl" to (pubSnap.getString("photoUrl")?.ifBlank { safePhotoUrl } ?: safePhotoUrl),
                "updatedAt" to FieldValue.serverTimestamp(),
            )
            if (!pubSnap.contains("zunoId")) {
                patch["zunoId"] = resolvedZunoId
            }
            publicRef.update(patch).await()
        }

        if (!privSnap.exists()) {
            val privPayload = mutableMapOf<String, Any>(
                "uid" to uid,
                "zunoId" to resolvedZunoId,
                "email" to email,
                "authProvider" to authProvider,
                "displayName" to resolvedName,
                "role" to if (isOwner) "owner" else "creator",
                "walletPkr" to 0.0,
                "coins" to 0L,
                "blueTickActive" to isOwner,
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp(),
            )
            if (phoneNumber.isNotEmpty()) {
                privPayload["phoneNumber"] = phoneNumber
            }
            privateRef.set(privPayload).await()
        } else {
            val privPatch = mutableMapOf<String, Any>(
                "displayName" to resolvedName,
                "updatedAt" to FieldValue.serverTimestamp(),
            )
            if (!privSnap.contains("zunoId")) {
                privPatch["zunoId"] = resolvedZunoId
            }
            privateRef.update(privPatch).await()
        }

        val freshPubSnap = publicRef.get().await()
        val freshPrivSnap = privateRef.get().await()

        val publicProfile = PublicProfile(
            uid = uid,
            zunoId = freshPubSnap.getString("zunoId") ?: resolvedZunoId,
            displayName = freshPubSnap.getString("displayName") ?: resolvedName,
            photoUrl = freshPubSnap.getString("photoUrl") ?: safePhotoUrl,
            role = UserRole.fromRaw(freshPubSnap.getString("role")),
            blueTickActive = freshPubSnap.getBoolean("blueTickActive") ?: isOwner,
            followersCount = (freshPubSnap.get("followersCount") as? Number)?.toLong() ?: 0L,
            bio = freshPubSnap.getString("bio") ?: "",
            isVisible = freshPubSnap.getBoolean("isVisible") ?: true,
            createdAtMs = (freshPubSnap.get("createdAt") as? Timestamp)?.toDate()?.time ?: System.currentTimeMillis(),
            updatedAtMs = (freshPubSnap.get("updatedAt") as? Timestamp)?.toDate()?.time ?: System.currentTimeMillis(),
        )

        val privateUser = PrivateUser(
            uid = uid,
            zunoId = freshPrivSnap.getString("zunoId") ?: resolvedZunoId,
            email = freshPrivSnap.getString("email") ?: email,
            phoneNumber = freshPrivSnap.getString("phoneNumber") ?: phoneNumber,
            authProvider = freshPrivSnap.getString("authProvider") ?: authProvider,
            displayName = freshPrivSnap.getString("displayName") ?: resolvedName,
            fcmToken = freshPrivSnap.getString("fcmToken") ?: "",
            role = UserRole.fromRaw(freshPrivSnap.getString("role")),
            walletPkr = (freshPrivSnap.get("walletPkr") as? Number)?.toDouble() ?: 0.0,
            coins = (freshPrivSnap.get("coins") as? Number)?.toLong() ?: 0L,
            blueTickActive = freshPrivSnap.getBoolean("blueTickActive") ?: isOwner,
        )

        return SyncedAuthSession(firebaseUser, publicProfile, privateUser)
    }

    private suspend fun allocateUniqueZunoId(db: FirebaseFirestore, uid: String): String {
        val counterRef = db.collection("counters").document(ZunoFirebaseConfig.ZUNO_COUNTER_DOC_ID)
        return try {
            db.runTransaction { tx ->
                val snap = tx.get(counterRef)
                if (!snap.exists()) {
                    val assigned = ZunoFirebaseConfig.STARTING_ZUNO_MEMBER_ID
                    tx.set(
                        counterRef,
                        mapOf(
                            "nextId" to assigned + 1L,
                            "updatedAt" to FieldValue.serverTimestamp(),
                        )
                    )
                    assigned.toString()
                } else {
                    val currentNext = (snap.get("nextId") as? Number)?.toLong() ?: ZunoFirebaseConfig.STARTING_ZUNO_MEMBER_ID
                    val assigned = if (currentNext >= ZunoFirebaseConfig.STARTING_ZUNO_MEMBER_ID) {
                        currentNext
                    } else {
                        ZunoFirebaseConfig.STARTING_ZUNO_MEMBER_ID
                    }
                    tx.update(
                        counterRef,
                        mapOf(
                            "nextId" to assigned + 1L,
                            "updatedAt" to FieldValue.serverTimestamp(),
                        )
                    )
                    assigned.toString()
                }
            }.await()
        } catch (_: Exception) {
            ZunoDomainRules.deriveFallbackZunoId(uid)
        }
    }

    private fun requireConfigured() {
        check(provider.isConfigured) {
            provider.configurationStatusMessage ?: "Firebase is not configured."
        }
    }
}
