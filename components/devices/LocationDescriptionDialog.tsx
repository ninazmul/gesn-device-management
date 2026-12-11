"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, MapPin } from "lucide-react";
import { toast } from "react-hot-toast";
import { LocationDescriptionEditor } from "./LocationDescriptionEditor";
import {
  clearDeviceDescription,
  clearDeviceLocation,
  updateDeviceLocationAndDescription,
} from "@/lib/actions/device.actions";
import {
  isValidCoordinates,
  resolveDeviceLocation,
  validateGoogleMapsUrl,
} from "@/lib/location-utils";
import { formatDisplaySL } from "@/lib/utils";
import type { IDevice } from "@/types";

interface LocationDescriptionDialogProps {
  device: IDevice | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function LocationDescriptionDialog({
  device,
  open,
  onOpenChange,
  onSuccess,
}: LocationDescriptionDialogProps) {
  const [googleMapsUrl, setGoogleMapsUrl] = useState("");
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [clearingLocation, setClearingLocation] = useState(false);
  const [clearingDescription, setClearingDescription] = useState(false);

  useEffect(() => {
    if (!open || !device) return;
    const resolved = resolveDeviceLocation(device);
    setGoogleMapsUrl(resolved.googleMapsUrl);
    setLatitude(resolved.latitude);
    setLongitude(resolved.longitude);
    setDescription(device.description || "");
  }, [open, device]);

  if (!device) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    const urlCheck = validateGoogleMapsUrl(googleMapsUrl);
    if (googleMapsUrl.trim() && !urlCheck.valid) {
      toast.error(urlCheck.error || "Invalid Google Maps URL");
      return;
    }

    const hasLat = latitude !== null;
    const hasLng = longitude !== null;
    if (hasLat !== hasLng) {
      toast.error("Please provide both Latitude and Longitude.");
      return;
    }
    if (hasLat && hasLng && !isValidCoordinates(latitude, longitude)) {
      toast.error("Please enter valid Latitude (-90..90) and Longitude (-180..180).");
      return;
    }

    try {
      setSaving(true);
      const hasAnyLocation = Boolean(urlCheck.normalizedUrl) || (hasLat && hasLng);
      await updateDeviceLocationAndDescription(device._id, {
        location: hasAnyLocation
          ? {
              googleMapsUrl: urlCheck.normalizedUrl,
              latitude,
              longitude,
            }
          : null,
        description,
        updateLocation: true,
        updateDescription: true,
      });
      toast.success("Location & Description saved successfully");
      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to update Location & Description",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleClearLocation = async () => {
    try {
      setClearingLocation(true);
      await clearDeviceLocation(device._id);
      setGoogleMapsUrl("");
      setLatitude(null);
      setLongitude(null);
      toast.success("Saved location removed");
      onSuccess?.();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to clear location",
      );
    } finally {
      setClearingLocation(false);
    }
  };

  const handleClearDescription = async () => {
    try {
      setClearingDescription(true);
      await clearDeviceDescription(device._id);
      setDescription("");
      toast.success("Description removed");
      onSuccess?.();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to clear description",
      );
    } finally {
      setClearingDescription(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] sm:max-w-2xl max-h-[92vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-2xl">
        <DialogHeader className="border-b border-slate-100 dark:border-slate-800 pb-3">
          <DialogTitle className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-slate-100">
            <span className="p-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400">
              <MapPin className="w-4 h-4" />
            </span>
            <span>Edit Location &amp; Description</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
            #{formatDisplaySL(device.sl)} — {device.deviceName}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-4 pt-1">
          <LocationDescriptionEditor
            googleMapsUrl={googleMapsUrl}
            onGoogleMapsUrlChange={setGoogleMapsUrl}
            latitude={latitude}
            longitude={longitude}
            onCoordinatesChange={(lat, lng) => {
              setLatitude(lat);
              setLongitude(lng);
            }}
            description={description}
            onDescriptionChange={setDescription}
            onClearLocation={handleClearLocation}
            onClearDescription={handleClearDescription}
            isClearingLocation={clearingLocation}
            isClearingDescription={clearingDescription}
          />

          <DialogFooter className="gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => onOpenChange(false)}
              className="rounded-xl border-slate-200 dark:border-slate-800 h-10 px-4 text-xs font-semibold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-sky-600 hover:bg-sky-700 text-white h-10 px-5 text-xs font-semibold shadow-sm"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
