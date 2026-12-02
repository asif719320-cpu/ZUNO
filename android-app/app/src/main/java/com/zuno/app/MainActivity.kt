package com.zuno.app

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Surface
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.facebook.CallbackManager
import com.facebook.FacebookSdk
import com.zuno.app.core.theme.MidnightAbyss
import com.zuno.app.core.theme.ZunoTheme
import com.zuno.app.ui.navigation.ZunoNavHost
import com.zuno.app.ui.state.ZunoMainViewModel

class MainActivity : ComponentActivity() {

    private val viewModel: ZunoMainViewModel by viewModels {
        ZunoMainViewModel.Factory((application as ZunoApplication).container)
    }

    val facebookCallbackManager: CallbackManager by lazy {
        CallbackManager.Factory.create()
    }

    private val notificationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { _ -> }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        val fbAppId = getString(R.string.facebook_app_id)
        if (!fbAppId.startsWith("REPLACE_") && fbAppId.isNotBlank()) {
            runCatching {
                FacebookSdk.setApplicationId(fbAppId)
                FacebookSdk.setClientToken(getString(R.string.facebook_client_token))
                FacebookSdk.sdkInitialize(applicationContext)
            }
        }

        setContent {
            val state by viewModel.uiState.collectAsStateWithLifecycle()

            LaunchedEffect(state.currentUser?.uid) {
                if (state.currentUser != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    val granted = ContextCompat.checkSelfPermission(
                        this@MainActivity,
                        Manifest.permission.POST_NOTIFICATIONS
                    ) == PackageManager.PERMISSION_GRANTED
                    if (!granted) {
                        notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                    }
                }
            }

            ZunoTheme {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MidnightAbyss
                ) {
                    ZunoNavHost(
                        viewModel = viewModel,
                        activity = this@MainActivity,
                    )
                }
            }
        }
    }

    @Deprecated("Required by Facebook Login SDK callback dispatch")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        val fbAppId = getString(R.string.facebook_app_id)
        if (!fbAppId.startsWith("REPLACE_") && fbAppId.isNotBlank()) {
            facebookCallbackManager.onActivityResult(requestCode, resultCode, data)
        }
        super.onActivityResult(requestCode, resultCode, data)
    }

    override fun onStop() {
        super.onStop()
        viewModel.playbackManager.pause()
    }
}
