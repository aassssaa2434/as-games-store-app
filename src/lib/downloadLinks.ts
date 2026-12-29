import { GAME_CONSTRAINTS } from '../types';

export type DownloadLinkKind = 'apk' | 'direct_file' | 'external' | 'invalid';

export interface DownloadLinkValidation {
  valid: boolean;
  normalizedUrl: string;
  kind: DownloadLinkKind;
  isDirectApk: boolean;
  extension: string;
  host: string;
  fileName: string;
  error?: string;
}

const DIRECT_FILE_EXTENSIONS = new Set([
  'apk',
  'xapk',
  'apkm',
  'apks',
  'obb',
  'zip',
  'rar',
  '7z',
  'exe',
  'msi',
  'dmg',
  'pkg',
  'ipa',
  'deb',
  'tar',
  'gz',
]);

const QUERY_FILE_KEYS = ['filename', 'file', 'name', 'download', 'dl', 'attachment'];

function extractExtension(value: string): string {
  const cleaned = value.trim().toLowerCase().split('?')[0].split('#')[0];
  const lastSegment = cleaned.split('/').pop() || '';
  const dotIdx = lastSegment.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === lastSegment.length - 1) return '';
  return lastSegment.slice(dotIdx + 1);
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function extractFileNameFromUrl(parsed: URL, fallbackFileName?: string): string {
  if (fallbackFileName && fallbackFileName.trim()) {
    return fallbackFileName.trim();
  }

  const decodedPath = safeDecode(parsed.pathname);
  const pathLast = decodedPath.split('/').filter(Boolean).pop() || '';
  if (pathLast && extractExtension(pathLast)) {
    return pathLast;
  }

  for (const key of QUERY_FILE_KEYS) {
    const val = parsed.searchParams.get(key);
    if (val) {
      const decodedVal = safeDecode(val);
      const last = decodedVal.split('/').filter(Boolean).pop() || '';
      if (last && extractExtension(last)) {
        return last;
      }
    }
  }

  const responseDisposition = parsed.searchParams.get('response-content-disposition') || '';
  const dispositionMatch = responseDisposition.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i);
  if (dispositionMatch?.[1]) {
    return safeDecode(dispositionMatch[1].trim());
  }

  return '';
}

function isLikelyValidHostname(hostname: string): boolean {
  if (!hostname || hostname.length > 253) return false;
  if (/\s/.test(hostname)) return false;
  if (hostname === 'localhost') return false;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) return false;
  if (!hostname.includes('.')) return false;

  const labels = hostname.split('.');
  const tld = labels[labels.length - 1];
  if (!/^[a-z]{2,63}$/i.test(tld)) return false;

  return labels.every(
    (label) => label.length > 0 && label.length <= 63 && /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label),
  );
}

/**
 * Validates and classifies an app download URL.
 * Accepts standard HTTP/HTTPS links and detects direct APK / direct archive downloads.
 */
export function validateDownloadLink(
  rawUrl: string,
  fallbackFileName?: string,
): DownloadLinkValidation {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return {
      valid: false,
      normalizedUrl: '',
      kind: 'invalid',
      isDirectApk: false,
      extension: '',
      host: '',
      fileName: fallbackFileName?.trim() || '',
      error: 'Please enter a valid download link.',
    };
  }

  if (/\s/.test(trimmed)) {
    return {
      valid: false,
      normalizedUrl: '',
      kind: 'invalid',
      isDirectApk: false,
      extension: '',
      host: '',
      fileName: fallbackFileName?.trim() || '',
      error: 'Download link cannot contain spaces.',
    };
  }

  // Reject explicitly unsupported schemes before attempting https:// prefixing.
  const schemeMatch = trimmed.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/);
  if (schemeMatch) {
    const scheme = schemeMatch[1].toLowerCase();
    if (scheme !== 'http' && scheme !== 'https') {
      return {
        valid: false,
        normalizedUrl: '',
        kind: 'invalid',
        isDirectApk: false,
        extension: '',
        host: '',
        fileName: fallbackFileName?.trim() || '',
        error: 'Only http:// and https:// download links are allowed.',
      };
    }
  }

  const candidate = schemeMatch ? trimmed : `https://${trimmed}`;
  if (candidate.length > GAME_CONSTRAINTS.urlMaxLen) {
    return {
      valid: false,
      normalizedUrl: '',
      kind: 'invalid',
      isDirectApk: false,
      extension: '',
      host: '',
      fileName: fallbackFileName?.trim() || '',
      error: `Download link must be under ${GAME_CONSTRAINTS.urlMaxLen} characters.`,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      valid: false,
      normalizedUrl: '',
      kind: 'invalid',
      isDirectApk: false,
      extension: '',
      host: '',
      fileName: fallbackFileName?.trim() || '',
      error: 'Enter a valid URL (e.g. https://example.com/game.apk).',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      valid: false,
      normalizedUrl: '',
      kind: 'invalid',
      isDirectApk: false,
      extension: '',
      host: '',
      fileName: fallbackFileName?.trim() || '',
      error: 'Only http:// and https:// download links are allowed.',
    };
  }

  if (parsed.username || parsed.password) {
    return {
      valid: false,
      normalizedUrl: '',
      kind: 'invalid',
      isDirectApk: false,
      extension: '',
      host: '',
      fileName: fallbackFileName?.trim() || '',
      error: 'Download link must not contain embedded credentials.',
    };
  }

  if (!isLikelyValidHostname(parsed.hostname)) {
    return {
      valid: false,
      normalizedUrl: '',
      kind: 'invalid',
      isDirectApk: false,
      extension: '',
      host: '',
      fileName: fallbackFileName?.trim() || '',
      error: 'Download link must use a valid public domain name.',
    };
  }

  const detectedFileName = extractFileNameFromUrl(parsed, fallbackFileName);
  const pathExt = extractExtension(safeDecode(parsed.pathname));
  const fallbackExt = fallbackFileName ? extractExtension(fallbackFileName) : '';
  const detectedExt = extractExtension(detectedFileName) || pathExt || fallbackExt;

  const isDirectApk = detectedExt === 'apk';
  const kind: DownloadLinkKind = isDirectApk
    ? 'apk'
    : DIRECT_FILE_EXTENSIONS.has(detectedExt)
      ? 'direct_file'
      : 'external';

  return {
    valid: true,
    normalizedUrl: parsed.toString(),
    kind,
    isDirectApk,
    extension: detectedExt ? detectedExt.toUpperCase() : '',
    host: parsed.hostname.replace(/^www\./i, ''),
    fileName: detectedFileName,
  };
}
