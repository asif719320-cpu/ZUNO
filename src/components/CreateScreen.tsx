import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Captions,
  Check,
  Columns2,
  Film,
  Gauge,
  Image as ImageIcon,
  Music,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Timer,
  Trash2,
  Type,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { ASSETS } from '../data/zunoData';
import { DuetSource, VideoPost } from '../types';
import {
  MUSIC_CATEGORIES,
  MusicCategory,
  ROYALTY_FREE_TRACKS,
  RoyaltyFreeTrack,
  musicEngine,
} from '../utils/royaltyFreeAudio';
import {
  captureVideoElementPoster,
  compressImageFileToDataUrl,
  extractThumbnailFromVideoUrl,
  saveVideoBlob,
} from '../utils/videoStorage';
import { MediaImage } from './MediaImage';

import { MAX_FIRESTORE_VIDEO_BYTES } from '../firebase';

interface CreateScreenProps {
  onPublishPost: (post: VideoPost, videoBlob?: Blob | null) => Promise<void> | void;
  onGoToProfile: () => void;
  onClose: () => void;
  isPhoneFrame: boolean;
  duetSource?: DuetSource | null;
  onClearDuet?: () => void;
  defaultAutoCaptions?: boolean;
  currentUserHandle?: string;
  currentUserName?: string;
}

type CaptureMode = '15s' | '60s' | '3m' | 'Photo';
type SpeedOption = '0.5x' | '1x' | '2x' | '3x';
type VisualEffect = 'None' | 'Neon Edge' | 'Violet Aura' | 'Mirror' | 'Cinematic' | 'Vignette';
type FilterCategory = 'All' | 'Neon' | 'Monochrome' | 'Night' | 'Portrait' | 'Vibe';

interface CameraFilterPreset {
  id: string;
  name: string;
  category: Exclude<FilterCategory, 'All'>;
  contrast: number;
  saturate: number;
  brightness: number;
  hueRotate: number;
  sepia: number;
  grayscale: number;
  tint?: string;
  swatchGradient: string;
}

const CAMERA_FILTERS: CameraFilterPreset[] = [
  {
    id: 'normal',
    name: 'Normal',
    category: 'Portrait',
    contrast: 1,
    saturate: 1,
    brightness: 1,
    hueRotate: 0,
    sepia: 0,
    grayscale: 0,
    swatchGradient: 'from-[#1B2A6B] via-[#4C1D95] to-[#0891B2]',
  },
  {
    id: 'neon-cyan',
    name: 'Neon Cyan',
    category: 'Neon',
    contrast: 1.32,
    saturate: 1.48,
    brightness: 1.06,
    hueRotate: 12,
    sepia: 0,
    grayscale: 0,
    tint: 'rgba(0, 229, 255, 0.2)',
    swatchGradient: 'from-[#04142E] via-[#06B6D4] to-[#00E5FF]',
  },
  {
    id: 'neon-magenta',
    name: 'Neon Pink',
    category: 'Neon',
    contrast: 1.28,
    saturate: 1.52,
    brightness: 1.04,
    hueRotate: -18,
    sepia: 0,
    grayscale: 0,
    tint: 'rgba(236, 72, 153, 0.22)',
    swatchGradient: 'from-[#1E0B36] via-[#8B5CF6] to-[#EC4899]',
  },
  {
    id: 'neon-crisp',
    name: 'Neon Crisp',
    category: 'Neon',
    contrast: 1.26,
    saturate: 1.38,
    brightness: 1.05,
    hueRotate: 0,
    sepia: 0,
    grayscale: 0,
    tint: 'rgba(0, 229, 255, 0.14)',
    swatchGradient: 'from-[#0F172A] via-[#3B82F6] to-[#22D3EE]',
  },
  {
    id: 'mono-noir',
    name: 'Mono Noir',
    category: 'Monochrome',
    contrast: 1.42,
    saturate: 0,
    brightness: 0.96,
    hueRotate: 0,
    sepia: 0,
    grayscale: 1,
    swatchGradient: 'from-black via-zinc-700 to-zinc-200',
  },
  {
    id: 'silver-chrome',
    name: 'Silver B&W',
    category: 'Monochrome',
    contrast: 1.18,
    saturate: 0,
    brightness: 1.08,
    hueRotate: 0,
    sepia: 0,
    grayscale: 1,
    swatchGradient: 'from-slate-950 via-slate-500 to-white',
  },
  {
    id: 'soft-mono',
    name: 'Soft Mono',
    category: 'Monochrome',
    contrast: 0.96,
    saturate: 0.08,
    brightness: 1.05,
    hueRotate: 0,
    sepia: 0.12,
    grayscale: 0.92,
    swatchGradient: 'from-stone-900 via-stone-500 to-stone-200',
  },
  {
    id: 'cyber-noir',
    name: 'Cyber Noir',
    category: 'Monochrome',
    contrast: 1.35,
    saturate: 0,
    brightness: 0.98,
    hueRotate: 0,
    sepia: 0,
    grayscale: 1,
    swatchGradient: 'from-neutral-950 via-neutral-600 to-neutral-300',
  },
  {
    id: 'navy-dusk',
    name: 'Navy Dusk',
    category: 'Night',
    contrast: 1.14,
    saturate: 0.92,
    brightness: 0.96,
    hueRotate: 195,
    sepia: 0.08,
    grayscale: 0,
    tint: 'rgba(14, 30, 84, 0.22)',
    swatchGradient: 'from-[#05091A] via-[#1E3A8A] to-[#38BDF8]',
  },
  {
    id: 'violet-haze',
    name: 'Violet Haze',
    category: 'Vibe',
    contrast: 1.08,
    saturate: 1.28,
    brightness: 1.02,
    hueRotate: 250,
    sepia: 0.1,
    grayscale: 0,
    tint: 'rgba(139, 92, 246, 0.18)',
    swatchGradient: 'from-[#170F38] via-[#6D28D9] to-[#A78BFA]',
  },
  {
    id: 'warm-glow',
    name: 'Warm Glow',
    category: 'Portrait',
    contrast: 1.06,
    saturate: 1.2,
    brightness: 1.06,
    hueRotate: -12,
    sepia: 0.22,
    grayscale: 0,
    tint: 'rgba(245, 158, 11, 0.1)',
    swatchGradient: 'from-[#451A03] via-[#D97706] to-[#FCD34D]',
  },
  {
    id: 'soft-film',
    name: 'Soft Film',
    category: 'Portrait',
    contrast: 0.94,
    saturate: 0.86,
    brightness: 1.07,
    hueRotate: 0,
    sepia: 0.14,
    grayscale: 0,
    swatchGradient: 'from-[#1E293B] via-[#64748B] to-[#CBD5E1]',
  },
  {
    id: 'ice-mint',
    name: 'Ice Mint',
    category: 'Vibe',
    contrast: 1.12,
    saturate: 1.15,
    brightness: 1.03,
    hueRotate: 155,
    sepia: 0,
    grayscale: 0,
    tint: 'rgba(34, 211, 238, 0.14)',
    swatchGradient: 'from-[#042F2E] via-[#0D9488] to-[#5EEAD4]',
  },
];

const EFFECT_STYLES: Record<VisualEffect, string> = {
  None: '',
  'Neon Edge': 'ring-4 ring-inset ring-[#00E5FF]/65 saturate-150',
  'Violet Aura': 'sepia-[.12] hue-rotate-[220deg] contrast-115',
  Mirror: '-scale-x-100',
  Cinematic: 'contrast-125 brightness-95 saturate-85',
  Vignette: 'shadow-[inset_0_0_90px_rgba(5,9,26,0.92)]',
};

const DURATIONS: Record<Exclude<CaptureMode, 'Photo'>, number> = {
  '15s': 15,
  '60s': 60,
  '3m': 180,
};

function buildCssFilter(
  preset: CameraFilterPreset,
  intensityPct: number,
  beautyOn: boolean,
  flashOn: boolean
): string {
  const ratio = Math.max(0, Math.min(1, intensityPct / 100));
  const lerp = (base: number, target: number) => base + (target - base) * ratio;

  const contrast = lerp(1, preset.contrast) * (beautyOn ? 0.96 : 1);
  const saturate = lerp(1, preset.saturate) * (beautyOn ? 1.06 : 1);
  const brightness =
    lerp(1, preset.brightness) * (beautyOn ? 1.04 : 1) * (flashOn ? 1.08 : 1);
  const hueRotate = preset.hueRotate * ratio;
  const sepia = preset.sepia * ratio;
  const grayscale = preset.grayscale * ratio;

  return [
    `contrast(${contrast.toFixed(2)})`,
    `saturate(${saturate.toFixed(2)})`,
    `brightness(${brightness.toFixed(2)})`,
    hueRotate !== 0 ? `hue-rotate(${hueRotate.toFixed(0)}deg)` : '',
    sepia > 0 ? `sepia(${sepia.toFixed(2)})` : '',
    grayscale > 0 ? `grayscale(${grayscale.toFixed(2)})` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

export function CreateScreen({
  onPublishPost,
  onGoToProfile,
  onClose,
  isPhoneFrame,
  duetSource = null,
  onClearDuet,
  defaultAutoCaptions = true,
  currentUserHandle = '@creator.zuno',
  currentUserName = 'ZUNO Creator',
}: CreateScreenProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nativeCaptureInputRef = useRef<HTMLInputElement | null>(null);
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordedBlobRef = useRef<Blob | null>(null);
  const capturedPosterRef = useRef<string | null>(null);
  const stopResolveRef = useRef<(() => void) | null>(null);
  const renderRafRef = useRef<number | null>(null);
  const bakedInVideoRef = useRef<boolean>(false);
  const previewClearTimerRef = useRef<number | null>(null);

  const [step, setStep] = useState<'camera' | 'edit' | 'post'>('camera');
  const [captureMode, setCaptureMode] = useState<CaptureMode>('15s');
  const [speed, setSpeed] = useState<SpeedOption>('1x');
  const [timerSec, setTimerSec] = useState<0 | 3 | 10>(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedSec, setRecordedSec] = useState(0);

  const [isFlipped, setIsFlipped] = useState(false);
  const [flashOn, setFlashOn] = useState(false);
  const [beautyOn, setBeautyOn] = useState(false);
  const [includeCaptions, setIncludeCaptions] = useState(defaultAutoCaptions);

  const [selectedFilterId, setSelectedFilterId] = useState<string>('normal');
  const [filterIntensity, setFilterIntensity] = useState<number>(85);
  const [filterCategory, setFilterCategory] = useState<FilterCategory>('All');
  const [filterBanner, setFilterBanner] = useState<string | null>(null);

  const [selectedEffect, setSelectedEffect] = useState<VisualEffect>('None');

  const [activeTray, setActiveTray] = useState<
    'none' | 'filters' | 'effects' | 'speed'
  >('none');
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [uploadedType, setUploadedType] = useState<'video' | 'photo'>('video');
  const [capturedPosterUrl, setCapturedPosterUrl] = useState<string | null>(null);
  const [galleryPreviewVisible, setGalleryPreviewVisible] = useState(false);

  const [overlayText, setOverlayText] = useState('');
  const [showTextEditor, setShowTextEditor] = useState(false);
  const [caption, setCaption] = useState('');
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishedToast, setPublishedToast] = useState(false);
  const [publishNotice, setPublishNotice] = useState<string | null>(null);

  const customAudioInputRef = useRef<HTMLInputElement | null>(null);
  const customAudioElRef = useRef<HTMLAudioElement | null>(null);
  const [musicLibraryOpen, setMusicLibraryOpen] = useState(false);
  const [musicSearch, setMusicSearch] = useState('');
  const [musicCategory, setMusicCategory] = useState<MusicCategory>('All');
  const [previewingTrackId, setPreviewingTrackId] = useState<string | null>(null);
  const [selectedMusic, setSelectedMusic] = useState<{
    id?: string;
    title: string;
    customUrl?: string;
  } | null>(null);
  const [musicVolume, setMusicVolume] = useState<number>(65);
  const [musicPreviewMuted, setMusicPreviewMuted] = useState(false);

  const filteredMusicTracks = useMemo(() => {
    const q = musicSearch.trim().toLowerCase();
    return ROYALTY_FREE_TRACKS.filter((track) => {
      const catOk = musicCategory === 'All' || track.category === musicCategory;
      if (!catOk) return false;
      if (!q) return true;
      return (
        track.title.toLowerCase().includes(q) ||
        track.category.toLowerCase().includes(q)
      );
    });
  }, [musicSearch, musicCategory]);

  const stopAllMusicPreview = () => {
    musicEngine.stop();
    if (customAudioElRef.current) {
      customAudioElRef.current.pause();
      customAudioElRef.current.currentTime = 0;
    }
    setPreviewingTrackId(null);
  };

  const activeFilter = useMemo(
    () => CAMERA_FILTERS.find((f) => f.id === selectedFilterId) || CAMERA_FILTERS[0],
    [selectedFilterId]
  );

  const filteredPresets = useMemo(
    () =>
      filterCategory === 'All'
        ? CAMERA_FILTERS
        : CAMERA_FILTERS.filter((f) => f.category === filterCategory),
    [filterCategory]
  );

  const liveCssFilter = useMemo(
    () => buildCssFilter(activeFilter, filterIntensity, beautyOn, flashOn),
    [activeFilter, filterIntensity, beautyOn, flashOn]
  );

  // Live refs so active filter/effect switches mid-recording render onto canvas immediately
  const liveCssFilterRef = useRef(liveCssFilter);
  liveCssFilterRef.current = liveCssFilter;
  const activeFilterRef = useRef(activeFilter);
  activeFilterRef.current = activeFilter;
  const filterIntensityRef = useRef(filterIntensity);
  filterIntensityRef.current = filterIntensity;
  const selectedEffectRef = useRef(selectedEffect);
  selectedEffectRef.current = selectedEffect;
  const isFlippedRef = useRef(isFlipped);
  isFlippedRef.current = isFlipped;

  const stopCanvasRenderLoop = () => {
    if (renderRafRef.current !== null) {
      window.cancelAnimationFrame(renderRafRef.current);
      renderRafRef.current = null;
    }
  };

  const stopActiveStream = (stream: MediaStream | null) => {
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
    }
  };

  const revealGalleryPreview = () => {
    if (previewClearTimerRef.current !== null) {
      window.clearTimeout(previewClearTimerRef.current);
      previewClearTimerRef.current = null;
    }
    setGalleryPreviewVisible(false);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setGalleryPreviewVisible(true);
      });
    });
  };

  const fadeBackToCamera = () => {
    if (previewClearTimerRef.current !== null) {
      window.clearTimeout(previewClearTimerRef.current);
      previewClearTimerRef.current = null;
    }
    setGalleryPreviewVisible(false);
    setStep('camera');
    previewClearTimerRef.current = window.setTimeout(() => {
      recordedBlobRef.current = null;
      bakedInVideoRef.current = false;
      capturedPosterRef.current = null;
      setCapturedPosterUrl(null);
      setUploadedUrl(null);
      setRecordedSec(0);
      previewClearTimerRef.current = null;
    }, 320);
  };

  // Stop active webcam tracks, music audio, and pending transition timers cleanly on unmount
  useEffect(() => {
    return () => {
      musicEngine.stop();
      stopCanvasRenderLoop();
      if (previewClearTimerRef.current !== null) {
        window.clearTimeout(previewClearTimerRef.current);
        previewClearTimerRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      stopActiveStream(cameraStream);
    };
  }, [cameraStream]);

  // Play attached royalty-free music automatically during Edit preview
  useEffect(() => {
    if (musicLibraryOpen) return;

    if (step === 'edit' && selectedMusic && !musicPreviewMuted) {
      const gainVal = (musicVolume / 100) * 0.45;
      if (selectedMusic.id) {
        if (customAudioElRef.current) customAudioElRef.current.pause();
        musicEngine.start(selectedMusic.id, gainVal);
      } else if (selectedMusic.customUrl && customAudioElRef.current) {
        musicEngine.stop();
        customAudioElRef.current.src = selectedMusic.customUrl;
        customAudioElRef.current.volume = Math.min(1, musicVolume / 100);
        customAudioElRef.current.loop = true;
        void customAudioElRef.current.play().catch(() => {});
      }
    } else {
      musicEngine.stop();
      if (customAudioElRef.current) {
        customAudioElRef.current.pause();
      }
    }
  }, [step, selectedMusic, musicPreviewMuted, musicVolume, musicLibraryOpen]);

  // Attach MediaStream to live video element and ensure mobile playback starts
  useEffect(() => {
    const videoEl = videoPreviewRef.current;
    if (videoEl && cameraStream) {
      if (videoEl.srcObject !== cameraStream) {
        videoEl.srcObject = cameraStream;
      }
      videoEl.play().catch(() => {});
    }
  }, [cameraStream, step, galleryPreviewVisible]);

  const showPublishNotice = (msg: string) => {
    setPublishNotice(msg);
    window.setTimeout(() => {
      setPublishNotice((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const startDeviceCamera = async (
    targetFlipped: boolean
  ): Promise<MediaStream | null> => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return null;
    }
    stopActiveStream(cameraStream);

    const preferredFacing = targetFlipped ? 'user' : 'environment';
    const attempts: MediaStreamConstraints[] = [
      { video: { facingMode: { ideal: preferredFacing } }, audio: true },
      { video: { facingMode: { ideal: preferredFacing } }, audio: false },
      { video: true, audio: false },
    ];

    for (const constraints of attempts) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        setCameraStream(stream);
        return stream;
      } catch (err) {
        if (
          err instanceof DOMException &&
          (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')
        ) {
          // User tapped Don't allow on mobile OS dialog — stop immediately without retry or custom prompt
          return null;
        }
      }
    }

    return null;
  };

  // Trigger mobile OS camera & mic prompt natively when camera opens
  useEffect(() => {
    if (step === 'camera' && !cameraStream && !uploadedUrl) {
      void startDeviceCamera(isFlipped);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const beginMediaRecording = (stream: MediaStream) => {
    const videoEl = videoPreviewRef.current;
    const mirror = isFlippedRef.current && selectedEffectRef.current !== 'Mirror';
    const initialPoster = captureVideoElementPoster(
      videoEl,
      mirror,
      liveCssFilterRef.current,
      activeFilterRef.current.tint,
      filterIntensityRef.current / 100
    );
    if (initialPoster) {
      capturedPosterRef.current = initialPoster;
      setCapturedPosterUrl(initialPoster);
    }

    if (typeof MediaRecorder === 'undefined') {
      nativeCaptureInputRef.current?.click();
      return false;
    }

    try {
      stopCanvasRenderLoop();
      recordedChunksRef.current = [];
      recordedBlobRef.current = null;
      bakedInVideoRef.current = false;

      let recordingStream: MediaStream = stream;
      const canUseFilteredCanvas =
        Boolean(videoEl) &&
        (videoEl?.videoWidth ?? 0) > 0 &&
        typeof document.createElement('canvas').captureStream === 'function';

      if (canUseFilteredCanvas && videoEl) {
        const maxEdge = 480;
        const scale = Math.min(
          1,
          maxEdge / Math.max(videoEl.videoWidth, videoEl.videoHeight)
        );
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(2, Math.round(videoEl.videoWidth * scale));
        canvas.height = Math.max(2, Math.round(videoEl.videoHeight * scale));
        const ctx = canvas.getContext('2d');

        if (ctx) {
          const drawFilteredFrame = () => {
            if (!videoPreviewRef.current) return;
            const currentFlip =
              isFlippedRef.current !== (selectedEffectRef.current === 'Mirror');
            ctx.save();
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            if (currentFlip) {
              ctx.translate(canvas.width, 0);
              ctx.scale(-1, 1);
            }
            if ('filter' in ctx) {
              ctx.filter = liveCssFilterRef.current;
            }
            ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
            ctx.restore();

            // Paint active Neon/Color tint overlay onto recorded frame
            const preset = activeFilterRef.current;
            const alpha = Math.max(0, Math.min(1, filterIntensityRef.current / 100));
            if (preset.tint && alpha > 0) {
              ctx.save();
              ctx.globalAlpha = alpha;
              ctx.fillStyle = preset.tint;
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              ctx.restore();
            }

            // Paint Neon Edge or Vignette overlay onto recorded frame
            if (selectedEffectRef.current === 'Neon Edge') {
              ctx.save();
              ctx.strokeStyle = 'rgba(0, 229, 255, 0.72)';
              ctx.lineWidth = Math.max(6, Math.round(canvas.width * 0.015));
              ctx.strokeRect(0, 0, canvas.width, canvas.height);
              ctx.restore();
            } else if (selectedEffectRef.current === 'Vignette') {
              ctx.save();
              const grad = ctx.createRadialGradient(
                canvas.width / 2,
                canvas.height / 2,
                canvas.width * 0.25,
                canvas.width / 2,
                canvas.height / 2,
                canvas.width * 0.72
              );
              grad.addColorStop(0, 'rgba(5, 9, 26, 0)');
              grad.addColorStop(1, 'rgba(5, 9, 26, 0.88)');
              ctx.fillStyle = grad;
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              ctx.restore();
            }

            renderRafRef.current = window.requestAnimationFrame(drawFilteredFrame);
          };

          drawFilteredFrame();
          const canvasStream = canvas.captureStream(30);
          stream.getAudioTracks().forEach((track) => canvasStream.addTrack(track));
          recordingStream = canvasStream;
          bakedInVideoRef.current = true;
        }
      }

      const mimeTypes = [
        'video/mp4',
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ];
      const supportedMime = mimeTypes.find((m) =>
        MediaRecorder.isTypeSupported(m)
      );
      let recorder: MediaRecorder;
      try {
        recorder = supportedMime
          ? new MediaRecorder(recordingStream, {
              mimeType: supportedMime,
              videoBitsPerSecond: 380_000,
            })
          : new MediaRecorder(recordingStream, { videoBitsPerSecond: 380_000 });
      } catch {
        recorder = supportedMime
          ? new MediaRecorder(recordingStream, { mimeType: supportedMime })
          : new MediaRecorder(recordingStream);
      }
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };
      recorder.onstop = () => {
        stopCanvasRenderLoop();
        if (recordedChunksRef.current.length > 0) {
          const blob = new Blob(recordedChunksRef.current, {
            type: recorder.mimeType || 'video/webm',
          });
          recordedBlobRef.current = blob;
          const url = URL.createObjectURL(blob);
          setUploadedUrl(url);
          setUploadedType('video');
          revealGalleryPreview();
          if (!capturedPosterRef.current) {
            void extractThumbnailFromVideoUrl(url).then((poster) => {
              if (poster) {
                capturedPosterRef.current = poster;
                setCapturedPosterUrl(poster);
              }
            });
          }
        }
        stopResolveRef.current?.();
        stopResolveRef.current = null;
      };
      recorder.start(250);
      mediaRecorderRef.current = recorder;
      return true;
    } catch {
      stopCanvasRenderLoop();
      nativeCaptureInputRef.current?.click();
      return false;
    }
  };

  const stopMediaRecording = (): Promise<void> => {
    const mirror = isFlippedRef.current && selectedEffectRef.current !== 'Mirror';
    const livePoster = captureVideoElementPoster(
      videoPreviewRef.current,
      mirror,
      liveCssFilterRef.current,
      activeFilterRef.current.tint,
      filterIntensityRef.current / 100
    );
    if (livePoster) {
      capturedPosterRef.current = livePoster;
      setCapturedPosterUrl(livePoster);
    }

    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') {
      stopCanvasRenderLoop();
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      const timeout = window.setTimeout(() => {
        stopCanvasRenderLoop();
        stopResolveRef.current = null;
        resolve();
      }, 1500);
      stopResolveRef.current = () => {
        window.clearTimeout(timeout);
        resolve();
      };
      try {
        recorder.stop();
      } catch {
        stopCanvasRenderLoop();
        window.clearTimeout(timeout);
        stopResolveRef.current = null;
        resolve();
      }
    });
  };

  const capturePhotoFrame = (): boolean => {
    const videoEl = videoPreviewRef.current;
    if (!videoEl || !cameraStream || videoEl.videoWidth === 0) return false;
    try {
      const maxDim = 960;
      const scale = Math.min(1, maxDim / Math.max(videoEl.videoWidth, videoEl.videoHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(videoEl.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(videoEl.videoHeight * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return false;
      ctx.save();
      if (isFlippedRef.current !== (selectedEffectRef.current === 'Mirror')) {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }
      if ('filter' in ctx) {
        ctx.filter = liveCssFilterRef.current;
      }
      ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
      ctx.restore();
      const tintAlpha = Math.max(0, Math.min(1, filterIntensityRef.current / 100));
      if (activeFilterRef.current.tint && tintAlpha > 0) {
        ctx.save();
        ctx.globalAlpha = tintAlpha;
        ctx.fillStyle = activeFilterRef.current.tint;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
      }
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      recordedBlobRef.current = null;
      bakedInVideoRef.current = true;
      capturedPosterRef.current = dataUrl;
      setCapturedPosterUrl(dataUrl);
      setUploadedUrl(dataUrl);
      setUploadedType('photo');
      revealGalleryPreview();
      return true;
    } catch {
      return false;
    }
  };

  // Countdown timer before recording
  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      setCountdown(null);
      if (cameraStream) {
        const started = beginMediaRecording(cameraStream);
        if (started) setIsRecording(true);
      }
      return;
    }
    const t = window.setTimeout(
      () => setCountdown((c) => (c !== null ? c - 1 : null)),
      1000
    );
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdown, cameraStream]);

  // Segmented recording progress
  useEffect(() => {
    if (!isRecording || captureMode === 'Photo') return;
    const maxSec = DURATIONS[captureMode];
    const interval = window.setInterval(() => {
      setRecordedSec((prev) => {
        if (prev + 0.2 >= maxSec) {
          setIsRecording(false);
          void stopMediaRecording().then(() => setStep('edit'));
          return maxSec;
        }
        return Number((prev + 0.2).toFixed(1));
      });
    }, 200);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRecording, captureMode]);

  const showFilterFeedback = (name: string, intensity: number) => {
    setFilterBanner(name === 'Normal' ? 'Normal' : `${name} · ${intensity}%`);
    window.setTimeout(() => {
      setFilterBanner((current) =>
        current === (name === 'Normal' ? 'Normal' : `${name} · ${intensity}%`)
          ? null
          : current
      );
    }, 1500);
  };

  const handleSelectFilter = (preset: CameraFilterPreset) => {
    setSelectedFilterId(preset.id);
    if (preset.id === 'normal') {
      showFilterFeedback('Normal', 100);
    } else {
      showFilterFeedback(preset.name, filterIntensity);
    }
  };

  const handleFlipCamera = () => {
    const nextFlipped = !isFlipped;
    setIsFlipped(nextFlipped);
    void startDeviceCamera(nextFlipped);
  };

  const handleShutterPress = async () => {
    setActiveTray('none');

    if (isRecording) {
      setIsRecording(false);
      await stopMediaRecording();
      return;
    }

    // Trigger native phone OS camera & mic permission when camera turns on
    let activeStream = cameraStream;
    if (!activeStream && !uploadedUrl) {
      activeStream = await startDeviceCamera(isFlipped);
    }

    if (captureMode === 'Photo') {
      if (activeStream && capturePhotoFrame()) {
        setStep('edit');
        return;
      }
      if (uploadedUrl && uploadedType === 'photo') {
        setStep('edit');
        return;
      }
      nativeCaptureInputRef.current?.click();
      return;
    }

    if (!activeStream) {
      nativeCaptureInputRef.current?.click();
      return;
    }

    if (timerSec > 0 && recordedSec === 0) {
      setCountdown(timerSec);
      return;
    }

    const started = beginMediaRecording(activeStream);
    if (started) {
      setIsRecording(true);
    }
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    bakedInVideoRef.current = false;

    if (file.type.startsWith('video/')) {
      if (file.size > MAX_FIRESTORE_VIDEO_BYTES) {
        showPublishNotice(
          'Video is larger than 14 MB. Please select a shorter clip.'
        );
        return;
      }
      setPublishNotice(null);
      recordedBlobRef.current = file;
      const url = URL.createObjectURL(file);
      setUploadedUrl(url);
      setUploadedType('video');
      capturedPosterRef.current = null;
      setCapturedPosterUrl(null);
      revealGalleryPreview();
      setStep('edit');
      const poster = await extractThumbnailFromVideoUrl(url);
      if (poster) {
        capturedPosterRef.current = poster;
        setCapturedPosterUrl(poster);
      }
      return;
    }

    recordedBlobRef.current = null;
    const dataUrl = await compressImageFileToDataUrl(file);
    capturedPosterRef.current = dataUrl;
    setCapturedPosterUrl(dataUrl);
    setUploadedUrl(dataUrl);
    setUploadedType('photo');
    revealGalleryPreview();
    setStep('edit');
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPublishing) return;
    await stopMediaRecording();

    const isPhoto = captureMode === 'Photo' || uploadedType === 'photo';
    if (!uploadedUrl && !capturedPosterRef.current && !recordedBlobRef.current) {
      showPublishNotice('Please record or upload a video/photo first.');
      setStep('camera');
      return;
    }

    setIsPublishing(true);
    try {
      const postId = `user_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      let finalPoster = capturedPosterRef.current;

      if (!isPhoto && !finalPoster && uploadedUrl) {
        finalPoster = await extractThumbnailFromVideoUrl(uploadedUrl);
      }

      const blobToPublish = !isPhoto ? recordedBlobRef.current : null;
      if (blobToPublish) {
        await saveVideoBlob(postId, blobToPublish);
      }

      const shouldApplyPlaybackFilter = !bakedInVideoRef.current;
      const hasActiveEffectStrength =
        (selectedFilterId !== 'normal' && filterIntensity > 0) || beautyOn || flashOn;

      const trimmedTitle = overlayText.trim();
      const trimmedCaption = caption.trim();
      const userCaptionLines = [trimmedTitle, trimmedCaption].filter(Boolean);

      const newPost: VideoPost = {
        id: postId,
        title: trimmedTitle,
        caption: trimmedCaption,
        creatorName: currentUserName,
        creatorHandle: currentUserHandle,
        creatorAvatar: ASSETS.creatorAvatar,
        thumbnail: isPhoto ? (finalPoster || uploadedUrl || '') : (finalPoster || ''),
        videoUrl: !isPhoto ? (uploadedUrl || undefined) : undefined,
        hasLocalVideo: !isPhoto && Boolean(blobToPublish),
        mimeType: blobToPublish?.type || (isPhoto ? 'image/jpeg' : 'video/webm'),
        mediaType: isPhoto ? 'photo' : 'video',
        category: 'Nightlife',
        durationSec: isPhoto ? 10 : Math.max(1, Math.round(recordedSec) || 15),
        audioLabel: selectedMusic?.title || '',
        audioTrackId: selectedMusic?.id,
        audioCustomUrl: selectedMusic?.customUrl,
        viewsLabel: '0',
        viewsCount: 0,
        likesCount: 0,
        commentsCount: 0,
        savesCount: 0,
        isFollowingFeed: true,
        filterClass: '',
        filterStyle:
          shouldApplyPlaybackFilter && hasActiveEffectStrength
            ? liveCssFilter
            : undefined,
        filterTint:
          shouldApplyPlaybackFilter && activeFilter.tint && filterIntensity > 0
            ? activeFilter.tint
            : undefined,
        duetSource: duetSource || undefined,
        captions:
          includeCaptions && userCaptionLines.length > 0
            ? userCaptionLines
            : undefined,
        comments: [],
      };
      stopAllMusicPreview();
      await onPublishPost(newPost, blobToPublish);
      onClearDuet?.();
      setPublishedToast(true);
      setRecordedSec(0);
      setCaption('');
      setOverlayText('');
      setSelectedMusic(null);
      recordedBlobRef.current = null;
      bakedInVideoRef.current = false;
      capturedPosterRef.current = null;
      setCapturedPosterUrl(null);
      setGalleryPreviewVisible(false);
      setUploadedUrl(null);
      setStep('camera');
      window.setTimeout(() => {
        setPublishedToast(false);
        onGoToProfile();
      }, 1100);
    } catch (err) {
      showPublishNotice(
        err instanceof Error ? err.message : 'Could not publish post. Please try again.'
      );
      setStep('camera');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleTogglePreviewTrack = (track: RoyaltyFreeTrack) => {
    if (previewingTrackId === track.id) {
      stopAllMusicPreview();
      return;
    }
    if (customAudioElRef.current) {
      customAudioElRef.current.pause();
    }
    setPreviewingTrackId(track.id);
    musicEngine.start(track.id, (musicVolume / 100) * 0.45);
  };

  const handleSelectTrackFromLibrary = (track: RoyaltyFreeTrack) => {
    stopAllMusicPreview();
    setSelectedMusic({ id: track.id, title: track.title });
    setMusicPreviewMuted(false);
    setMusicLibraryOpen(false);
  };

  const handlePickCustomAudio = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    stopAllMusicPreview();
    const audioUrl = URL.createObjectURL(file);
    const cleanTitle = file.name.replace(/\.[^/.]+$/, '').slice(0, 40) || 'Custom Sound';
    setSelectedMusic({ title: cleanTitle, customUrl: audioUrl });
    setMusicPreviewMuted(false);
    setMusicLibraryOpen(false);
  };

  const maxSec = captureMode === 'Photo' ? 1 : DURATIONS[captureMode];
  const progressPct = Math.min(100, (recordedSec / maxSec) * 100);

  const combinedPreviewClasses = [
    EFFECT_STYLES[selectedEffect],
    isFlipped && selectedEffect !== 'Mirror' ? '-scale-x-100' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const previewThumbnailSrc =
    capturedPosterUrl || (uploadedType === 'photo' ? uploadedUrl : null) || '';

  return (
    <div
      className={`relative flex h-full w-full items-center justify-center bg-[#05091A] ${
        isPhoneFrame ? '' : 'lg:p-5'
      }`}
    >
      {/* TikTok-style Full-Screen Vertical Camera Container */}
      <div
        className={`relative flex h-full w-full flex-col overflow-hidden bg-[#05091A] ${
          isPhoneFrame
            ? ''
            : 'mx-auto max-w-[440px] lg:rounded-3xl lg:border lg:border-[#38BDF8]/30 lg:shadow-2xl lg:shadow-[#8B5CF6]/20'
        }`}
      >
        {/* Viewfinder Media Surface */}
        <div className="relative flex-1 overflow-hidden">
          <div
            onClick={() => {
              if (activeTray !== 'none') setActiveTray('none');
            }}
            className={`relative h-full w-full ${duetSource ? 'grid grid-cols-2' : ''}`}
          >
            <div
              className="relative h-full w-full overflow-hidden bg-[#05091A]"
              style={
                !(uploadedUrl && galleryPreviewVisible && bakedInVideoRef.current)
                  ? { filter: liveCssFilter }
                  : undefined
              }
            >
              {/* Camera Viewfinder Layer */}
              <div
                className={`absolute inset-0 transition-all duration-300 ease-out ${
                  uploadedUrl && galleryPreviewVisible
                    ? 'opacity-0 scale-[0.985] pointer-events-none'
                    : 'opacity-100 scale-100'
                }`}
              >
                {cameraStream ? (
                  <video
                    ref={videoPreviewRef}
                    autoPlay
                    muted
                    playsInline
                    className={`h-full w-full object-cover ${combinedPreviewClasses}`}
                  />
                ) : (
                  <div className="h-full w-full bg-gradient-to-b from-[#070D24] via-[#0B1336] to-[#05091A]" />
                )}
              </div>

              {/* Gallery / Captured Media Preview Layer (Smooth Fade Transition) */}
              {uploadedUrl && (
                <div
                  className={`absolute inset-0 transition-all duration-300 ease-out ${
                    galleryPreviewVisible
                      ? 'opacity-100 scale-100'
                      : 'opacity-0 scale-[1.02] pointer-events-none'
                  }`}
                >
                  {uploadedType === 'video' ? (
                    <video
                      src={uploadedUrl}
                      poster={capturedPosterUrl || undefined}
                      autoPlay
                      loop
                      muted
                      playsInline
                      className={`h-full w-full object-cover ${
                        !bakedInVideoRef.current ? combinedPreviewClasses : ''
                      }`}
                    />
                  ) : (
                    <MediaImage
                      src={uploadedUrl}
                      alt="ZUNO gallery preview"
                      className={`h-full w-full object-cover transition-all duration-300 ${
                        !bakedInVideoRef.current ? combinedPreviewClasses : ''
                      }`}
                    />
                  )}
                </div>
              )}

              {/* Real-Time Color Tint Overlay */}
              {!(uploadedUrl && galleryPreviewVisible && bakedInVideoRef.current) &&
                activeFilter.tint &&
                filterIntensity > 0 && (
                  <div
                    className="pointer-events-none absolute inset-0 transition-opacity duration-200"
                    style={{
                      backgroundColor: activeFilter.tint,
                      opacity: filterIntensity / 100,
                    }}
                  />
                )}

              {/* Real-Time Effect Frame Overlay */}
              {!(uploadedUrl && galleryPreviewVisible && bakedInVideoRef.current) &&
                selectedEffect !== 'None' && (
                  <div
                    className={`pointer-events-none absolute inset-0 ${EFFECT_STYLES[selectedEffect]}`}
                  />
                )}
            </div>

            {duetSource && (
              <div className="relative h-full w-full overflow-hidden border-l border-[#00E5FF]/50">
                <MediaImage
                  src={duetSource.thumbnail}
                  alt={duetSource.title}
                  className="h-full w-full object-cover"
                />
                <div className="absolute bottom-28 left-2 right-2 flex items-center justify-between gap-1 rounded-xl bg-[#05091A]/80 border border-[#00E5FF]/40 px-2.5 py-1.5 text-[10px] font-semibold text-white backdrop-blur-md">
                  <span className="inline-flex items-center gap-1 truncate">
                    <Columns2 className="h-3 w-3 text-[#00E5FF] shrink-0" />
                    Duet · {duetSource.handle}
                  </span>
                  {onClearDuet && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onClearDuet();
                      }}
                      aria-label="Exit duet mode"
                      className="text-slate-300 hover:text-white cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Live Filter Name Indicator Toast */}
          {filterBanner && (
            <div className="pointer-events-none absolute top-20 left-1/2 z-30 -translate-x-1/2 rounded-xl bg-[#05091A]/80 border border-[#00E5FF]/50 px-4 py-1.5 text-xs font-bold text-white backdrop-blur-md shadow-lg">
              {filterBanner}
            </div>
          )}

          {/* Optional Text Overlay Preview */}
          {overlayText && (
            <div className="pointer-events-none absolute inset-x-6 top-1/2 -translate-y-1/2 text-center z-10">
              <span className="inline-block rounded-xl bg-[#05091A]/80 px-4 py-2 text-base font-bold text-white shadow-lg border border-[#00E5FF]/40">
                {overlayText}
              </span>
            </div>
          )}

          {/* Countdown Overlay */}
          {countdown !== null && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/40">
              <span className="font-display text-7xl font-extrabold text-[#00E5FF] drop-shadow-lg">
                {countdown}
              </span>
            </div>
          )}

          {/* Top Recording Progress Bar (TikTok style) */}
          {step === 'camera' && captureMode !== 'Photo' && (
            <div className="absolute top-2 left-3 right-3 z-20 h-1.5 overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] transition-all duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}

          {/* STEP 1: TIKTOK CAMERA & RECORDING CONTROLS */}
          {step === 'camera' && (
            <>
              {/* Top Bar: Close (X) + Active Filter Quick Button + Cam Toggle */}
              <div className="absolute top-5 left-3 right-3 z-20 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close camera"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-[#05091A]/60 text-white backdrop-blur-md hover:bg-[#05091A]/85 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActiveTray((t) => (t === 'filters' ? 'none' : 'filters'))
                  }
                  aria-label="Toggle filter overlay"
                  className={`flex h-9 max-w-[160px] items-center gap-1.5 rounded-full px-3 text-[11px] font-semibold backdrop-blur-md border transition-colors cursor-pointer ${
                    selectedFilterId !== 'normal'
                      ? 'bg-[#00E5FF]/20 border-[#00E5FF] text-[#00E5FF]'
                      : 'bg-[#05091A]/70 border-white/20 text-slate-200 hover:border-[#00E5FF]/60'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {selectedFilterId === 'normal'
                      ? 'Filters'
                      : `${activeFilter.name} · ${filterIntensity}%`}
                  </span>
                </button>

                <div className="w-10" aria-hidden="true" />
              </div>

              {/* TikTok-style Centered Add Music Pill */}
              <div className="pointer-events-none absolute top-16 left-0 right-0 z-20 flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTray('none');
                    setMusicLibraryOpen(true);
                  }}
                  aria-label="Add Music"
                  className={`pointer-events-auto inline-flex h-8 max-w-[220px] items-center gap-1.5 rounded-full px-3.5 text-[11px] font-bold backdrop-blur-md border transition-colors cursor-pointer ${
                    selectedMusic
                      ? 'bg-[#00E5FF]/20 border-[#00E5FF] text-[#00E5FF]'
                      : 'bg-[#05091A]/75 border-white/20 text-white hover:border-[#00E5FF]/70'
                  }`}
                >
                  <Music className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {selectedMusic ? selectedMusic.title : 'Add Music'}
                  </span>
                </button>
              </div>

              {/* Right Vertical TikTok Toolbar */}
              <div className="absolute right-3 top-20 z-20 flex flex-col items-center gap-3.5">
                <button
                  type="button"
                  onClick={handleFlipCamera}
                  className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#05091A]/55 backdrop-blur-md">
                    <RefreshCw className="h-4 w-4" />
                  </span>
                  <span className="text-[10px] font-medium drop-shadow">Flip</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActiveTray((t) => (t === 'speed' ? 'none' : 'speed'))
                  }
                  className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-full backdrop-blur-md ${
                      activeTray === 'speed'
                        ? 'bg-[#8B5CF6] text-white'
                        : 'bg-[#05091A]/55'
                    }`}
                  >
                    <Gauge className="h-4 w-4" />
                  </span>
                  <span className="text-[10px] font-medium drop-shadow">{speed}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActiveTray((t) => (t === 'filters' ? 'none' : 'filters'))
                  }
                  aria-label="Open real-time filters"
                  className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-full backdrop-blur-md ${
                      activeTray === 'filters' || selectedFilterId !== 'normal'
                        ? 'bg-[#00E5FF] text-[#05091A]'
                        : 'bg-[#05091A]/55'
                    }`}
                  >
                    <SlidersHorizontal className="h-4 w-4" />
                  </span>
                  <span className="text-[10px] font-medium drop-shadow">Filters</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setTimerSec((t) => (t === 0 ? 3 : t === 3 ? 10 : 0))
                  }
                  className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-full backdrop-blur-md ${
                      timerSec > 0 ? 'bg-[#8B5CF6] text-white' : 'bg-[#05091A]/55'
                    }`}
                  >
                    <Timer className="h-4 w-4" />
                  </span>
                  <span className="text-[10px] font-medium drop-shadow">
                    {timerSec > 0 ? `${timerSec}s` : 'Timer'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setBeautyOn((b) => !b)}
                  className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-full backdrop-blur-md ${
                      beautyOn ? 'bg-[#00E5FF] text-[#05091A]' : 'bg-[#05091A]/55'
                    }`}
                  >
                    <Wand2 className="h-4 w-4" />
                  </span>
                  <span className="text-[10px] font-medium drop-shadow">Retouch</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFlashOn((fl) => !fl)}
                  className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-full backdrop-blur-md ${
                      flashOn ? 'bg-[#00E5FF] text-[#05091A]' : 'bg-[#05091A]/55'
                    }`}
                  >
                    <Zap className="h-4 w-4" />
                  </span>
                  <span className="text-[10px] font-medium drop-shadow">Flash</span>
                </button>
              </div>

              {/* Speed Strip Tray */}
              {activeTray === 'speed' && (
                <div className="absolute bottom-44 left-1/2 z-20 -translate-x-1/2 flex items-center gap-1 rounded-xl bg-[#05091A]/85 border border-white/15 p-1 backdrop-blur-md">
                  {(['0.5x', '1x', '2x', '3x'] as SpeedOption[]).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setSpeed(sp)}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                        speed === sp
                          ? 'bg-white text-[#05091A]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {sp}
                    </button>
                  ))}
                </div>
              )}

              {/* Bottom Controls: Durations + Shutter + Effects + Upload */}
              {activeTray === 'none' && (
                <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-[#05091A]/95 via-[#05091A]/70 to-transparent pt-10 pb-4 px-4">
                  {/* Duration / Photo Tabs */}
                  <div className="mb-4 flex items-center justify-center gap-5">
                    {(['15s', '60s', '3m', 'Photo'] as CaptureMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setIsRecording(false);
                          setRecordedSec(0);
                          setCaptureMode(m);
                        }}
                        className={`text-xs font-semibold pb-1 transition-colors cursor-pointer ${
                          captureMode === m
                            ? 'text-white border-b-2 border-[#00E5FF]'
                            : 'text-slate-300/75 hover:text-white'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>

                  {/* Effects - Shutter - Upload Row */}
                  <div className="flex items-center justify-around">
                    <button
                      type="button"
                      onClick={() => setActiveTray('effects')}
                      className="flex flex-col items-center gap-1 text-white cursor-pointer min-w-[56px]"
                    >
                      <span
                        className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                          selectedEffect !== 'None'
                            ? 'bg-[#8B5CF6] border-[#00E5FF]'
                            : 'bg-[#121B42]/80 border-white/20'
                        }`}
                      >
                        <Sparkles className="h-5 w-5 text-[#00E5FF]" />
                      </span>
                      <span className="text-[11px] font-medium">Effects</span>
                    </button>

                    {/* Big TikTok Record / Photo Shutter Button */}
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={handleShutterPress}
                        aria-label={
                          captureMode === 'Photo'
                            ? 'Take photo'
                            : isRecording
                            ? 'Pause recording'
                            : 'Start recording'
                        }
                        className="flex h-[74px] w-[74px] items-center justify-center rounded-full border-4 border-white/90 p-1.5 transition-transform active:scale-95 cursor-pointer"
                      >
                        {captureMode === 'Photo' ? (
                          <span className="h-full w-full rounded-full bg-white" />
                        ) : isRecording ? (
                          <span className="h-7 w-7 rounded-md bg-gradient-to-r from-[#EC4899] to-[#8B5CF6]" />
                        ) : (
                          <span className="h-full w-full rounded-full bg-gradient-to-tr from-[#8B5CF6] via-[#EC4899] to-[#00E5FF]" />
                        )}
                      </button>

                      {recordedSec > 0 && !isRecording && (
                        <button
                          type="button"
                          onClick={() => {
                            void stopMediaRecording().then(() => setStep('edit'));
                          }}
                          aria-label="Continue to preview"
                          className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] text-[#05091A] font-bold shadow-lg cursor-pointer"
                        >
                          <Check className="h-5 w-5 stroke-[2.75]" />
                        </button>
                      )}
                    </div>

                    {/* Gallery Upload Button */}
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex flex-col items-center gap-1 text-white cursor-pointer min-w-[56px]"
                    >
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#121B42]/80 border border-white/20 overflow-hidden">
                        <ImageIcon className="h-5 w-5 text-white" />
                      </span>
                      <span className="text-[11px] font-medium">Upload</span>
                    </button>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,video/*"
                      onChange={handleFilePick}
                      className="hidden"
                    />
                    <input
                      ref={nativeCaptureInputRef}
                      type="file"
                      accept="video/*,image/*"
                      capture="environment"
                      onChange={handleFilePick}
                      className="hidden"
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {/* STEP 2: EDIT PREVIEW (Filters, Effects, Text Overlay) */}
          {step === 'edit' && (
            <>
              <div className="absolute top-4 left-3 right-3 z-20 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={fadeBackToCamera}
                  aria-label="Back to camera"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#05091A]/70 text-white backdrop-blur-md cursor-pointer"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTray('none');
                    setMusicLibraryOpen(true);
                  }}
                  aria-label="Add Music"
                  className={`inline-flex h-9 max-w-[210px] items-center gap-1.5 rounded-full px-3.5 text-xs font-bold backdrop-blur-md border transition-colors cursor-pointer ${
                    selectedMusic
                      ? 'bg-[#00E5FF]/20 border-[#00E5FF] text-[#00E5FF]'
                      : 'bg-[#05091A]/75 border-white/25 text-white hover:border-[#00E5FF]'
                  }`}
                >
                  <Music className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {selectedMusic ? selectedMusic.title : 'Add Music'}
                  </span>
                </button>

                {selectedMusic ? (
                  <button
                    type="button"
                    onClick={() => setMusicPreviewMuted((m) => !m)}
                    aria-label={musicPreviewMuted ? 'Unmute music' : 'Mute music'}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#05091A]/70 text-[#00E5FF] backdrop-blur-md border border-[#00E5FF]/35 cursor-pointer"
                  >
                    {musicPreviewMuted ? (
                      <VolumeX className="h-4 w-4 text-slate-300" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                  </button>
                ) : (
                  <div className="w-10 shrink-0" aria-hidden="true" />
                )}
              </div>

              {/* Right Edit Rail */}
              <div className="absolute right-3 top-20 z-20 flex flex-col items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTray('none');
                    setMusicLibraryOpen(true);
                  }}
                  className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-full backdrop-blur-md ${
                      selectedMusic ? 'bg-[#00E5FF] text-[#05091A]' : 'bg-[#05091A]/65'
                    }`}
                  >
                    <Music className="h-4 w-4" />
                  </span>
                  <span className="text-[10px] font-medium">Music</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowTextEditor((s) => !s)}
                  className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#05091A]/65 backdrop-blur-md">
                    <Type className="h-4 w-4" />
                  </span>
                  <span className="text-[10px] font-medium">Text</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActiveTray((t) => (t === 'filters' ? 'none' : 'filters'))
                  }
                  className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#05091A]/65 backdrop-blur-md">
                    <SlidersHorizontal className="h-4 w-4 text-[#00E5FF]" />
                  </span>
                  <span className="text-[10px] font-medium">Filters</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActiveTray((t) => (t === 'effects' ? 'none' : 'effects'))
                  }
                  className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#05091A]/65 backdrop-blur-md">
                    <Sparkles className="h-4 w-4 text-[#8B5CF6]" />
                  </span>
                  <span className="text-[10px] font-medium">Effects</span>
                </button>
              </div>

              {showTextEditor && (
                <div className="absolute inset-x-4 top-20 z-30 rounded-2xl bg-[#0A112C]/95 border border-[#00E5FF]/50 p-3 flex items-center gap-2">
                  <input
                    type="text"
                    value={overlayText}
                    onChange={(e) => setOverlayText(e.target.value)}
                    placeholder="Type text on video/photo..."
                    className="flex-1 min-h-[38px] rounded-xl bg-[#121B42] px-3 text-xs text-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowTextEditor(false)}
                    className="min-h-[38px] px-3 rounded-xl bg-[#00E5FF] text-xs font-bold text-[#05091A] cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              )}

              {activeTray === 'none' && (
                <div className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 bg-gradient-to-t from-[#05091A]/95 to-transparent p-4 pt-12">
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-300">
                    <Film className="h-4 w-4 text-[#00E5FF]" />
                    {captureMode === 'Photo' || uploadedType === 'photo'
                      ? 'Photo Preview'
                      : `${Math.max(1, Math.round(recordedSec))}s Clip`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTray('none');
                      setStep('post');
                    }}
                    className="min-h-[42px] px-6 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] text-xs font-bold text-[#05091A] cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}

          {/* STEP 3: CLEAN TIKTOK PUBLISH SHEET */}
          {step === 'post' && (
            <form
              onSubmit={handlePublish}
              className="absolute inset-0 z-30 flex flex-col justify-between bg-[#05091A]/95 p-5"
            >
              <div>
                <div className="flex items-center justify-between mb-5">
                  <button
                    type="button"
                    onClick={() => setStep('edit')}
                    aria-label="Back to edit"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-[#121B42] text-white cursor-pointer"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <h2 className="text-base font-bold text-white">Post</h2>
                  <div className="w-9" aria-hidden="true" />
                </div>

                <div className="flex gap-3">
                  <textarea
                    rows={4}
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Describe your post, add #hashtags..."
                    className="flex-1 rounded-2xl bg-[#0A112C] border border-slate-800 p-3 text-sm text-white placeholder:text-slate-400 focus:border-[#00E5FF] focus:outline-none resize-none"
                  />
                  <div
                    className="relative h-28 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-700 bg-[#0A112C]"
                    style={
                      !bakedInVideoRef.current ? { filter: liveCssFilter } : undefined
                    }
                  >
                    {uploadedUrl && uploadedType === 'video' ? (
                      <video
                        src={uploadedUrl}
                        poster={capturedPosterUrl || undefined}
                        autoPlay
                        loop
                        muted
                        playsInline
                        className={`h-full w-full object-cover ${
                          !bakedInVideoRef.current ? combinedPreviewClasses : ''
                        }`}
                      />
                    ) : (
                      <MediaImage
                        src={previewThumbnailSrc}
                        alt="Post thumbnail"
                        fallbackTitle={overlayText.trim()}
                        className={`h-full w-full object-cover ${
                          !bakedInVideoRef.current ? combinedPreviewClasses : ''
                        }`}
                      />
                    )}
                    {!bakedInVideoRef.current &&
                      activeFilter.tint &&
                      filterIntensity > 0 && (
                        <div
                          className="pointer-events-none absolute inset-0"
                          style={{
                            backgroundColor: activeFilter.tint,
                            opacity: filterIntensity / 100,
                          }}
                        />
                      )}
                  </div>
                </div>

                {/* Auto-Captions Toggle */}
                <button
                  type="button"
                  onClick={() => setIncludeCaptions((c) => !c)}
                  className="mt-4 flex w-full items-center justify-between rounded-2xl bg-[#0A112C] border border-slate-800 px-3.5 py-3 text-left cursor-pointer hover:border-[#00E5FF]/50"
                >
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-white">
                    <Captions className="h-4 w-4 text-[#00E5FF]" />
                    Auto-Captions (CC)
                  </span>
                  <span
                    className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                      includeCaptions
                        ? 'bg-[#00E5FF] text-[#05091A]'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {includeCaptions ? 'On' : 'Off'}
                  </span>
                </button>

                {/* Background Music Selector Row */}
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMusicLibraryOpen(true)}
                    className="flex flex-1 items-center justify-between rounded-2xl bg-[#0A112C] border border-slate-800 px-3.5 py-3 text-left cursor-pointer hover:border-[#00E5FF]/50 min-w-0"
                  >
                    <span className="inline-flex items-center gap-2 text-xs font-semibold text-white min-w-0">
                      <Music className="h-4 w-4 shrink-0 text-[#00E5FF]" />
                      <span className="truncate">
                        {selectedMusic ? selectedMusic.title : 'Add Music (Royalty-Free)'}
                      </span>
                    </span>
                    <span className="rounded-lg bg-[#121B42] px-2.5 py-1 text-[11px] font-bold text-[#00E5FF] shrink-0">
                      {selectedMusic ? 'Change' : 'Library'}
                    </span>
                  </button>
                  {selectedMusic && (
                    <button
                      type="button"
                      onClick={() => setSelectedMusic(null)}
                      aria-label="Remove attached music"
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0A112C] border border-slate-800 text-slate-300 hover:border-rose-400 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={isPublishing}
                className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-[#8B5CF6] via-[#6366F1] to-[#00E5FF] text-sm font-bold text-white disabled:opacity-60 cursor-pointer"
              >
                {isPublishing
                  ? 'Uploading & Syncing...'
                  : duetSource
                  ? `Post Duet with ${duetSource.handle}`
                  : 'Post'}
              </button>
            </form>
          )}

          {/* REAL-TIME FILTER & VISUAL EFFECT SELECTION OVERLAY */}
          {activeTray === 'filters' && (
            <div
              className="absolute inset-x-0 bottom-0 z-30 rounded-t-3xl bg-[#070C24]/92 border-t border-[#38BDF8]/40 p-4 backdrop-blur-lg space-y-3"
              role="dialog"
              aria-label="Real-time camera filters"
            >
              {/* Header: Neon / Monochrome / Category Tabs + Reset + Done */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {(
                    [
                      'All',
                      'Neon',
                      'Monochrome',
                      'Night',
                      'Portrait',
                      'Vibe',
                    ] as FilterCategory[]
                  ).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setFilterCategory(cat)}
                      className={`min-h-[30px] px-3 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        filterCategory === cat
                          ? 'bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] text-[#05091A]'
                          : 'bg-[#121B42] text-slate-300 hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {selectedFilterId !== 'normal' && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFilterId('normal');
                        setFilterIntensity(85);
                        showFilterFeedback('Normal', 100);
                      }}
                      aria-label="Reset filter"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-[#121B42] text-slate-200 hover:text-[#00E5FF] cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTray('none')}
                    aria-label="Close filter overlay"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[#121B42] text-slate-200 hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Real-Time Intensity Slider (0-100%) */}
              <div className="rounded-2xl bg-[#0C1433]/90 border border-white/10 px-3 py-2 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-200">
                    {selectedFilterId === 'normal'
                      ? 'Effect Intensity (select Neon or Monochrome)'
                      : `${activeFilter.name} Intensity`}
                  </span>
                  <span className="font-mono font-bold text-[#00E5FF] tabular-nums">
                    {filterIntensity}%
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                    0%
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={filterIntensity}
                    aria-label="Filter intensity"
                    onChange={(e) => setFilterIntensity(Number(e.target.value))}
                    className="flex-1 h-1.5 accent-[#00E5FF] cursor-pointer"
                  />
                  <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                    100%
                  </span>
                </div>
              </div>

              {/* Horizontal Scrollable Live Filter Thumbnails */}
              <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                {filteredPresets.map((preset) => {
                  const selected = selectedFilterId === preset.id;
                  const thumbFilter = buildCssFilter(preset, 100, false, false);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectFilter(preset)}
                      className="group flex flex-col items-center gap-1.5 shrink-0 w-[68px] cursor-pointer"
                    >
                      <div
                        className={`relative h-16 w-16 overflow-hidden rounded-2xl border-2 transition-transform group-active:scale-95 ${
                          selected
                            ? 'border-[#00E5FF] shadow-md shadow-[#00E5FF]/30'
                            : 'border-white/15 hover:border-white/40'
                        }`}
                      >
                        <div className="relative h-full w-full" style={{ filter: thumbFilter }}>
                          {previewThumbnailSrc ? (
                            <MediaImage
                              src={previewThumbnailSrc}
                              alt={preset.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div
                              className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${preset.swatchGradient}`}
                            >
                              <Sparkles className="h-4 w-4 text-white/90" />
                            </div>
                          )}
                          {preset.tint && (
                            <div
                              className="pointer-events-none absolute inset-0"
                              style={{ backgroundColor: preset.tint }}
                            />
                          )}
                        </div>
                        {selected && (
                          <span className="absolute inset-0 flex items-center justify-center bg-[#05091A]/35">
                            <Check className="h-4 w-4 text-[#00E5FF] stroke-[3]" />
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-[11px] font-medium truncate max-w-full ${
                          selected ? 'text-[#00E5FF]' : 'text-slate-300'
                        }`}
                      >
                        {preset.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Effects Drawer */}
          {activeTray === 'effects' && (
            <div className="absolute inset-x-0 bottom-0 z-30 rounded-t-3xl bg-[#0A112C]/95 border-t border-[#38BDF8]/30 p-4 backdrop-blur-md">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-white capitalize">
                  Effects
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTray('none')}
                  aria-label="Close tray"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-slate-300 hover:bg-white/10 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(EFFECT_STYLES) as VisualEffect[]).map((ef) => (
                  <button
                    key={ef}
                    type="button"
                    onClick={() => setSelectedEffect(ef)}
                    className={`min-h-[42px] rounded-xl px-2 text-xs font-semibold border cursor-pointer ${
                      selectedEffect === ef
                        ? 'border-[#00E5FF] bg-[#8B5CF6] text-white'
                        : 'border-slate-800 bg-[#05091A] text-slate-300'
                    }`}
                  >
                    {ef}
                  </button>
                ))}
              </div>
            </div>
          )}

          {publishedToast && (
            <div className="absolute top-16 left-1/2 z-40 -translate-x-1/2 rounded-xl bg-[#0A112C] border border-[#00E5FF] px-4 py-2 text-xs font-bold text-[#00E5FF] shadow-lg">
              Posted to ZUNO
            </div>
          )}

          {publishNotice && (
            <div className="absolute top-16 left-1/2 z-40 max-w-[85%] -translate-x-1/2 rounded-xl bg-[#0A112C] border border-rose-400/60 px-4 py-2 text-center text-xs font-semibold text-rose-200 shadow-lg">
              {publishNotice}
            </div>
          )}

          {/* Hidden Audio Element & Custom Audio Picker */}
          <audio ref={customAudioElRef} className="hidden" />
          <input
            ref={customAudioInputRef}
            type="file"
            accept="audio/*"
            onChange={handlePickCustomAudio}
            className="hidden"
          />

          {/* ROYALTY-FREE MUSIC LIBRARY MODAL */}
          {musicLibraryOpen && (
            <div
              className="absolute inset-0 z-40 flex flex-col bg-[#05091A]/98 backdrop-blur-xl"
              role="dialog"
              aria-label="Library"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5 bg-[#070C24]">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#00E5FF] text-[#05091A]">
                    <Music className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-white">Library</h2>
                    <p className="text-[11px] text-slate-400">
                      Royalty-Free · No Copyright Sounds
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => customAudioInputRef.current?.click()}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#121B42] border border-[#00E5FF]/40 px-2.5 text-[11px] font-semibold text-[#00E5FF] hover:bg-[#00E5FF] hover:text-[#05091A] transition-colors cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Device Audio
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopAllMusicPreview();
                      setMusicLibraryOpen(false);
                    }}
                    aria-label="Close music library"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[#121B42] text-slate-200 hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Search & Category Filters */}
              <div className="p-3 border-b border-slate-800/80 space-y-2.5 bg-[#060B22]">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={musicSearch}
                    onChange={(e) => setMusicSearch(e.target.value)}
                    placeholder="Search royalty-free songs, beats, moods..."
                    className="w-full min-h-[38px] rounded-xl bg-[#0C1433] border border-slate-700/80 pl-9 pr-3 text-xs text-white placeholder:text-slate-400 focus:border-[#00E5FF] focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {MUSIC_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setMusicCategory(cat)}
                      className={`min-h-[30px] px-3 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        musicCategory === cat
                          ? 'bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] text-[#05091A]'
                          : 'bg-[#121B42] text-slate-300 hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                {/* Volume Slider */}
                <div className="flex items-center gap-2.5 rounded-xl bg-[#0A112C] border border-slate-800/80 px-3 py-1.5">
                  <Volume2 className="h-3.5 w-3.5 text-[#00E5FF] shrink-0" />
                  <span className="text-[11px] text-slate-300 shrink-0">Music Vol</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={musicVolume}
                    aria-label="Background music volume"
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      setMusicVolume(next);
                      musicEngine.setVolume((next / 100) * 0.45);
                    }}
                    className="flex-1 h-1.5 accent-[#00E5FF] cursor-pointer"
                  />
                  <span className="font-mono text-[11px] text-[#00E5FF] tabular-nums w-8 text-right">
                    {musicVolume}%
                  </span>
                </div>
              </div>

              {/* Currently Attached Track Banner */}
              {selectedMusic && (
                <div className="flex items-center justify-between gap-2 bg-[#00E5FF]/10 border-b border-[#00E5FF]/30 px-4 py-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#00E5FF] truncate">
                    <Check className="h-3.5 w-3.5 shrink-0" />
                    Attached: {selectedMusic.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedMusic(null)}
                    className="text-[11px] font-bold text-rose-300 hover:text-rose-200 shrink-0 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              )}

              {/* Royalty-Free Track List */}
              <div className="flex-1 overflow-y-auto divide-y divide-slate-800/70">
                {filteredMusicTracks.map((track) => {
                  const isPreviewing = previewingTrackId === track.id;
                  const isSelected = selectedMusic?.id === track.id;
                  return (
                    <div
                      key={track.id}
                      className={`flex items-center justify-between gap-3 px-4 py-3 transition-colors ${
                        isSelected ? 'bg-[#121B42]/90' : 'hover:bg-white/5'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => handleTogglePreviewTrack(track)}
                          aria-label={isPreviewing ? `Pause ${track.title}` : `Play ${track.title}`}
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 text-white transition-transform active:scale-95 cursor-pointer"
                          style={{
                            background: `linear-gradient(135deg, ${track.accentColor}44, #0A112C)`,
                          }}
                        >
                          {isPreviewing ? (
                            <Pause className="h-4 w-4 text-[#00E5FF] fill-current" />
                          ) : (
                            <Play className="h-4 w-4 text-white translate-x-0.5 fill-current" />
                          )}
                        </button>

                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-white truncate">
                            {track.title}
                          </p>
                          <p className="text-[11px] text-slate-400 truncate mt-0.5">
                            {track.artist}
                          </p>
                          <div className="mt-1 flex items-center gap-2 text-[10px] font-mono text-slate-400 tabular-nums">
                            <span className="text-[#00E5FF] font-sans font-semibold">
                              {track.category}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{track.bpm} BPM</span>
                            <span aria-hidden="true">·</span>
                            <span>{track.durationLabel}</span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSelectTrackFromLibrary(track)}
                        className={`min-h-[34px] px-3.5 rounded-xl text-xs font-bold shrink-0 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#00E5FF] text-[#05091A]'
                            : 'bg-gradient-to-r from-[#8B5CF6] to-[#3B82F6] text-white hover:opacity-95'
                        }`}
                      >
                        {isSelected ? 'Selected' : 'Use'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
