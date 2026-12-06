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
): Promise<string> {
  const rawDataUrl = await readFileAsDataUrl(file);
  const lowerType = (file.type || '').toLowerCase();
  const lowerName = file.name.toLowerCase();

  // Preserve .ico and small .gif files directly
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

  const scale = Math.min(1, maxDimension / Math.max(srcWidth, srcHeight));
  const targetWidth = Math.max(1, Math.round(srcWidth * scale));
  const targetHeight = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas image processing is unavailable in this browser.');
  }
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  if (preserveTransparency) {
    const pngDataUrl = canvas.toDataURL('image/png');
    if (estimateDataUrlBytes(pngDataUrl) <= MAX_OPTIMIZED_BYTES) {
      return pngDataUrl;
    }
  }

  const qualities = [0.9, 0.82, 0.72, 0.6];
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
}: ImageUploadFieldProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);

  useEffect(() => {
    setPreviewFailed(false);
  }, [value]);

  const processFile = async (file: File) => {
    setUploadError(null);
    setUploading(true);
    try {
      const optimizedDataUrl = await optimizeImageToDataUrl(
        file,
        maxDimension,
        preserveTransparency,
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

  const renderPreview = () => {
    if (hidePreview || !value || previewFailed) return null;

    if (previewShape === 'favicon') {
      return (
        <div className="flex items-center gap-3 p-2.5 rounded-lg border border-neutral-200 bg-white">
          <div className="w-8 h-8 rounded-md border border-neutral-200 bg-neutral-50 flex items-center justify-center overflow-hidden shrink-0">
            <img
              src={value}
              alt="Favicon preview"
              referrerPolicy="no-referrer"
              onError={() => setPreviewFailed(true)}
              className="w-6 h-6 object-contain"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-neutral-900 truncate">Browser tab icon active</p>
            <p className="text-[11px] text-neutral-400 font-['JetBrains_Mono',monospace] truncate">
              {value}
            </p>
          </div>
        </div>
      );
    }

    if (previewShape === 'square' || previewShape === 'circle') {
      return (
        <div className="flex items-center gap-3 p-2.5 rounded-lg border border-neutral-200 bg-white">
          <img
            src={value}
            alt={`${label} preview`}
            referrerPolicy="no-referrer"
            onError={() => setPreviewFailed(true)}
            className={`w-12 h-12 object-cover border border-neutral-200 shrink-0 ${
              previewShape === 'circle' ? 'rounded-full' : 'rounded-xl'
            }`}
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-neutral-900 truncate">Image selected</p>
            <p className="text-[11px] text-neutral-400 font-['JetBrains_Mono',monospace] truncate">
              {value}
            </p>
          </div>
        </div>
      );
    }

    return (
      <div className="rounded-xl overflow-hidden border border-neutral-200 bg-white max-w-md">
        <img
          src={value}
          alt={`${label} preview`}
          referrerPolicy="no-referrer"
          onError={() => setPreviewFailed(true)}
          className="w-full h-auto block"
        />
      </div>
    );
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="block text-xs font-medium text-neutral-700">
          {label}
        </label>
        <div className="flex items-center gap-2">
          {value && (
            <button
              type="button"
              onClick={() => {
                setPreviewFailed(false);
                onChange('');
              }}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500 hover:text-red-600 transition-colors"
            >
              <Trash2 className="w-3 h-3" />
              <span>Remove</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowUrlInput((prev) => !prev)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-600 hover:text-neutral-950 transition-colors"
          >
            <Link2 className="w-3 h-3" />
            <span>{showUrlInput ? 'Hide URL' : 'Use URL'}</span>
          </button>
        </div>
      </div>

      {/* Dropzone & Upload Button */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        className={`rounded-xl border border-dashed p-3.5 transition-colors ${
          dragActive
            ? 'border-neutral-950 bg-neutral-100'
            : 'border-neutral-300 bg-white hover:border-neutral-400'
        }`}
      >
        <input
          ref={fileInputRef}
          id={inputId}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/x-icon,image/vnd.microsoft.icon,.ico"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-neutral-100 text-neutral-700 flex items-center justify-center shrink-0">
              {uploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ImagePlus className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-neutral-900">
                {uploading ? 'Optimizing & uploading...' : 'Upload image from device'}
              </p>
              <p className="text-[11px] text-neutral-500 truncate">
                {helperText || 'Drag & drop or choose PNG, JPG, WebP, GIF, or ICO'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-1.5 bg-neutral-950 text-white text-xs font-semibold rounded-lg hover:bg-neutral-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{value ? 'Replace' : 'Choose File'}</span>
          </button>
        </div>
      </div>

      {uploadError && (
        <p className="text-xs font-medium text-red-600">{uploadError}</p>
      )}

      {renderPreview()}

      {presets && presets.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              setPreviewFailed(false);
              onChange('');
            }}
            className={`px-2.5 py-1 text-xs rounded-md border transition-colors ${
              !value
                ? 'bg-neutral-950 text-white border-neutral-950'
                : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400'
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
              className={`px-2.5 py-1 text-xs rounded-md border transition-colors ${
                value === preset.url
                  ? 'bg-neutral-950 text-white border-neutral-950'
                  : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400'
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
          className="w-full px-3.5 py-2 text-sm text-neutral-950 bg-white border border-neutral-200 rounded-lg placeholder:text-neutral-400 focus:outline-none focus:border-neutral-950 focus:ring-1 focus:ring-neutral-950 transition-colors"
        />
      )}
    </div>
  );
}
