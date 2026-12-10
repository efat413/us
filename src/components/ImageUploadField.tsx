import { useEffect, useId, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { ImagePlus, Link2, Loader2, Trash2, Upload } from 'lucide-react';
import { BLUEPRINT_LIMITS } from '../types/cms';

interface PresetOption {
  label: string;
  url: string;
}

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  onUpload: (dataUrl: string) => Promise<string>;
  maxDimension?: number;
  preserveTransparency?: boolean;
  previewShape?: 'square' | 'circle' | 'wide' | 'favicon';
  placeholder?: string;
  helperText?: string;
  emptyLabel?: string;
  presets?: PresetOption[];
  hidePreview?: boolean;
  targetAspectRatio?: number | null;
  targetSizeLabel?: string;
}

const MAX_OPTIMIZED_BYTES = 650 * 1024;

function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx < 0) return dataUrl.length;
  const b64 = dataUrl.slice(commaIdx + 1);
  return Math.floor((b64.length * 3) / 4);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
    img.src = src;
  });
}

async function optimizeImageToDataUrl(
  file: File,
  maxDimension: number,
  preserveTransparency: boolean,
  forceSquare = false,
): Promise<string> {
  const rawDataUrl = await readFileAsDataUrl(file);
  const lowerType = (file.type || '').toLowerCase();
  const lowerName = file.name.toLowerCase();

  if (
    lowerType === 'image/x-icon' ||
    lowerType === 'image/vnd.microsoft.icon' ||
    lowerName.endsWith('.ico')
  ) {
    if (estimateDataUrlBytes(rawDataUrl) <= MAX_OPTIMIZED_BYTES) {
      return rawDataUrl;
    }
    throw new Error('Favicon .ico file is too large (max 650 KB).');
  }

  if (lowerType === 'image/gif' && estimateDataUrlBytes(rawDataUrl) <= MAX_OPTIMIZED_BYTES) {
    return rawDataUrl;
  }

  const img = await loadImage(rawDataUrl);
  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;
  if (!srcWidth || !srcHeight) {
    throw new Error('Unable to read image dimensions.');
  }

  const canvas = document.createElement('canvas');
  if (forceSquare) {
    const side = Math.max(48, maxDimension);
    canvas.width = side;
    canvas.height = side;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas image processing is unavailable in this browser.');
    }
    const scale = Math.min(side / srcWidth, side / srcHeight);
    const drawW = Math.max(1, Math.round(srcWidth * scale));
    const drawH = Math.max(1, Math.round(srcHeight * scale));
    const offsetX = Math.floor((side - drawW) / 2);
    const offsetY = Math.floor((side - drawH) / 2);
    ctx.clearRect(0, 0, side, side);
    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
  } else {
    const scale = Math.min(1, maxDimension / Math.max(srcWidth, srcHeight));
    const targetWidth = Math.max(1, Math.round(srcWidth * scale));
    const targetHeight = Math.max(1, Math.round(srcHeight * scale));
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas image processing is unavailable in this browser.');
    }
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
  }

  if (preserveTransparency) {
    const pngDataUrl = canvas.toDataURL('image/png');
    if (estimateDataUrlBytes(pngDataUrl) <= MAX_OPTIMIZED_BYTES) {
      return pngDataUrl;
    }
  }

  const qualities = [0.85, 0.76, 0.68, 0.58];
  for (const q of qualities) {
    const avif = canvas.toDataURL('image/avif', q);
    if (avif.startsWith('data:image/avif') && estimateDataUrlBytes(avif) <= MAX_OPTIMIZED_BYTES) {
      return avif;
    }
  }

  for (const q of qualities) {
    const webp = canvas.toDataURL('image/webp', q);
    if (webp.startsWith('data:image/webp') && estimateDataUrlBytes(webp) <= MAX_OPTIMIZED_BYTES) {
      return webp;
    }
  }

  for (const q of qualities) {
    const jpeg = canvas.toDataURL('image/jpeg', q);
    if (estimateDataUrlBytes(jpeg) <= MAX_OPTIMIZED_BYTES) {
      return jpeg;
    }
  }

  throw new Error('Image is still over 650 KB after compression. Try a smaller image.');
}

export function ImageUploadField({
  label,
  value,
  onChange,
  onUpload,
  maxDimension = 1200,
  preserveTransparency = false,
  previewShape = 'wide',
  placeholder = 'https://... or /api/media/...',
  helperText,
  emptyLabel = 'No Image',
  presets,
  hidePreview = false,
  targetAspectRatio,
  targetSizeLabel,
}: ImageUploadFieldProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [imgDims, setImgDims] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    setPreviewFailed(false);
    setImgDims(null);
    if (!value || previewShape !== 'wide') return;
    let active = true;
    const probe = new Image();
    probe.referrerPolicy = 'no-referrer';
    probe.onload = () => {
      if (active && probe.naturalWidth && probe.naturalHeight) {
        setImgDims({ w: probe.naturalWidth, h: probe.naturalHeight });
      }
    };
    probe.onerror = () => {
      if (active) setImgDims(null);
    };
    probe.src = value;
    return () => {
      active = false;
    };
  }, [previewShape, value]);

  const processFile = async (file: File) => {
    setUploadError(null);
    setUploading(true);
    try {
      const optimizedDataUrl = await optimizeImageToDataUrl(
        file,
        maxDimension,
        preserveTransparency,
        previewShape === 'favicon',
      );
      const uploadedUrl = await onUpload(optimizedDataUrl);
      setPreviewFailed(false);
      onChange(uploadedUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to upload image.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const hasValidPreview = Boolean(value && !hidePreview && !previewFailed);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="block text-xs font-medium text-neutral-700">
          {label}
        </label>
        <div className="flex items-center gap-3">
          {value && (
            <button
              type="button"
              onClick={() => {
                setPreviewFailed(false);
                onChange('');
              }}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-400 hover:text-red-600 transition-colors"
            >
              <Trash2 className="w-3 h-3" />
              <span>Remove</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowUrlInput((prev) => !prev)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500 hover:text-neutral-950 transition-colors"
          >
            <Link2 className="w-3 h-3" />
            <span>{showUrlInput ? 'Hide URL' : 'Paste URL'}</span>
          </button>
        </div>
      </div>

      <input
        ref={fileInputRef}
        id={inputId}
        type="file"
        accept="image/avif,image/webp,image/png,image/jpeg,image/gif,image/svg+xml,image/x-icon,image/vnd.microsoft.icon,.ico,.svg"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Single quiet container combining preview + upload dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        className={`rounded-lg border transition-colors ${
          dragActive
            ? 'border-[#002868] bg-blue-50/50'
            : hasValidPreview
              ? 'border-slate-200 bg-white'
              : 'border-dashed border-slate-300 bg-slate-50/60 hover:border-[#002868]/50'
        }`}
      >
        {hasValidPreview && previewShape === 'wide' && (
          <div className="border-b border-slate-100 bg-slate-50/70 p-2">
            <img
              src={value}
              alt={`${label} preview`}
              referrerPolicy="no-referrer"
              onError={() => setPreviewFailed(true)}
              className="w-full max-h-40 object-cover rounded-md"
            />
          </div>
        )}

        <div className="px-3 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {hasValidPreview && previewShape !== 'wide' ? (
              <div
                className={`shrink-0 overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center ${
                  previewShape === 'favicon'
                    ? 'w-10 h-10 rounded-lg'
                    : previewShape === 'circle'
                      ? 'w-10 h-10 rounded-full'
                      : 'w-10 h-10 rounded-lg'
                }`}
              >
                <img
                  src={value}
                  alt={`${label} preview`}
                  referrerPolicy="no-referrer"
                  onError={() => setPreviewFailed(true)}
                  className={
                    previewShape === 'favicon' ? 'w-8 h-8 object-contain' : 'w-full h-full object-cover'
                  }
                />
              </div>
            ) : (
              <div className="w-8 h-8 rounded-md bg-[#002868]/10 text-[#002868] flex items-center justify-center shrink-0">
                {uploading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#002868]" />
                ) : (
                  <ImagePlus className="w-4 h-4" />
                )}
              </div>
            )}

            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-800 truncate">
                {uploading
                  ? 'Optimizing & uploading...'
                  : hasValidPreview
                    ? 'Active image'
                    : 'Drop an image or upload'}
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                {hasValidPreview
                  ? value
                  : helperText || 'AVIF, WebP, PNG, JPG, GIF, or ICO'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-1.5 bg-white text-[#002868] border border-slate-200 hover:border-[#002868] hover:bg-blue-50/40 text-xs font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{value ? 'Replace' : 'Upload'}</span>
          </button>
        </div>
      </div>

      {imgDims && previewShape === 'wide' && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-600 px-0.5">
          <span>
            Detected: <strong className="text-slate-900">{imgDims.w}×{imgDims.h} px</strong> (
            {(imgDims.w / imgDims.h).toFixed(2)}:1)
          </span>
          {typeof targetAspectRatio === 'number' && targetAspectRatio > 0 ? (
            Math.abs(imgDims.w / imgDims.h - targetAspectRatio) <= 0.14 ? (
              <span className="text-emerald-700 font-sans font-semibold">
                Matches {targetSizeLabel || 'frame'} cleanly
              </span>
            ) : (
              <span className="text-amber-700 font-sans font-medium">
                May crop slightly — ideal is {targetSizeLabel || '1200×675 px'} (or use No-Crop fit)
              </span>
            )
          ) : targetSizeLabel ? (
            <span className="text-slate-500 font-sans">Ideal: {targetSizeLabel}</span>
          ) : null}
        </div>
      )}

      {uploadError && <p className="text-xs font-medium text-[#BF0A30]">{uploadError}</p>}

      {presets && presets.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <button
            type="button"
            onClick={() => {
              setPreviewFailed(false);
              onChange('');
            }}
            className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors ${
              !value
                ? 'bg-[#002868] text-white'
                : 'bg-slate-100 text-slate-600 hover:text-[#002868] hover:bg-blue-50'
            }`}
          >
            {emptyLabel}
          </button>
          {presets.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setPreviewFailed(false);
                onChange(preset.url);
              }}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors ${
                value === preset.url
                  ? 'bg-[#002868] text-white'
                  : 'bg-slate-100 text-slate-600 hover:text-[#002868] hover:bg-blue-50'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}

      {showUrlInput && (
        <input
          type="text"
          maxLength={BLUEPRINT_LIMITS.imageUrlMax}
          value={value}
          onChange={(e) => {
            setPreviewFailed(false);
            onChange(e.target.value);
          }}
          placeholder={placeholder}
          className="w-full px-3 py-2 text-xs text-slate-950 bg-white border border-slate-200 rounded-md placeholder:text-slate-400 focus:outline-none focus:border-[#002868] focus:ring-2 focus:ring-[#002868]/15 transition-colors font-['JetBrains_Mono',monospace]"
        />
      )}
    </div>
  );
}
