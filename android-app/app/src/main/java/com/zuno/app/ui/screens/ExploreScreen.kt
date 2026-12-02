package com.zuno.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyGridState
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Photo
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.zuno.app.core.model.ZunoCatalog
import com.zuno.app.core.model.ZunoDomainRules
import com.zuno.app.core.theme.BorderSlate
import com.zuno.app.core.theme.CardSurface
import com.zuno.app.core.theme.ElevatedNavy
import com.zuno.app.core.theme.MidnightAbyss
import com.zuno.app.core.theme.NeonCyan
import com.zuno.app.core.theme.NeonPink
import com.zuno.app.core.theme.TextMuted
import com.zuno.app.core.theme.TextPrimary
import com.zuno.app.ui.components.ZunoAvatar
import com.zuno.app.ui.components.ZunoBlueTickBadge
import com.zuno.app.ui.components.ZunoMediaImage
import com.zuno.app.ui.state.ZunoUiState

@Composable
fun ExploreScreen(
    uiState: ZunoUiState,
    gridState: LazyGridState,
    onOpenCreatorProfile: (String) -> Unit,
    onSelectVideoInFeed: (String) -> Unit,
) {
    var queryText by rememberSaveable { mutableStateOf("") }
    var selectedFilter by rememberSaveable { mutableStateOf("All") }

    val cleanQuery = queryText.trim().lowercase()

    val matchingCreators = remember(uiState.profiles, cleanQuery) {
        if (cleanQuery.isBlank()) {
            uiState.profiles.take(20)
        } else {
            uiState.profiles.filter { profile ->
                profile.displayName.lowercase().contains(cleanQuery) ||
                    profile.zunoId.lowercase().contains(cleanQuery) ||
                    profile.bio.lowercase().contains(cleanQuery)
            }
        }
    }

    val matchingVideos = remember(uiState.videos, cleanQuery, selectedFilter) {
        uiState.videos.filter { video ->
            val blob = "${video.title} ${video.caption} ${video.audioLabel}".lowercase()
            val filterOk = when (selectedFilter) {
                "All" -> true
                "Videos" -> video.mediaType == "video"
                "Photos" -> video.mediaType == "photo"
                else -> blob.contains(selectedFilter.lowercase())
            }
            val queryOk = if (cleanQuery.isBlank()) {
                true
            } else {
                video.title.lowercase().contains(cleanQuery) ||
                    video.caption.lowercase().contains(cleanQuery) ||
                    video.creatorName.lowercase().contains(cleanQuery) ||
                    video.creatorZunoId.lowercase().contains(cleanQuery) ||
                    video.audioLabel.lowercase().contains(cleanQuery)
            }
            filterOk && queryOk
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MidnightAbyss)
            .statusBarsPadding(),
    ) {
        Column(modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp)) {
            Text(
                text = "Explore ZUNO",
                style = MaterialTheme.typography.headlineSmall,
                color = TextPrimary,
                fontWeight = FontWeight.Bold,
            )
            Spacer(modifier = Modifier.height(10.dp))

            OutlinedTextField(
                value = queryText,
                onValueChange = { queryText = it },
                placeholder = { Text("Search users, ZUNO ID, hashtags, or videos...", color = TextMuted) },
                leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null, tint = NeonCyan) },
                trailingIcon = {
                    if (queryText.isNotEmpty()) {
                        IconButton(onClick = { queryText = "" }) {
                            Icon(Icons.Filled.Close, contentDescription = "Clear", tint = TextMuted)
                        }
                    }
                },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(16.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = NeonCyan,
                    unfocusedBorderColor = BorderSlate,
                    focusedTextColor = TextPrimary,
                    unfocusedTextColor = TextPrimary,
                    focusedContainerColor = CardSurface,
                    unfocusedContainerColor = ElevatedNavy,
                ),
            )

            Spacer(modifier = Modifier.height(10.dp))

            // Trending Hashtags Strip
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                items(ZunoCatalog.TRENDING_HASHTAGS) { tag ->
                    val active = queryText.equals(tag, ignoreCase = true)
                    Surface(
                        color = if (active) NeonPink else ElevatedNavy,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, if (active) NeonPink else BorderSlate),
                        modifier = Modifier.clickable {
                            queryText = if (active) "" else tag
                        },
                    ) {
                        Text(
                            text = tag,
                            color = if (active) Color.White else NeonCyan,
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // Category Pills
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                items(ZunoCatalog.EXPLORE_CATEGORIES) { chip ->
                    val selected = selectedFilter == chip
                    Surface(
                        color = if (selected) NeonCyan else CardSurface,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.clickable { selectedFilter = chip },
                    ) {
                        Text(
                            text = chip,
                            color = if (selected) MidnightAbyss else TextPrimary,
                            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                            style = MaterialTheme.typography.labelLarge,
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 7.dp),
                        )
                    }
                }
            }
        }

        LazyVerticalGrid(
            columns = GridCells.Fixed(2),
            state = gridState,
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
            modifier = Modifier.fillMaxSize(),
        ) {
            if (matchingCreators.isNotEmpty()) {
                item(span = { GridItemSpan(2) }) {
                    Column {
                        Text(
                            text = if (cleanQuery.isBlank()) "ZUNO Members (${uiState.profiles.size})" else "Matching Users (${matchingCreators.size})",
                            style = MaterialTheme.typography.titleSmall,
                            color = NeonCyan,
                            fontWeight = FontWeight.Bold,
                        )
                        Spacer(modifier = Modifier.height(8.dp))
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            items(matchingCreators, key = { it.uid }) { creator ->
                                Surface(
                                    color = CardSurface,
                                    shape = RoundedCornerShape(16.dp),
                                    border = BorderStroke(1.dp, BorderSlate),
                                    modifier = Modifier
                                        .width(136.dp)
                                        .clickable { onOpenCreatorProfile(creator.uid) },
                                ) {
                                    Column(
                                        modifier = Modifier.padding(12.dp),
                                        horizontalAlignment = Alignment.CenterHorizontally,
                                    ) {
                                        ZunoAvatar(
                                            photoUrl = creator.photoUrl,
                                            displayName = creator.displayName,
                                            size = 52.dp,
                                            borderColor = if (creator.blueTickActive) NeonCyan else NeonPink,
                                        )
                                        Spacer(modifier = Modifier.height(8.dp))
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            Text(
                                                text = creator.displayName,
                                                color = TextPrimary,
                                                style = MaterialTheme.typography.labelLarge,
                                                fontWeight = FontWeight.SemiBold,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis,
                                                modifier = Modifier.weight(1f, fill = false),
                                            )
                                            if (creator.blueTickActive) {
                                                Spacer(modifier = Modifier.width(3.dp))
                                                ZunoBlueTickBadge(size = 14.dp)
                                            }
                                        }
                                        Text(
                                            text = if (creator.zunoId.isNotBlank()) "ID ${creator.zunoId}" else "Creator",
                                            color = TextMuted,
                                            style = MaterialTheme.typography.labelSmall,
                                        )
                                    }
                                }
                            }
                        }
                        Spacer(modifier = Modifier.height(10.dp))
                        Text(
                            text = "Posts (${matchingVideos.size})",
                            style = MaterialTheme.typography.titleSmall,
                            color = TextPrimary,
                            fontWeight = FontWeight.Bold,
                        )
                    }
                }
            }

            if (matchingVideos.isEmpty()) {
                item(span = { GridItemSpan(2) }) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(160.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text("No matching videos or photos found.", color = TextMuted)
                    }
                }
            } else {
                items(matchingVideos, key = { it.id }) { video ->
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .aspectRatio(0.72f)
                            .clip(RoundedCornerShape(16.dp))
                            .border(1.dp, BorderSlate, RoundedCornerShape(16.dp))
                            .background(CardSurface)
                            .clickable { onSelectVideoInFeed(video.id) },
                    ) {
                        ZunoMediaImage(
                            source = video.thumbnail,
                            contentDescription = video.caption,
                            modifier = Modifier.fillMaxSize(),
                            contentScale = ContentScale.Crop,
                        )
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(88.dp)
                                .align(Alignment.BottomCenter)
                                .background(
                                    Brush.verticalGradient(
                                        listOf(Color.Transparent, MidnightAbyss.copy(alpha = 0.92f))
                                    )
                                ),
                        )
                        Surface(
                            color = MidnightAbyss.copy(alpha = 0.65f),
                            shape = RoundedCornerShape(8.dp),
                            modifier = Modifier
                                .align(Alignment.TopEnd)
                                .padding(8.dp),
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 3.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Icon(
                                    imageVector = if (video.mediaType == "video") Icons.Filled.PlayArrow else Icons.Filled.Photo,
                                    contentDescription = video.mediaType,
                                    tint = NeonCyan,
                                    modifier = Modifier.size(13.dp),
                                )
                                if (video.mediaType == "video") {
                                    Spacer(modifier = Modifier.width(2.dp))
                                    Text(
                                        text = "${video.durationSec}s",
                                        color = TextPrimary,
                                        style = MaterialTheme.typography.labelSmall,
                                    )
                                }
                            }
                        }
                        Column(
                            modifier = Modifier
                                .align(Alignment.BottomStart)
                                .padding(10.dp),
                        ) {
                            Text(
                                text = video.caption.ifBlank { video.title }.ifBlank { "ZUNO Post" },
                                color = TextPrimary,
                                style = MaterialTheme.typography.labelLarge,
                                fontWeight = FontWeight.SemiBold,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text(
                                    text = video.creatorName,
                                    color = NeonCyan,
                                    style = MaterialTheme.typography.labelSmall,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f),
                                )
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(
                                        imageVector = Icons.Filled.Visibility,
                                        contentDescription = null,
                                        tint = TextMuted,
                                        modifier = Modifier.size(12.dp),
                                    )
                                    Spacer(modifier = Modifier.width(3.dp))
                                    Text(
                                        text = ZunoDomainRules.formatCompactCount(video.viewsCount),
                                        color = TextMuted,
                                        style = MaterialTheme.typography.labelSmall,
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
