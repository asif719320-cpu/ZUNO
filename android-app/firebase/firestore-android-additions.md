# ZUNO Android Firebase Integration Reference

## 1. Existing Firebase Project & Named Firestore Database
- **Firebase Project ID**: `sonorous-boulevard-2q7xb`
- **Firestore Database ID**: `ai-studio-zuno-91f484ff-15c7-4e46-996a-2f7ed8b6929d`
- **Storage Bucket**: `sonorous-boulevard-2q7xb.firebasestorage.app`

## 2. Additive Firestore Schema Updates Already Deployed
To support the native Android app cleanly without breaking any existing ZUNO web data or web users:
1. `users/{uid}` optionally stores `fcmToken` (string, up to 500 chars).
2. `videos/{videoId}` optionally stores `videoUrl` (Cloud Storage HTTPS URL, up to 2048 chars) and `storagePath` (`videos/{uid}/{videoId}.mp4`). Legacy web videos using `/videos/{videoId}/chunks` continue to play on Android as well.
3. `users/{uid}/notifications/{notificationId}` stores real-time Follow, Like, Comment, and Message activity alerts.

## 3. Firebase Cloud Storage Rules
Deploy `android-app/firebase/storage.rules` in Firebase Console -> Storage -> Rules so Android media uploads under `/videos/{uid}/...`, `/thumbnails/{uid}/...`, and `/avatars/{uid}/...` are protected and accessible.
