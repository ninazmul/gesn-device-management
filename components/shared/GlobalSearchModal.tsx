"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Search,
  Loader2,
  Server,
  Radio,
  Wifi,
  Router as RouterIcon,
  Network,
  ExternalLink,
  Lock,
  X,
} from "lucide-react";
import { searchGlobalDevices } from "@/lib/actions/device.actions";
import { DeviceStatusBadge } from "@/components/devices/DeviceStatusBadge";
import { AntennaApSearchCard } from "@/components/devices/AntennaApSearchCard";
import { isAntennaOrAccessPoint } from "@/lib/location-utils";
import { usePermissions } from "@/components/providers/PermissionContext";
import type { IDevice } from "@/types";

function getDeviceIcon(type: string) {
  switch (type?.toLowerCase()) {
    case "server":
      return Server;
    case "antenna":
      return Radio;
    case "access-point":
      return Wifi;
    case "router":
      return RouterIcon;
    case "switch":
      return Network;
    default:
      return Network;
  }
}

interface GlobalSearchModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function GlobalSearchModal({
  open,
  onOpenChange,
}: GlobalSearchModalProps) {
  const router = useRouter();
  const { isSuperAdmin, canEditDevice } = usePermissions();
  const isViewOnlyStaff = !isSuperAdmin && !canEditDevice;

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<IDevice[]>([]);
  const [isPending, startTransition] = useTransition();
  const searchRequestId = useRef(0);

  // Reset when opened
  useEffect(() => {
    if (open) {
      setQuery("");
      setResults([]);
    }
  }, [open]);

  // Handle live search
  useEffect(() => {
    const term = query.trim();
    const requestId = ++searchRequestId.current;

    if (term.length < 2) {
      setResults([]);
      return;
    }

    const timer = setTimeout(() => {
      startTransition(async () => {
        try {
          const res = await searchGlobalDevices(term);
          if (searchRequestId.current === requestId) setResults(res);
        } catch {
          if (searchRequestId.current === requestId) setResults([]);
        }
      });
    }, 350);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSelectDevice = (device: IDevice) => {
    onOpenChange(false);
    router.push(`/devices/${device.deviceType}/${device._id}`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 w-[95vw] max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
        <DialogTitle className="sr-only">Quick Device Search</DialogTitle>
        {/* Search Input Bar */}
        <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-5 h-5 text-slate-400 shrink-0" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by SL, Device Name, IP, MAC, Server..."
            className="border-0 shadow-none focus-visible:ring-0 text-base bg-transparent p-0 placeholder:text-slate-400 dark:text-slate-100"
            autoFocus
          />
          {isPending && (
            <Loader2 className="w-4 h-4 text-sky-500 animate-spin shrink-0" />
          )}
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <kbd className="hidden sm:inline-block text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-500 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 shrink-0">
            ESC
          </kbd>
        </div>

        {/* Search Results */}
        <div className="max-h-[65vh] overflow-y-auto p-3 sm:p-4 bg-slate-50/40 dark:bg-slate-950/30">
          {results.length > 0 ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Matching Devices ({results.length})
                </p>
                {isViewOnlyStaff && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-800/60">
                    <Lock className="w-3 h-3" />
                    <span>View only</span>
                  </span>
                )}
              </div>

              <div className="space-y-2.5">
                {results.map((device) => {
                  if (isAntennaOrAccessPoint(device.deviceType)) {
                    return (
                      <AntennaApSearchCard
                        key={device._id}
                        device={device}
                        onOpenDetails={handleSelectDevice}
                      />
                    );
                  }

                  const Icon = getDeviceIcon(device.deviceType);
                  return (
                    <button
                      key={device._id}
                      onClick={() => handleSelectDevice(device)}
                      type="button"
                      className="w-full text-left flex items-center justify-between p-3 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/70 border border-slate-200/70 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-all group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2 rounded-lg bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 group-hover:scale-105 transition-transform">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="truncate">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-sky-600 dark:text-sky-400">
                              #{device.sl}
                            </span>
                            <span className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                              {device.deviceName}
                            </span>
                            <span className="text-xs text-slate-400">
                              (
                              <span className="capitalize">
                                {device.deviceType}
                              </span>
                              )
                            </span>
                          </div>
                          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            <span className="capitalize">
                              {device.deviceType}
                            </span>
                            {device.ipAddress && (
                              <>
                                <span>•</span>
                                <span className="font-mono">
                                  {device.ipAddress}
                                </span>
                              </>
                            )}
                            {device.macAddress && (
                              <>
                                <span>•</span>
                                <span className="font-mono hidden sm:inline">
                                  {device.macAddress}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <DeviceStatusBadge status={device.status} />
                        <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-sky-500 transition-colors" />
                      </div>
                    </button>
                  );
                })}
              </div>

              {isViewOnlyStaff && (
                <div className="pt-2 pb-1 flex items-center justify-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>Staff can view details and open locations only.</span>
                </div>
              )}
            </div>
          ) : query.trim().length >= 2 && !isPending ? (
            <div className="text-center py-12 text-slate-400">
              <Search className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm font-medium">
                No devices found matching &quot;{query}&quot;
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Try checking the IP, MAC, or Serial Number.
              </p>
            </div>
          ) : (
            <div className="py-8 px-4 text-center text-slate-400">
              <p className="text-xs">
                Type at least 2 characters to search across infrastructure devices
              </p>
              <div className="flex justify-center flex-wrap gap-2 mt-3 text-[11px] text-slate-400">
                <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                  SL Number
                </span>
                <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                  Device Name
                </span>
                <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                  IP Address
                </span>
                <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                  MAC
                </span>
                <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                  Server Name
                </span>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
