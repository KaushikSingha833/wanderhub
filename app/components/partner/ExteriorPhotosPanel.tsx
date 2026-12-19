/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useRef, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  Star,
  Trash2,
  UploadCloud,
} from "lucide-react";
import toast from "react-hot-toast";
import { uploadFileToCloudinary } from "../../lib/cloudinaryClient";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

interface ExteriorPhotosPanelProps {
  images: string[];
  onChange: (next: string[]) => void;
  onSave: () => void;
  isSaving: boolean;
  savedNotice?: string;
}

/**
 * B2B partner panel for uploading outdoor/facade photos from the device gallery to Cloudinary.
 */
export default function ExteriorPhotosPanel({
  images,
  onChange,
  onSave,
  isSaving,
  savedNotice,
}: ExteriorPhotosPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState("");

  const previewUrls = images.map((u) => u.trim()).filter(Boolean);

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    const validFiles = files.filter((file) => {
      if (!file.type.startsWith("image/")) {
        toast.error(`${file.name} is not an image file.`);
        return false;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        toast.error(`${file.name} exceeds the 10 MB limit.`);
        return false;
      }
      return true;
    });

    if (validFiles.length === 0) return;

    setIsUploading(true);
    const uploadedUrls: string[] = [];

    try {
      for (let i = 0; i < validFiles.length; i += 1) {
        const file = validFiles[i];
        setUploadProgress(`Uploading ${i + 1} of ${validFiles.length}...`);
        const res = await uploadFileToCloudinary(file, "aero-partner-exterior");
        uploadedUrls.push(res.url);
      }
      const next = [...previewUrls, ...uploadedUrls];
      onChange(next);
      toast.success(
        `${uploadedUrls.length} exterior photo${uploadedUrls.length > 1 ? "s" : ""} uploaded to Cloudinary. Click Save Exterior Gallery to publish.`
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Failed to upload photos.";
      toast.error(msg);
    } finally {
      setIsUploading(false);
      setUploadProgress("");
    }
  };

  const handleSetCover = (idx: number) => {
    if (idx <= 0 || idx >= previewUrls.length) return;
    const picked = previewUrls[idx];
    const next = [picked, ...previewUrls.filter((_, i) => i !== idx)];
    onChange(next);
  };

  const handleRemove = (idx: number) => {
    const next = previewUrls.filter((_, i) => i !== idx);
    onChange(next);
  };

  return (
    <div className="bg-zinc-900/50 backdrop-blur-xl p-4 sm:p-6 md:p-8 rounded-3xl sm:rounded-[2.25rem] border border-zinc-800 shadow-2xl mb-8 sm:mb-10 min-w-0">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 sm:pb-6 mb-5 sm:mb-6 border-b border-zinc-800">
        <div className="flex items-start gap-3 sm:gap-4 min-w-0">
          <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <Building2 className="h-5 w-5 sm:h-6 sm:w-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg sm:text-xl font-black text-white tracking-tight leading-tight">
                Hotel Exterior &amp; Outdoor Gallery
              </h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                <Sparkles className="h-3 w-3" /> Cloudinary Gallery
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed max-w-2xl">
              Select outdoor photos of your building, entrance, pool, or grounds directly from your device photos. Stored in Cloudinary and shown on your public property hero banner.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onSave}
          disabled={isSaving || isUploading}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-[11px] uppercase tracking-widest px-6 sm:px-7 py-3.5 transition-all shadow-[0_0_20px_rgba(16,185,129,0.2)] disabled:opacity-50 cursor-pointer shrink-0 active:scale-95"
        >
          {isSaving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <CheckCircle2 className="h-4 w-4" />
          )}
          {isSaving ? "Saving..." : "Save Exterior Gallery"}
        </button>
      </div>

      {savedNotice && (
        <div className="mb-6 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          {savedNotice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Device Gallery Uploader + Uploaded Thumbnails */}
        <div className="lg:col-span-7 space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleGalleryUpload}
            className="hidden"
          />

          <button
            type="button"
            disabled={isUploading || isSaving}
            onClick={() => fileInputRef.current?.click()}
            className="w-full rounded-2xl border-2 border-dashed border-zinc-700 hover:border-emerald-500/60 bg-zinc-950/70 hover:bg-zinc-950 px-5 py-6 flex flex-col items-center justify-center text-center transition-all cursor-pointer disabled:opacity-50 group"
          >
            <div className="h-11 w-11 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400 mb-3 group-hover:scale-105 transition-transform">
              {isUploading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <UploadCloud className="h-5 w-5" />
              )}
            </div>
            <p className="text-sm font-bold text-white">
              {isUploading ? uploadProgress || "Uploading to Cloudinary..." : "Choose Outdoor Photos from Gallery"}
            </p>
            <p className="text-[11px] text-zinc-500 mt-1">
              Supports JPG, PNG, WebP or HEIC from phone or desktop (max 10 MB per photo)
            </p>
          </button>

          {previewUrls.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {previewUrls.map((src, idx) => (
                <div
                  key={src + idx}
                  className="group/thumb relative h-28 rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-950"
                >
                  <img
                    src={src}
                    alt={`Exterior ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-100 sm:opacity-0 sm:group-hover/thumb:opacity-100 transition-opacity flex flex-col justify-between p-2">
                    <div className="flex items-center justify-between gap-1">
                      <span className="rounded-full bg-black/75 border border-white/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                        {idx === 0 ? "Cover" : `#${idx + 1}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemove(idx)}
                        className="h-7 w-7 flex items-center justify-center rounded-full bg-rose-500/90 text-white hover:bg-rose-400 transition-colors cursor-pointer"
                        title="Remove photo"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {idx > 0 && (
                      <button
                        type="button"
                        onClick={() => handleSetCover(idx)}
                        className="self-start inline-flex items-center gap-1 rounded-full bg-white/90 text-zinc-950 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider hover:bg-white cursor-pointer"
                      >
                        <Star className="h-2.5 w-2.5 fill-current" /> Set Cover
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Live Preview Mosaic */}
        <div className="lg:col-span-5 rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
              Live Hero Preview
            </span>
            <span className="text-[10px] font-mono text-emerald-400">
              {previewUrls.length} {previewUrls.length === 1 ? "photo" : "photos"} set
            </span>
          </div>

          {previewUrls.length === 0 ? (
            <div className="h-36 rounded-xl border border-dashed border-zinc-800 flex flex-col items-center justify-center text-center px-4">
              <ImageIcon className="h-6 w-6 text-zinc-600 mb-2" />
              <p className="text-xs font-semibold text-zinc-400">
                No outdoor photos added yet
              </p>
              <p className="text-[11px] text-zinc-600 mt-0.5">
                Upload photos from your gallery on the left to preview your exterior banner.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {previewUrls.slice(0, 3).map((src, i) => (
                <div
                  key={src + i}
                  className={`relative rounded-xl overflow-hidden border border-zinc-800 bg-zinc-900 ${
                    i === 0 ? "col-span-2 h-36" : "h-36"
                  }`}
                >
                  <img src={src} alt={`Preview ${i + 1}`} className="w-full h-full object-cover" />
                  <span className="absolute top-2 left-2 rounded-full bg-black/75 border border-white/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                    {i === 0 ? "Main Cover" : `#${i + 1}`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
