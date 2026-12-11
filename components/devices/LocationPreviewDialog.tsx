"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ExternalLink, MapPin } from "lucide-react";
import { InteractiveLocationMap } from "./InteractiveLocationMap";
import { buildGoogleMapsUrl, formatCoordinate } from "@/lib/location-utils";

interface LocationPreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  googleMapsUrl: string;
  latitude: number | null;
  longitude: number | null;
}

export function LocationPreviewDialog({
  open,
  onOpenChange,
  googleMapsUrl,
  latitude,
  longitude,
}: LocationPreviewDialogProps) {
  const hasCoords =
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude);

  const openUrl =
    googleMapsUrl.trim() ||
    (hasCoords ? buildGoogleMapsUrl(latitude as number, longitude as number) : "");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] sm:max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
            <MapPin className="w-5 h-5 text-sky-600 dark:text-sky-400" />
            <span>Preview Location</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
            Verify the selected location before saving. Changes are not saved yet.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-1">
          {hasCoords ? (
            <InteractiveLocationMap
              latitude={latitude}
              longitude={longitude}
              readOnly
              heightClass="h-64 sm:h-72"
            />
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-5 text-center space-y-1.5">
              <MapPin className="w-7 h-7 mx-auto text-slate-400" />
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Coordinates not embedded in this shared Google Maps link
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Use &quot;Open in Google Maps&quot; below to verify the exact pin on Google Maps, or click the map in the editor to place a pin.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 block">
                Coordinates
              </span>
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 mt-0.5 block">
                {hasCoords
                  ? `${formatCoordinate(latitude as number)}, ${formatCoordinate(longitude as number)}`
                  : "Not specified"}
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 min-w-0">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 block">
                Google Maps Link
              </span>
              <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300 mt-0.5 block truncate">
                {openUrl || "Not specified"}
              </span>
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="rounded-xl border-slate-200 dark:border-slate-800 text-xs font-semibold"
          >
            Close
          </Button>
          {openUrl && (
            <a
              href={openUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold px-4 h-9 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open in Google Maps</span>
            </a>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
