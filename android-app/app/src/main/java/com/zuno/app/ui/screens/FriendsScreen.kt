package com.zuno.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.weight
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.People
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.unit.dp
import com.zuno.app.core.theme.CardSurface
import com.zuno.app.core.theme.MidnightAbyss
import com.zuno.app.core.theme.NeonCyan
import com.zuno.app.core.theme.NeonPink
import com.zuno.app.core.theme.TextMuted
import com.zuno.app.core.theme.TextPrimary
import com.zuno.app.ui.components.ZunoAvatar
import com.zuno.app.ui.state.ZunoMainViewModel
import com.zuno.app.ui.state.ZunoUiState

@Composable
fun FriendsScreen(
    uiState: ZunoUiState,
    viewModel: ZunoMainViewModel,
    onOpenProfile: (String) -> Unit,
) {
    val myUid = uiState.currentUser?.uid.orEmpty()
    val friends = uiState.profiles
        .filter { it.uid != myUid && (uiState.followingUids.contains(it.uid) || uiState.followerUids.contains(it.uid)) }
        .distinctBy { it.uid }

    Column(
        modifier = Modifier.fillMaxSize().background(MidnightAbyss).padding(16.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Filled.People, contentDescription = null, tint = NeonCyan, modifier = Modifier.size(26.dp))
            Spacer(Modifier.size(10.dp))
            Text("Friends", color = TextPrimary, style = MaterialTheme.typography.headlineSmall)
        }
        Text("People you follow and people who follow you", color = TextMuted, style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(top = 4.dp, bottom = 16.dp))
        if (friends.isEmpty()) {
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Text("Your Friends List is empty. Discover creators and follow them to connect.", color = TextMuted)
            }
        } else {
            LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                items(friends, key = { it.uid }) { profile ->
                    Row(
                        modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(CardSurface)
                            .clickable { onOpenProfile(profile.uid) }.padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        ZunoAvatar(photoUrl = profile.photoUrl, displayName = profile.displayName, size = 46.dp)
                        Column(Modifier.weight(1f).padding(start = 12.dp)) {
                            Text(profile.displayName, color = TextPrimary, style = MaterialTheme.typography.titleSmall)
                            Text(if (uiState.followingUids.contains(profile.uid) && uiState.followerUids.contains(profile.uid)) "Mutual friend" else if (uiState.followingUids.contains(profile.uid)) "Following" else "Follower", color = TextMuted, style = MaterialTheme.typography.bodySmall)
                            if (profile.zunoId.isNotBlank()) Text("ZUNO ID: ${profile.zunoId}", color = TextMuted, style = MaterialTheme.typography.labelSmall)
                        }
                        if (!uiState.followingUids.contains(profile.uid)) {
                            TextButton(onClick = { viewModel.toggleFollow(profile.uid) }) { Text("Follow", color = NeonPink) }
                        } else {
                            TextButton(onClick = { viewModel.toggleFollow(profile.uid) }) { Text("Following", color = TextMuted) }
                        }
                    }
                }
            }
        }
    }
}
