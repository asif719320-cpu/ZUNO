package com.zuno.app.media

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.media.MediaPlayer
import android.net.Uri
import com.zuno.app.core.model.RoyaltyFreeTrack
import com.zuno.app.core.model.ZunoCatalog
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.pow
import kotlin.math.sin

class ZunoAudioEngine(private val context: Context) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var synthJob: Job? = null
    private var mediaPlayer: MediaPlayer? = null
    private var activeTrackId: String? = null
    @Volatile
    private var masterVolume: Float = 0.35f

    private fun midiToFreq(midi: Int): Double = 440.0 * 2.0.pow((midi - 69.0) / 12.0)

    fun startTrack(trackId: String, volume: Float = masterVolume) {
        val track = ZunoCatalog.ROYALTY_FREE_TRACKS.firstOrNull { it.id == trackId } ?: run {
            stop()
            return
        }
        masterVolume = volume.coerceIn(0f, 1f)
        if (activeTrackId == trackId && synthJob?.isActive == true) {
            return
        }
        stop()
        activeTrackId = trackId

        val sampleRate = 22050
        val stepMs = (60_000.0 / track.bpm / 2.0).toLong().coerceAtLeast(95L)
        val samplesPerStep = ((sampleRate * stepMs) / 1000L).toInt().coerceAtLeast(1024)
        val minBuf = AudioTrack.getMinBufferSize(
            sampleRate,
            AudioFormat.CHANNEL_OUT_MONO,
            AudioFormat.ENCODING_PCM_16BIT,
        ).coerceAtLeast(samplesPerStep * 2)

        val audioTrack = runCatching {
            AudioTrack.Builder()
                .setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                        .build()
                )
                .setAudioFormat(
                    AudioFormat.Builder()
                        .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                        .setSampleRate(sampleRate)
                        .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                        .build()
                )
                .setBufferSizeInBytes(minBuf)
                .setTransferMode(AudioTrack.MODE_STREAM)
                .build()
        }.getOrNull() ?: return

        synthJob = scope.launch {
            var stepIndex = 0
            val pcm = ShortArray(samplesPerStep)
            runCatching { audioTrack.play() }
            try {
                while (isActive) {
                    renderStepPcm(track, stepIndex, samplesPerStep, sampleRate, pcm)
                    audioTrack.write(pcm, 0, pcm.size)
                    stepIndex++
                    delay(1L)
                }
            } finally {
                runCatching { audioTrack.stop() }
                runCatching { audioTrack.release() }
            }
        }
    }

    fun startCustomUri(uri: Uri, volume: Float = masterVolume) {
        stop()
        masterVolume = volume.coerceIn(0f, 1f)
        runCatching {
            val mp = MediaPlayer().apply {
                setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                        .build()
                )
                setDataSource(context, uri)
                isLooping = true
                setVolume(masterVolume, masterVolume)
                prepare()
                start()
            }
            mediaPlayer = mp
            activeTrackId = uri.toString()
        }
    }

    fun setVolume(volume: Float) {
        masterVolume = volume.coerceIn(0f, 1f)
        runCatching { mediaPlayer?.setVolume(masterVolume, masterVolume) }
    }

    fun stop() {
        synthJob?.cancel()
        synthJob = null
        runCatching { mediaPlayer?.stop() }
        runCatching { mediaPlayer?.release() }
        mediaPlayer = null
        activeTrackId = null
    }

    fun getActiveId(): String? = activeTrackId

    private fun renderStepPcm(
        track: RoyaltyFreeTrack,
        stepIndex: Int,
        samplesPerStep: Int,
        sampleRate: Int,
        out: ShortArray,
    ) {
        val step = stepIndex % 16
        val scaleLen = track.scale.size.coerceAtLeast(1)

        val hasKick = when (track.pattern) {
            "ambient" -> step == 0 || step == 8
            "trap", "phonk" -> step == 0 || step == 3 || step == 6 || step == 10 || step == 12
            "desi" -> step == 0 || step == 3 || step == 8 || step == 11
            else -> step % 4 == 0
        }

        val hasBass = step == 0 || step == 4 || step == 8 || step == 12
        val bassMidi = track.rootMidi - 12 + track.scale[((step / 4) * 2) % scaleLen]
        val bassFreq = midiToFreq(bassMidi)

        val melodicSteps = when (track.pattern) {
            "ambient" -> setOf(0, 6, 10)
            "lofi" -> setOf(0, 3, 6, 8, 11, 14)
            else -> setOf(0, 2, 3, 5, 8, 10, 12, 14)
        }
        val hasMelody = melodicSteps.contains(step)
        val leadMidi = track.rootMidi + 12 + track.scale[(step + stepIndex / 16) % scaleLen]
        val leadFreq = midiToFreq(leadMidi)

        val vol = masterVolume.toDouble()
        for (i in 0 until samplesPerStep) {
            val t = i.toDouble() / sampleRate.toDouble()
            var sample = 0.0

            if (hasKick && t < 0.14) {
                val kickFreq = 130.0 - (90.0 * (t / 0.14))
                val env = exp(-t * 22.0)
                sample += sin(2.0 * PI * kickFreq * t) * 0.55 * env
            }
            if (hasBass) {
                val env = exp(-t * 5.0)
                sample += sin(2.0 * PI * bassFreq * t) * 0.30 * env
            }
            if (hasMelody) {
                val env = exp(-t * 7.5)
                val tone = if (track.pattern == "synth" || track.pattern == "phonk") {
                    val phase = (leadFreq * t) % 1.0
                    (phase * 2.0 - 1.0) * 0.65
                } else {
                    sin(2.0 * PI * leadFreq * t)
                }
                sample += tone * 0.28 * env
            }

            val mixed = (sample * vol * 32767.0).toInt().coerceIn(-32767, 32767)
            out[i] = mixed.toShort()
        }
    }
}
