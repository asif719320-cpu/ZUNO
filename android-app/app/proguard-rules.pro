-keepattributes *Annotation*
-keepattributes Signature
-keepattributes InnerClasses
-keepattributes EnclosingMethod

# Keep Firestore / Auth / Firebase Config model classes
-keepclassmembers class com.zuno.app.core.model.** { *; }
-keep class com.zuno.app.core.model.** { *; }
-keep class com.zuno.app.core.firebase.** { *; }

# Keep AndroidX Credential Manager & Google Identity
-keep class androidx.credentials.** { *; }
-keep class com.google.android.libraries.identity.googleid.** { *; }

# Keep Firebase & Play Services reflection entries
-keep class com.google.firebase.** { *; }
-dontwarn com.google.errorprone.annotations.**
-dontwarn javax.annotation.**
-dontwarn com.facebook.**
