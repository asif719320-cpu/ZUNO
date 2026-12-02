package com.zuno.app.core.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable

private val ZunoDarkColorScheme = darkColorScheme(
    primary = NeonCyan,
    onPrimary = MidnightAbyss,
    secondary = VioletAccent,
    onSecondary = TextPrimary,
    tertiary = NeonPink,
    background = MidnightAbyss,
    onBackground = TextPrimary,
    surface = ElevatedNavy,
    onSurface = TextPrimary,
    surfaceVariant = CardSurface,
    onSurfaceVariant = TextMuted,
    outline = BorderSlate,
    error = RoseAlert,
)

@Composable
fun ZunoTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = ZunoDarkColorScheme,
        typography = ZunoTypography,
        content = content,
    )
}
