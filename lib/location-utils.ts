import type { IDevice, IDeviceLocation } from "@/types";

export function isAntennaOrAccessPoint(deviceType?: string | null): boolean {
  const normalized = deviceType?.toLowerCase().trim();
  return normalized === "antenna" || normalized === "access-point";
}

export function isQuickAddFormDevice(deviceType?: string | null): boolean {
  const normalized = deviceType?.toLowerCase().trim();
  return (
    normalized === "antenna" ||
    normalized === "access-point" ||
    normalized === "router" ||
    normalized === "switch"
  );
}

export function isValidCoordinates(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function formatCoordinate(value: number): number {
  return Number(value.toFixed(6));
}

export function buildGoogleMapsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps?q=${formatCoordinate(lat)},${formatCoordinate(lng)}`;
}

function parseCoordinatePair(raw: string): {
  latitude: number;
  longitude: number;
} | null {
  const match = raw
    .trim()
    .match(/^(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number.parseFloat(match[1]);
  const lng = Number.parseFloat(match[2]);
  if (!isValidCoordinates(lat, lng)) return null;
  return { latitude: formatCoordinate(lat), longitude: formatCoordinate(lng) };
}

export function extractCoordinatesFromGoogleMapsUrl(
  rawUrl: string,
): { latitude: number; longitude: number } | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const directPair = parseCoordinatePair(trimmed);
  if (directPair) return directPair;

  // 1. Place pin coordinates: !3d<lat>!4d<lng> (most accurate pin location)
  const bangMatch = trimmed.match(
    /!3d(-?\d{1,3}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/,
  );
  if (bangMatch) {
    const lat = Number.parseFloat(bangMatch[1]);
    const lng = Number.parseFloat(bangMatch[2]);
    if (isValidCoordinates(lat, lng)) {
      return {
        latitude: formatCoordinate(lat),
        longitude: formatCoordinate(lng),
      };
    }
  }

  // 2. Query parameters (?q=lat,lng, ?query=lat,lng, ?ll=lat,lng, ?center=lat,lng, etc.)
  try {
    const candidateUrl = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    const parsed = new URL(candidateUrl);
    for (const key of [
      "q",
      "query",
      "ll",
      "center",
      "sll",
      "destination",
      "daddr",
      "viewpoint",
    ]) {
      const val = parsed.searchParams.get(key);
      if (!val) continue;
      const coordMatch = val.match(
        /(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/,
      );
      if (coordMatch) {
        const lat = Number.parseFloat(coordMatch[1]);
        const lng = Number.parseFloat(coordMatch[2]);
        if (isValidCoordinates(lat, lng)) {
          return {
            latitude: formatCoordinate(lat),
            longitude: formatCoordinate(lng),
          };
        }
      }
    }

    // 3. Path /place/<lat>,<lng> or /dir//<lat>,<lng> or /search/<lat>,<lng>
    const pathMatch = parsed.pathname.match(
      /\/(?:place|dir\/[^/]*|search)\/(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/,
    );
    if (pathMatch) {
      const lat = Number.parseFloat(pathMatch[1]);
      const lng = Number.parseFloat(pathMatch[2]);
      if (isValidCoordinates(lat, lng)) {
        return {
          latitude: formatCoordinate(lat),
          longitude: formatCoordinate(lng),
        };
      }
    }
  } catch {
    // Fall through to @lat,lng regex
  }

  // 4. Viewport @<lat>,<lng>
  const atMatch = trimmed.match(
    /@(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/,
  );
  if (atMatch) {
    const lat = Number.parseFloat(atMatch[1]);
    const lng = Number.parseFloat(atMatch[2]);
    if (isValidCoordinates(lat, lng)) {
      return {
        latitude: formatCoordinate(lat),
        longitude: formatCoordinate(lng),
      };
    }
  }

  return null;
}

const GOOGLE_MAPS_HOST_PREFIX_RE =
  /^(?:maps\.google\.|www\.google\.|google\.|maps\.app\.goo\.gl|goo\.gl\/maps|g\.co\/maps)/i;

export function validateGoogleMapsUrl(rawUrl: string): {
  valid: boolean;
  normalizedUrl: string;
  coordinates: { latitude: number; longitude: number } | null;
  error?: string;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: true, normalizedUrl: "", coordinates: null };
  }

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    if (GOOGLE_MAPS_HOST_PREFIX_RE.test(candidate)) {
      candidate = `https://${candidate}`;
    } else {
      return {
        valid: false,
        normalizedUrl: "",
        coordinates: null,
        error:
          "Please enter a valid Google Maps URL starting with https:// (e.g., https://maps.google.com/... or https://maps.app.goo.gl/...).",
      };
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      valid: false,
      normalizedUrl: "",
      coordinates: null,
      error: "Invalid URL format. Please paste a valid Google Maps link.",
    };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      valid: false,
      normalizedUrl: "",
      coordinates: null,
      error: "Only http and https Google Maps links are supported.",
    };
  }

  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname.toLowerCase();

  const isMapsSubdomain = /^maps\.google\.[a-z.]{2,}$/.test(host);
  const isGoogleMapsPath =
    /^(?:www\.)?google\.[a-z.]{2,}$/.test(host) &&
    (path === "/maps" || path.startsWith("/maps/"));
  const isShortAppLink = host === "maps.app.goo.gl" && path.length > 1;
  const isShortGooGl =
    (host === "goo.gl" || host === "g.co") && path.startsWith("/maps/");

  if (
    !isMapsSubdomain &&
    !isGoogleMapsPath &&
    !isShortAppLink &&
    !isShortGooGl
  ) {
    return {
      valid: false,
      normalizedUrl: "",
      coordinates: null,
      error:
        "URL must be a Google Maps link (google.com/maps, maps.google.com, maps.app.goo.gl, or goo.gl/maps).",
    };
  }

  const normalizedUrl = parsed.toString();
  const coordinates = extractCoordinatesFromGoogleMapsUrl(normalizedUrl);

  return {
    valid: true,
    normalizedUrl,
    coordinates,
  };
}

export function normalizeDescriptionText(text?: string | null): string {
  if (!text) return "";
  const normalized = text.replace(/\r\n/g, "\n");
  if (normalized.trim().length === 0) return "";
  return normalized.replace(/^\n+|\n+$/g, "").trimEnd();
}

export function hasDeviceDescription(description?: string | null): boolean {
  return Boolean(description && description.trim().length > 0);
}

export interface ResolvedDeviceLocation {
  hasLocation: boolean;
  openUrl: string | null;
  googleMapsUrl: string;
  latitude: number | null;
  longitude: number | null;
}

export function resolveDeviceLocation(
  device: Pick<IDevice, "location" | "gpsLink"> | null | undefined,
): ResolvedDeviceLocation {
  if (!device) {
    return {
      hasLocation: false,
      openUrl: null,
      googleMapsUrl: "",
      latitude: null,
      longitude: null,
    };
  }

  const rawUrl = device.location?.googleMapsUrl?.trim() || "";
  const rawLat = device.location?.latitude;
  const rawLng = device.location?.longitude;
  const hasStructuredCoords =
    typeof rawLat === "number" &&
    typeof rawLng === "number" &&
    isValidCoordinates(rawLat, rawLng);

  const structuredLat = hasStructuredCoords ? formatCoordinate(rawLat!) : null;
  const structuredLng = hasStructuredCoords ? formatCoordinate(rawLng!) : null;

  if (rawUrl || hasStructuredCoords) {
    const validated = rawUrl ? validateGoogleMapsUrl(rawUrl) : null;
    const safeUrl = validated?.valid ? validated.normalizedUrl : "";
    const extracted =
      !hasStructuredCoords && safeUrl
        ? extractCoordinatesFromGoogleMapsUrl(safeUrl)
        : null;
    const finalLat = structuredLat ?? extracted?.latitude ?? null;
    const finalLng = structuredLng ?? extracted?.longitude ?? null;
    const openUrl =
      safeUrl ||
      (finalLat !== null && finalLng !== null
        ? buildGoogleMapsUrl(finalLat, finalLng)
        : null);

    return {
      hasLocation: Boolean(openUrl),
      openUrl,
      googleMapsUrl: safeUrl,
      latitude: finalLat,
      longitude: finalLng,
    };
  }

  // Backward compatibility with legacy gpsLink field when structured location is absent
  const legacyGps = device.gpsLink?.trim() || "";
  if (legacyGps) {
    const directCoords = parseCoordinatePair(legacyGps);
    if (directCoords) {
      return {
        hasLocation: true,
        openUrl: buildGoogleMapsUrl(
          directCoords.latitude,
          directCoords.longitude,
        ),
        googleMapsUrl: "",
        latitude: directCoords.latitude,
        longitude: directCoords.longitude,
      };
    }

    const legacyValidated = validateGoogleMapsUrl(legacyGps);
    if (legacyValidated.valid && legacyValidated.normalizedUrl) {
      return {
        hasLocation: true,
        openUrl: legacyValidated.normalizedUrl,
        googleMapsUrl: legacyValidated.normalizedUrl,
        latitude: legacyValidated.coordinates?.latitude ?? null,
        longitude: legacyValidated.coordinates?.longitude ?? null,
      };
    }

    // Allow generic https:// or http:// URLs saved in legacy gpsLink
    if (/^https?:\/\//i.test(legacyGps)) {
      try {
        const parsed = new URL(legacyGps);
        const extracted = extractCoordinatesFromGoogleMapsUrl(parsed.toString());
        return {
          hasLocation: true,
          openUrl: parsed.toString(),
          googleMapsUrl: parsed.toString(),
          latitude: extracted?.latitude ?? null,
          longitude: extracted?.longitude ?? null,
        };
      } catch {
        // Ignore invalid legacy text
      }
    }
  }

  return {
    hasLocation: false,
    openUrl: null,
    googleMapsUrl: "",
    latitude: null,
    longitude: null,
  };
}

export function sanitizeLocationInput(
  input: IDeviceLocation | null | undefined,
  options?: { allowPlainTextFallback?: boolean },
): {
  location: {
    googleMapsUrl: string;
    latitude: number | null;
    longitude: number | null;
  } | null;
  gpsLink: string;
} {
  if (!input) {
    return { location: null, gpsLink: "" };
  }

  const rawUrl = input.googleMapsUrl?.trim() || "";
  const urlValidation = validateGoogleMapsUrl(rawUrl);
  const looksLikeUrl =
    /^https?:\/\//i.test(rawUrl) ||
    /^[a-z0-9-]+(?:\.[a-z0-9-]+)+(?::\d+)?(?:\/|\?|$)/i.test(rawUrl);

  if (!urlValidation.valid) {
    if (options?.allowPlainTextFallback && rawUrl && !looksLikeUrl) {
      const hasLat = input.latitude !== undefined && input.latitude !== null;
      const hasLng = input.longitude !== undefined && input.longitude !== null;
      if (hasLat !== hasLng) {
        throw new Error(
          "Both latitude and longitude must be provided together.",
        );
      }
      let latitude: number | null = null;
      let longitude: number | null = null;
      if (hasLat && hasLng) {
        const latNum = Number(input.latitude);
        const lngNum = Number(input.longitude);
        if (!isValidCoordinates(latNum, lngNum)) {
          throw new Error(
            "Coordinates must be valid numbers (latitude -90 to 90, longitude -180 to 180).",
          );
        }
        latitude = formatCoordinate(latNum);
        longitude = formatCoordinate(lngNum);
      }
      return {
        location:
          latitude !== null && longitude !== null
            ? { googleMapsUrl: "", latitude, longitude }
            : null,
        gpsLink: rawUrl,
      };
    }
    throw new Error(urlValidation.error || "Invalid Google Maps URL.");
  }

  const hasLat = input.latitude !== undefined && input.latitude !== null;
  const hasLng = input.longitude !== undefined && input.longitude !== null;

  if (hasLat !== hasLng) {
    throw new Error(
      "Both latitude and longitude must be provided together.",
    );
  }

  let latitude: number | null = null;
  let longitude: number | null = null;

  if (hasLat && hasLng) {
    const latNum = Number(input.latitude);
    const lngNum = Number(input.longitude);
    if (!isValidCoordinates(latNum, lngNum)) {
      throw new Error(
        "Coordinates must be valid numbers (latitude -90 to 90, longitude -180 to 180).",
      );
    }
    latitude = formatCoordinate(latNum);
    longitude = formatCoordinate(lngNum);
  } else if (urlValidation.coordinates) {
    latitude = urlValidation.coordinates.latitude;
    longitude = urlValidation.coordinates.longitude;
  }

  const googleMapsUrl = urlValidation.normalizedUrl;

  if (!googleMapsUrl && latitude === null && longitude === null) {
    return { location: null, gpsLink: "" };
  }

  const gpsLink =
    googleMapsUrl ||
    (latitude !== null && longitude !== null
      ? buildGoogleMapsUrl(latitude, longitude)
      : "");

  return {
    location: {
      googleMapsUrl,
      latitude,
      longitude,
    },
    gpsLink,
  };
}
