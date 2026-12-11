"use client";

import Link from "next/link";
import { Eye, MapPin, Radio, Wifi } from "lucide-react";
import { DeviceStatusBadge } from "@/components/devices/DeviceStatusBadge";
import {
  hasDeviceDescription,
  resolveDeviceLocation,
} from "@/lib/location-utils";
import { formatDisplaySL } from "@/lib/utils";
import type { IDevice } from "@/types";

interface AntennaApSearchCardProps {
  device: IDevice;
  onOpenDetails?: (device: IDevice) => void;
  footerActions?: React.ReactNode;
}

export function AntennaApSearchCard({
  device,
  onOpenDetails,
  footerActions,
}: AntennaApSearchCardProps) {
  const isAccessPoint = device.deviceType?.toLowerCase() === "access-point";
  const Icon = isAccessPoint ? Wifi : Radio;

  const serverObj =
    device.server && typeof device.server === "object"
      ? (device.server as IDevice)
      : null;
  const serverName = serverObj?.deviceName?.trim() || "";
  const serverIp = serverObj?.ipAddress?.trim() || "";

  const { hasLocation, openUrl } = resolveDeviceLocation(device);
  const hasDesc = hasDeviceDescription(device.description);
  const detailsHref = `/devices/${device.deviceType}/${device._id}`;

  return (
    <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 shadow-2xs space-y-3">
      {/* Top Row: Icon + Device ID/Name + Server Name/IP + Status */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
              isAccessPoint
                ? "bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 border-purple-100 dark:border-purple-900/50"
                : "bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 border-sky-100 dark:border-sky-900/50"
            }`}
          >
            <Icon className="w-5 h-5" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="font-mono text-sm font-bold text-sky-600 dark:text-sky-400 shrink-0">
                #{formatDisplaySL(device.sl)}
              </span>
              <span className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100 break-words">
                {device.deviceName || `Device #${formatDisplaySL(device.sl)}`}
              </span>
            </div>

            <div className="mt-0.5 flex items-center gap-1.5 flex-wrap text-xs text-slate-500 dark:text-slate-400 font-medium">
              {serverName || serverIp ? (
                <>
                  {serverName && (
                    <span className="truncate max-w-full">{serverName}</span>
                  )}
                  {serverName && serverIp && (
                    <span aria-hidden="true">•</span>
                  )}
                  {serverIp && (
                    <span className="font-mono text-slate-600 dark:text-slate-300">
                      {serverIp}
                    </span>
                  )}
                </>
              ) : (
                <span className="text-slate-400 dark:text-slate-500">
                  No server assigned
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="shrink-0">
          <DeviceStatusBadge status={device.status} size="sm" />
        </div>
      </div>

      {/* Middle Row: Location & Details in a single horizontal row */}
      <div className="grid grid-cols-2 gap-2.5">
        {hasLocation && openUrl ? (
          <a
            href={openUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-full border border-sky-500/80 dark:border-sky-600 bg-white dark:bg-slate-900 hover:bg-sky-50 dark:hover:bg-sky-950/40 text-sky-600 dark:text-sky-400 font-semibold text-xs sm:text-sm transition-colors min-w-0"
          >
            <MapPin className="w-4 h-4 shrink-0" />
            <span className="truncate">Location</span>
          </a>
        ) : (
          <button
            type="button"
            disabled
            aria-disabled="true"
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-400 dark:text-slate-500 font-medium text-xs cursor-not-allowed min-w-0"
          >
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Location not added</span>
          </button>
        )}

        {onOpenDetails ? (
          <button
            type="button"
            onClick={() => onOpenDetails(device)}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-xs sm:text-sm transition-colors min-w-0"
          >
            <Eye className="w-4 h-4 shrink-0" />
            <span className="truncate">Details</span>
          </button>
        ) : (
          <Link
            href={detailsHref}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-xs sm:text-sm transition-colors min-w-0"
          >
            <Eye className="w-4 h-4 shrink-0" />
            <span className="truncate">Details</span>
          </Link>
        )}
      </div>

      {/* Bottom Section: Full Description directly on the card */}
      <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 min-w-0">
        {hasDesc ? (
          <p
            dir="auto"
            className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
          >
            {device.description}
          </p>
        ) : (
          <p className="text-xs text-slate-400 dark:text-slate-500 italic">
            Description not added
          </p>
        )}
      </div>

      {footerActions && (
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80">
          {footerActions}
        </div>
      )}
    </div>
  );
}
