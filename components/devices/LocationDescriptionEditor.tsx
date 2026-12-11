"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DeleteConfirmDialog } from "@/components/shared/DeleteConfirmDialog";
import { LocationPickerSection } from "./LocationPickerSection";
import { MapPin, Trash2 } from "lucide-react";
import { toast } from "react-hot-toast";

interface LocationDescriptionEditorProps {
  googleMapsUrl: string;
  onGoogleMapsUrlChange: (value: string) => void;
  latitude: number | null;
  longitude: number | null;
  onCoordinatesChange: (lat: number | null, lng: number | null) => void;
  description: string;
  onDescriptionChange: (value: string) => void;
  onClearLocation?: () => Promise<void> | void;
  onClearDescription?: () => Promise<void> | void;
  isClearingLocation?: boolean;
  isClearingDescription?: boolean;
}

export function LocationDescriptionEditor({
  googleMapsUrl,
  onGoogleMapsUrlChange,
  latitude,
  longitude,
  onCoordinatesChange,
  description,
  onDescriptionChange,
  onClearLocation,
  onClearDescription,
  isClearingLocation = false,
  isClearingDescription = false,
}: LocationDescriptionEditorProps) {
  const [confirmClearDescription, setConfirmClearDescription] = useState(false);
  const hasDescription = description.trim().length > 0;

  const handleConfirmClearDescription = async () => {
    if (onClearDescription) {
      await onClearDescription();
    } else {
      onDescriptionChange("");
      toast.success("Description cleared");
    }
    setConfirmClearDescription(false);
  };

  return (
    <div className="space-y-4 rounded-2xl border border-sky-200/80 dark:border-sky-900/50 bg-white dark:bg-slate-900/70 p-3.5 sm:p-4">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400">
            <MapPin className="w-4 h-4" />
          </span>
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
              Location &amp; Description
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Field access instructions and physical installation location
            </p>
          </div>
        </div>
        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 shrink-0">
          Optional
        </span>
      </div>

      {/* 1. Description (directly above Location) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-xs font-bold text-slate-800 dark:text-slate-200">
            Description (Bengali / English)
          </Label>
          {hasDescription && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isClearingDescription}
              onClick={() => setConfirmClearDescription(true)}
              className="h-7 px-2 rounded-lg text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
            >
              <Trash2 className="w-3 h-3 mr-1" />
              Clear Description
            </Button>
          )}
        </div>
        <Textarea
          dir="auto"
          rows={4}
          placeholder={
            "e.g. মূল ভবনের ছাদ, পানির ট্যাংকের পাশে। পূর্ব দিকের সিঁড়ি দিয়ে উঠতে হবে।\nMain building rooftop, beside the water tank. Access through the east staircase."
          }
          value={description}
          onChange={(e) => onDescriptionChange(e.target.value)}
          className="rounded-xl border-slate-200 dark:border-slate-800 dark:bg-slate-950 text-sm leading-relaxed whitespace-pre-wrap"
        />
        <p className="text-[11px] text-slate-400">
          Include building name, floor number, roof access, staircase/elevator directions, landmarks, antenna position, or field access notes.
        </p>
      </div>

      {/* 2. Location (directly below Description) */}
      <div className="pt-1">
        <LocationPickerSection
          label="Location"
          optionalTag
          googleMapsUrl={googleMapsUrl}
          onGoogleMapsUrlChange={onGoogleMapsUrlChange}
          latitude={latitude}
          longitude={longitude}
          onCoordinatesChange={onCoordinatesChange}
          onClearLocation={onClearLocation}
          isClearingLocation={isClearingLocation}
        />
      </div>

      <DeleteConfirmDialog
        open={confirmClearDescription}
        onOpenChange={setConfirmClearDescription}
        title="Clear Description?"
        description="This will remove the saved description for this device. The saved location will not be affected."
        onConfirm={handleConfirmClearDescription}
        isLoading={isClearingDescription}
      />
    </div>
  );
}
