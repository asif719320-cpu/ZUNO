package com.zuno.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.NoCredentialException
import com.facebook.FacebookCallback
import com.facebook.FacebookException
import com.facebook.login.LoginManager
import com.facebook.login.LoginResult
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.zuno.app.MainActivity
import com.zuno.app.R
import com.zuno.app.core.theme.BorderSlate
import com.zuno.app.core.theme.CardSurface
import com.zuno.app.core.theme.ElevatedNavy
import com.zuno.app.core.theme.MidnightAbyss
import com.zuno.app.core.theme.NeonCyan
import com.zuno.app.core.theme.NeonPink
import com.zuno.app.core.theme.TextMuted
import com.zuno.app.core.theme.TextPrimary
import com.zuno.app.core.theme.VioletAccent
import com.zuno.app.ui.components.ZunoConfigErrorBanner
import kotlinx.coroutines.launch

@Composable
fun AuthScreen(
    activity: MainActivity,
    isFirebaseConfigured: Boolean,
    firebaseConfigError: String?,
    isBusy: Boolean,
    pendingVerificationId: String?,
    onEmailSignIn: (String, String) -> Unit,
    onEmailSignUp: (String, String, String) -> Unit,
    onForgotPassword: (String) -> Unit,
    onSendPhoneOtp: (String, String) -> Unit,
    onVerifyPhoneOtp: (String, String) -> Unit,
    onResetPhoneOtp: () -> Unit,
    onGoogleIdToken: (String) -> Unit,
    onFacebookToken: (String) -> Unit,
    onError: (String) -> Unit,
) {
    val context = LocalContext.current
    val coroutineScope = rememberCoroutineScope()
    var authMethodTab by rememberSaveable { mutableIntStateOf(0) } // 0 = Email, 1 = Phone OTP
    var isCreateAccountMode by rememberSaveable { mutableStateOf(false) }

    var name by rememberSaveable { mutableStateOf("") }
    var email by rememberSaveable { mutableStateOf("") }
    var password by rememberSaveable { mutableStateOf("") }

    var phone by rememberSaveable { mutableStateOf("") }
    var otpCode by rememberSaveable { mutableStateOf("") }

    val fieldColors = OutlinedTextFieldDefaults.colors(
        focusedBorderColor = NeonCyan,
        unfocusedBorderColor = BorderSlate,
        focusedTextColor = TextPrimary,
        unfocusedTextColor = TextPrimary,
        focusedLabelColor = NeonCyan,
        unfocusedLabelColor = TextMuted,
    )

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(listOf(MidnightAbyss, ElevatedNavy, MidnightAbyss))
            )
            .statusBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Spacer(modifier = Modifier.height(12.dp))

        Box(
            modifier = Modifier
                .clip(RoundedCornerShape(20.dp))
                .background(Brush.horizontalGradient(listOf(NeonCyan, VioletAccent, NeonPink)))
                .padding(horizontal = 22.dp, vertical = 10.dp),
        ) {
            Text(
                text = "ZUNO",
                style = MaterialTheme.typography.headlineMedium,
                color = MidnightAbyss,
                fontWeight = FontWeight.ExtraBold,
            )
        }

        Spacer(modifier = Modifier.height(10.dp))
        Text(
            text = "Create, Watch & Connect Worldwide",
            style = MaterialTheme.typography.bodyMedium,
            color = TextMuted,
        )

        if (!isFirebaseConfigured && !firebaseConfigError.isNullOrBlank()) {
            Spacer(modifier = Modifier.height(16.dp))
            ZunoConfigErrorBanner(message = firebaseConfigError)
        }

        Spacer(modifier = Modifier.height(24.dp))

        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .border(1.dp, BorderSlate, RoundedCornerShape(22.dp)),
            shape = RoundedCornerShape(22.dp),
            color = CardSurface.copy(alpha = 0.85f),
        ) {
            Column(modifier = Modifier.padding(18.dp)) {
                TabRow(
                    selectedTabIndex = authMethodTab,
                    containerColor = ElevatedNavy,
                    contentColor = NeonCyan,
                    modifier = Modifier.clip(RoundedCornerShape(14.dp)),
                ) {
                    Tab(
                        selected = authMethodTab == 0,
                        onClick = { authMethodTab = 0 },
                        text = { Text("Email & Password") },
                    )
                    Tab(
                        selected = authMethodTab == 1,
                        onClick = { authMethodTab = 1 },
                        text = { Text("Phone OTP") },
                    )
                }

                Spacer(modifier = Modifier.height(18.dp))

                if (authMethodTab == 0) {
                    if (isCreateAccountMode) {
                        OutlinedTextField(
                            value = name,
                            onValueChange = { name = it },
                            label = { Text("Full Name") },
                            leadingIcon = { Icon(Icons.Filled.Person, contentDescription = null) },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                            colors = fieldColors,
                            shape = RoundedCornerShape(14.dp),
                        )
                        Spacer(modifier = Modifier.height(12.dp))
                    }

                    OutlinedTextField(
                        value = email,
                        onValueChange = { email = it },
                        label = { Text("Email Address") },
                        leadingIcon = { Icon(Icons.Filled.Email, contentDescription = null) },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        colors = fieldColors,
                        shape = RoundedCornerShape(14.dp),
                    )
                    Spacer(modifier = Modifier.height(12.dp))

                    OutlinedTextField(
                        value = password,
                        onValueChange = { password = it },
                        label = { Text("Password") },
                        leadingIcon = { Icon(Icons.Filled.Lock, contentDescription = null) },
                        visualTransformation = PasswordVisualTransformation(),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        colors = fieldColors,
                        shape = RoundedCornerShape(14.dp),
                    )
                    if (password.isNotEmpty() && password.length < 6) {
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = "Password must be at least 6 characters.",
                            color = NeonPink,
                            style = MaterialTheme.typography.labelSmall,
                        )
                    }

                    if (!isCreateAccountMode) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.End,
                        ) {
                            TextButton(
                                enabled = !isBusy && email.isNotBlank(),
                                onClick = { onForgotPassword(email) },
                            ) {
                                Text("Forgot password?", color = NeonCyan)
                            }
                        }
                    } else {
                        Spacer(modifier = Modifier.height(14.dp))
                    }

                    Button(
                        enabled = !isBusy && isFirebaseConfigured && email.isNotBlank() && password.length >= 6,
                        onClick = {
                            if (isCreateAccountMode) {
                                onEmailSignUp(name, email, password)
                            } else {
                                onEmailSignIn(email, password)
                            }
                        },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(50.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = NeonCyan,
                            contentColor = MidnightAbyss,
                        ),
                        shape = RoundedCornerShape(14.dp),
                    ) {
                        if (isBusy) {
                            CircularProgressIndicator(modifier = Modifier.size(20.dp), color = MidnightAbyss)
                        } else {
                            Text(
                                text = if (isCreateAccountMode) "Create ZUNO Account" else "Sign In",
                                fontWeight = FontWeight.Bold,
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(6.dp))
                    TextButton(
                        onClick = { isCreateAccountMode = !isCreateAccountMode },
                        modifier = Modifier.align(Alignment.CenterHorizontally),
                    ) {
                        Text(
                            text = if (isCreateAccountMode) {
                                "Already have an account? Sign In"
                            } else {
                                "New to ZUNO? Create Account"
                            },
                            color = TextMuted,
                        )
                    }
                } else {
                    OutlinedTextField(
                        value = name,
                        onValueChange = { name = it },
                        label = { Text("Display Name (for new account)") },
                        leadingIcon = { Icon(Icons.Filled.Person, contentDescription = null) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        colors = fieldColors,
                        shape = RoundedCornerShape(14.dp),
                    )
                    Spacer(modifier = Modifier.height(12.dp))

                    OutlinedTextField(
                        value = phone,
                        onValueChange = { phone = it },
                        label = { Text("Mobile Number (+923001234567 or 0300...)") },
                        leadingIcon = { Icon(Icons.Filled.Phone, contentDescription = null) },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        colors = fieldColors,
                        shape = RoundedCornerShape(14.dp),
                    )
                    Spacer(modifier = Modifier.height(12.dp))

                    if (pendingVerificationId == null) {
                        Button(
                            enabled = !isBusy && isFirebaseConfigured && phone.isNotBlank(),
                            onClick = { onSendPhoneOtp(phone, name) },
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(50.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = NeonCyan,
                                contentColor = MidnightAbyss,
                            ),
                            shape = RoundedCornerShape(14.dp),
                        ) {
                            if (isBusy) {
                                CircularProgressIndicator(modifier = Modifier.size(20.dp), color = MidnightAbyss)
                            } else {
                                Text("Send SMS OTP Code", fontWeight = FontWeight.Bold)
                            }
                        }
                    } else {
                        OutlinedTextField(
                            value = otpCode,
                            onValueChange = { otpCode = it },
                            label = { Text("6-Digit OTP Verification Code") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                            colors = fieldColors,
                            shape = RoundedCornerShape(14.dp),
                        )
                        Spacer(modifier = Modifier.height(12.dp))
                        Button(
                            enabled = !isBusy && otpCode.length >= 4,
                            onClick = { onVerifyPhoneOtp(otpCode, name) },
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(50.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = NeonPink,
                                contentColor = Color.White,
                            ),
                            shape = RoundedCornerShape(14.dp),
                        ) {
                            Text("Verify & Continue", fontWeight = FontWeight.Bold)
                        }
                        TextButton(
                            onClick = onResetPhoneOtp,
                            modifier = Modifier.align(Alignment.CenterHorizontally),
                        ) {
                            Text("Change phone number", color = TextMuted)
                        }
                    }
                }

                Spacer(modifier = Modifier.height(16.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    HorizontalDivider(modifier = Modifier.weight(1f), color = BorderSlate)
                    Text("  OR  ", color = TextMuted, style = MaterialTheme.typography.labelMedium)
                    HorizontalDivider(modifier = Modifier.weight(1f), color = BorderSlate)
                }
                Spacer(modifier = Modifier.height(16.dp))

                OutlinedButton(
                    enabled = !isBusy && isFirebaseConfigured,
                    onClick = {
                        coroutineScope.launch {
                            val webClientId = context.getString(R.string.zuno_web_client_id)
                            val credManager = CredentialManager.create(context)
                            runCatching {
                                val signInOption = GetSignInWithGoogleOption.Builder(webClientId).build()
                                val request = GetCredentialRequest.Builder()
                                    .addCredentialOption(signInOption)
                                    .build()
                                credManager.getCredential(activity, request)
                            }.recoverCatching { err ->
                                if (err is NoCredentialException) {
                                    val fallbackOption = GetGoogleIdOption.Builder()
                                        .setFilterByAuthorizedAccounts(false)
                                        .setServerClientId(webClientId)
                                        .setAutoSelectEnabled(false)
                                        .build()
                                    val fallbackRequest = GetCredentialRequest.Builder()
                                        .addCredentialOption(fallbackOption)
                                        .build()
                                    credManager.getCredential(activity, fallbackRequest)
                                } else {
                                    throw err
                                }
                            }.onSuccess { result ->
                                val cred = result.credential
                                if (cred is CustomCredential &&
                                    cred.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
                                ) {
                                    val googleCred = GoogleIdTokenCredential.createFrom(cred.data)
                                    onGoogleIdToken(googleCred.idToken)
                                } else {
                                    onError("Unsupported Google credential returned.")
                                }
                            }.onFailure { err ->
                                if (err is NoCredentialException) {
                                    onError("No Google account available or APK SHA-1 is not registered in Firebase Console (com.zuno.app). You can also sign in with Email & Password.")
                                } else {
                                    onError(err.localizedMessage ?: "Google sign-in canceled or failed.")
                                }
                            }
                        }
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(50.dp),
                    shape = RoundedCornerShape(14.dp),
                    border = androidx.compose.foundation.BorderStroke(1.dp, NeonCyan.copy(alpha = 0.5f)),
                ) {
                    Text("Continue with Google", color = TextPrimary, fontWeight = FontWeight.SemiBold)
                }

                Spacer(modifier = Modifier.height(10.dp))

                OutlinedButton(
                    enabled = !isBusy && isFirebaseConfigured,
                    onClick = {
                        val fbAppId = context.getString(R.string.facebook_app_id)
                        if (fbAppId.startsWith("REPLACE_") || fbAppId.isBlank()) {
                            onError("Facebook App ID is not configured yet in strings.xml.")
                            return@OutlinedButton
                        }
                        val loginManager = LoginManager.getInstance()
                        loginManager.registerCallback(
                            activity.facebookCallbackManager,
                            object : FacebookCallback<LoginResult> {
                                override fun onSuccess(result: LoginResult) {
                                    onFacebookToken(result.accessToken.token)
                                }

                                override fun onCancel() {
                                    onError("Facebook login canceled.")
                                }

                                override fun onError(error: FacebookException) {
                                    onError(error.localizedMessage ?: "Facebook login failed.")
                                }
                            }
                        )
                        loginManager.logInWithReadPermissions(activity, listOf("email", "public_profile"))
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(50.dp),
                    shape = RoundedCornerShape(14.dp),
                    border = androidx.compose.foundation.BorderStroke(1.dp, VioletAccent.copy(alpha = 0.6f)),
                ) {
                    Text("Continue with Facebook", color = TextPrimary, fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}
