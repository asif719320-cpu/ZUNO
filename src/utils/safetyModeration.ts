export type ModerationCategory =
  | 'safe'
  | 'explicit'
  | 'harassment'
  | 'hate_speech'
  | 'illegal'
  | 'profanity'
  | 'spam_link'
  | 'policy_length';

export type ModerationPolicyMode = 'strict_block' | 'auto_mask';

export interface TextModerationResult {
  allowed: boolean;
  action: 'allow' | 'mask' | 'block';
  category: ModerationCategory;
  sanitizedText: string;
  reason?: string;
}

export interface MaskTextResult {
  maskedText: string;
  wasMasked: boolean;
  matchedCategories: ModerationCategory[];
}

export interface ImageModerationResult {
  allowed: boolean;
  reason?: string;
  skinRatio?: number;
}

const EXPLICIT_PATTERNS: RegExp[] = [
  /\b(sex|sexual|sexy|sexx|porn|porno|xxx|nsfw|nude|nudes|naked|erotic|hentai|fetish|boobs|tits|nipple|vagina|penis|dick|cock|pussy|horny|orgasm|masturbate|blowjob|handjob|fuckme|sleep with me|make love|hot pic|hot girl|hot boy|send pic|send nudes|dirty pic|dirty picture|dirty photo|onlyfans|strip|bra|panty|panties|lingerie|bikini|kiss|kissing|french kiss|adult story|sexy story|love story|romance|romantic|dirty talk|dirty chat|bad chat|18\+|romance me|come to bed|undress)\b/gi,
  /\b(gandi|ganda|ganday|gandi tasveer|gandi pic|nangi|nanga|fahash|behaya|besharam|chummi|bistar|jism|chudai|lund|phudi|phuddi|gaand|randi|khoti|maal|item|choli|seene|hothon|pyar ki kahani)\b/gi,
  /(سیکس|سیکسی|فحش|ننگی|ننگا|گندی|گندا|گندی تصویر|گندی پکچر|بے حیا|جسم|بستر|چمی|بوسہ)/g,
];

const HATE_SPEECH_PATTERNS: RegExp[] = [
  /\b(nigger|nigga|faggot|fag|tranny|chink|spic|kike|wetback|paki|raghead|sandnigger|white power|nazi|heil hitler|subhuman|vermin|go back to your country|ethnic cleansing|genocide)\b/gi,
  /\b(kafir|murtad|ghaddar|terrorist|jahannumi)\b/gi,
  /(دہشتگرد|غدار|کافر)/g,
];

const HARASSMENT_PATTERNS: RegExp[] = [
  /\b(fuck|fucking|fucker|shit|bitch|asshole|bastard|slut|whore|cunt|motherfucker|idiot|stupid|moron|loser|ugly|trash|kill yourself|kys|die|hate you|stalk|harass|abuse|blackmail|extort|rape|threat|shut up|go to hell|screw you|dumbass|retard|send number|give number|phone number|video call)\b/gi,
  /\b(kamina|kameena|harami|kutta|kutte|kutti|ullu|gadha|badtameez|ghatiya|zalil|bakwas|mar ja|dafa ho|chup kar|pagal|bewakoof|kanjar|bharwa|number do)\b/gi,
  /(کمینہ|حرامی|کتے|کتیا|بکواس|بدتمیز|گھٹیا|دھمکی|مر جا|دفع ہو|نمبر دو)/g,
];

const ILLEGAL_PATTERNS: RegExp[] = [
  /\b(cocaine|heroin|meth|weed|marijuana|cannabis|drugs|lsd|mdma|gun|pistol|rifle|bomb|explosive|weapon|murder|terror|kidnap|hack|hacking|phishing|scam|fraud|stolen|credit card|cvv|otp|bribe|smuggle|counterfeit|darkweb|child porn|cp|underage)\b/gi,
  /\b(chars|charas|afeem|nasha|aslah|bandook|goli maar|chori|dhoka)\b/gi,
  /(منشیات|چرس|افیم|اسلحہ|بندوق|بم|چوری|دھوکہ|قتل|اغوا)/g,
];

// Mild/borderline prohibited keywords eligible for automatic masking in Auto-Mask mode
const BORDERLINE_PROFANITY_PATTERNS: RegExp[] = [
  /\b(damn|hell|crap|wtf|suck|sucks|jerk|freak|shut\s+it|lame|weirdo|annoying|pissed|bs)\b/gi,
  /\b(uff|tuba|bekar|fazool|khatam)\b/gi,
];

const OFF_PLATFORM_LINK_PATTERN =
  /(https?:\/\/|www\.|\.(com|net|org|xyz|top|io|me|tk)\b|whatsapp|telegram|snapchat|t\.me|wa\.me|\+?\d[\d\s-]{8,}\d)/i;

function normalizeObfuscation(text: string): string {
  return text
    .replace(/[@4]/g, 'a')
    .replace(/[!1|]/g, 'i')
    .replace(/3/g, 'e')
    .replace(/0/g, 'o')
    .replace(/\$/g, 's')
    .replace(/\s+/g, ' ');
}

function maskToken(match: string): string {
  const trimmed = match.trim();
  if (trimmed.length <= 2) return '**';
  return `${trimmed[0]}${'*'.repeat(Math.min(8, Math.max(2, trimmed.length - 1)))}`;
}

function testPatternList(patterns: RegExp[], input: string): boolean {
  return patterns.some((p) => {
    p.lastIndex = 0;
    return p.test(input);
  });
}

function replacePatternList(
  patterns: RegExp[],
  input: string,
  category: ModerationCategory,
  matched: Set<ModerationCategory>
): string {
  let out = input;
  for (const p of patterns) {
    p.lastIndex = 0;
    out = out.replace(p, (found) => {
      matched.add(category);
      return maskToken(found);
    });
  }
  return out;
}

/**
 * Automatically masks any prohibited keywords, hate speech, harassment, or
 * explicit/illegal terms in rendered text (defense-in-depth for comments & inbox).
 */
export function maskProhibitedText(rawText: string): MaskTextResult {
  if (!rawText) {
    return { maskedText: '', wasMasked: false, matchedCategories: [] };
  }
  const matched = new Set<ModerationCategory>();
  let out = rawText;

  out = replacePatternList(HATE_SPEECH_PATTERNS, out, 'hate_speech', matched);
  out = replacePatternList(HARASSMENT_PATTERNS, out, 'harassment', matched);
  out = replacePatternList(EXPLICIT_PATTERNS, out, 'explicit', matched);
  out = replacePatternList(ILLEGAL_PATTERNS, out, 'illegal', matched);
  out = replacePatternList(BORDERLINE_PROFANITY_PATTERNS, out, 'profanity', matched);

  return {
    maskedText: out,
    wasMasked: matched.size > 0,
    matchedCategories: Array.from(matched),
  };
}

export function moderateChatMessage(
  rawText: string,
  mode: ModerationPolicyMode = 'strict_block'
): TextModerationResult {
  const text = rawText.trim();
  if (!text) {
    return {
      allowed: false,
      action: 'block',
      category: 'policy_length',
      sanitizedText: '',
      reason: 'Please enter a message before sending.',
    };
  }

  const normalized = normalizeObfuscation(text);

  if (
    testPatternList(HATE_SPEECH_PATTERNS, text) ||
    testPatternList(HATE_SPEECH_PATTERNS, normalized)
  ) {
    return {
      allowed: false,
      action: 'block',
      category: 'hate_speech',
      sanitizedText: maskProhibitedText(text).maskedText,
      reason:
        'Blocked: Hate speech and discriminatory slurs are strictly prohibited on ZUNO.',
    };
  }

  if (
    testPatternList(EXPLICIT_PATTERNS, text) ||
    testPatternList(EXPLICIT_PATTERNS, normalized)
  ) {
    return {
      allowed: false,
      action: 'block',
      category: 'explicit',
      sanitizedText: maskProhibitedText(text).maskedText,
      reason:
        'Blocked: Explicit, romantic/adult stories, or inappropriate chat is not allowed on ZUNO. Keep messages polite (e.g. Hello, Hi, How are you?).',
    };
  }

  if (
    testPatternList(HARASSMENT_PATTERNS, text) ||
    testPatternList(HARASSMENT_PATTERNS, normalized)
  ) {
    return {
      allowed: false,
      action: 'block',
      category: 'harassment',
      sanitizedText: maskProhibitedText(text).maskedText,
      reason:
        'Blocked: Harassment, abusive language, or bullying cannot be sent on ZUNO.',
    };
  }

  if (
    testPatternList(ILLEGAL_PATTERNS, text) ||
    testPatternList(ILLEGAL_PATTERNS, normalized)
  ) {
    return {
      allowed: false,
      action: 'block',
      category: 'illegal',
      sanitizedText: maskProhibitedText(text).maskedText,
      reason:
        'Blocked: Content violating laws or community safety rules is strictly prohibited.',
    };
  }

  if (OFF_PLATFORM_LINK_PATTERN.test(text)) {
    return {
      allowed: false,
      action: 'block',
      category: 'spam_link',
      sanitizedText: text,
      reason:
        'Blocked: External links, phone numbers, and off-platform handles are blocked to prevent harassment and scams.',
    };
  }

  if (
    testPatternList(BORDERLINE_PROFANITY_PATTERNS, text) ||
    testPatternList(BORDERLINE_PROFANITY_PATTERNS, normalized)
  ) {
    const masked = maskProhibitedText(text);
    if (mode === 'auto_mask') {
      return {
        allowed: true,
        action: 'mask',
        category: 'profanity',
        sanitizedText: masked.maskedText,
        reason: 'Prohibited words were automatically masked before posting.',
      };
    }
    return {
      allowed: false,
      action: 'block',
      category: 'profanity',
      sanitizedText: masked.maskedText,
      reason:
        'Blocked: Rude or prohibited keywords are not permitted. Switch to polite phrasing.',
    };
  }

  if (text.length > 200) {
    return {
      allowed: false,
      action: 'block',
      category: 'policy_length',
      sanitizedText: text,
      reason:
        'Blocked: Keep messages short and friendly (under 200 characters). Long stories are not permitted.',
    };
  }

  return {
    allowed: true,
    action: 'allow',
    category: 'safe',
    sanitizedText: text,
  };
}

const UNSAFE_IMAGE_FILENAME_PATTERNS: RegExp[] = [
  /(nude|naked|nsfw|sexy|porn|xxx|18\+|adult|erotic|lingerie|bikini|underwear|gandi|nangi|explicit|violence|blood|gore|weapon|gun|drugs)/i,
];

function isSkinPixel(r: number, g: number, b: number): boolean {
  if (!(r > 95 && g > 40 && b > 20 && r > g && r > b && Math.abs(r - g) > 15)) {
    return false;
  }
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max - min <= 15) return false;

  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  return cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173;
}

export async function moderateImageFile(file: File): Promise<ImageModerationResult> {
  if (!file.type.startsWith('image/')) {
    return {
      allowed: false,
      reason: 'Blocked: Only safe image files (JPG, PNG, WEBP) can be attached.',
    };
  }

  for (const pattern of UNSAFE_IMAGE_FILENAME_PATTERNS) {
    if (pattern.test(file.name)) {
      return {
        allowed: false,
        reason:
          'Blocked by Image Safety Shield: Flagged inappropriate or unsafe photo cannot be sent.',
      };
    }
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const size = 96;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve({ allowed: true });
          return;
        }

        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        let totalPixels = 0;
        let skinPixels = 0;
        let centerPixels = 0;
        let centerSkinPixels = 0;

        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            const idx = (y * size + x) * 4;
            const alpha = data[idx + 3];
            if (alpha < 128) continue;

            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            totalPixels++;

            const inCenter = x >= 20 && x <= 76 && y >= 20 && y <= 76;
            if (inCenter) centerPixels++;

            if (isSkinPixel(r, g, b)) {
              skinPixels++;
              if (inCenter) centerSkinPixels++;
            }
          }
        }

        URL.revokeObjectURL(objectUrl);

        if (totalPixels === 0) {
          resolve({ allowed: true });
          return;
        }

        const totalRatio = skinPixels / totalPixels;
        const centerRatio = centerPixels > 0 ? centerSkinPixels / centerPixels : 0;

        if (totalRatio > 0.38 || centerRatio > 0.45) {
          resolve({
            allowed: false,
            skinRatio: Math.round(Math.max(totalRatio, centerRatio) * 100),
            reason:
              'Blocked by Image Safety Shield: High skin-exposure or potentially inappropriate picture cannot be sent on ZUNO.',
          });
          return;
        }

        resolve({
          allowed: true,
          skinRatio: Math.round(totalRatio * 100),
        });
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve({ allowed: true });
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({
        allowed: false,
        reason: 'Blocked: Unable to verify image safety. Try another photo.',
      });
    };

    img.src = objectUrl;
  });
}

export const POLITE_QUICK_MESSAGES = [
  'Hello!',
  'Hi, how are you?',
  'Assalam-o-Alaikum!',
  'Kaisi ho?',
  'Nice video!',
  'Thank you!',
];

export const POLITE_QUICK_COMMENTS = [
  'Nice video!',
  'Love this edit!',
  'Great work!',
  'Awesome lighting!',
];
