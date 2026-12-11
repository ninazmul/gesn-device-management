import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { connectToDatabase } from "@/lib/database";
import Device from "@/lib/database/models/device.model";
import {
  getCurrentAdminProfile,
  hasPermissionLevel,
  logActivityAndNotify,
  resolveEffectiveGranularPermissions,
  resolveEffectivePermissions,
} from "@/lib/auth-guard";
import {
  isAntennaOrAccessPoint,
  normalizeDescriptionText,
  sanitizeLocationInput,
} from "@/lib/location-utils";
import type { IDeviceLocation } from "@/types";

async function authorizeLocationDescriptionWrite() {
  const { userId } = await auth();
  if (!userId) {
    return {
      errorResponse: NextResponse.json(
        { error: "Unauthorized: Authentication is required." },
        { status: 401 },
      ),
    };
  }

  const profile = await getCurrentAdminProfile();
  if (!profile) {
    return {
      errorResponse: NextResponse.json(
        { error: "Forbidden: Active administrator account required." },
        { status: 403 },
      ),
    };
  }

  if (profile.role === "super_admin") {
    return { profile };
  }

  const effectivePerms = resolveEffectivePermissions(
    profile.role,
    profile.permissions,
  );
  const effectiveGranular = resolveEffectiveGranularPermissions(
    profile.role,
    profile.granularPermissions,
  );

  if (
    !hasPermissionLevel(effectivePerms, "devices", "write") ||
    !effectiveGranular.device_edit
  ) {
    return {
      errorResponse: NextResponse.json(
        {
          error:
            "Forbidden: You do not have permission to modify device location or description.",
        },
        { status: 403 },
      ),
    };
  }

  return { profile };
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const authResult = await authorizeLocationDescriptionWrite();
    if ("errorResponse" in authResult) {
      return authResult.errorResponse;
    }
    const { profile } = authResult;
    const { id } = await context.params;

    await connectToDatabase();
    const device = await Device.findById(id);
    if (!device) {
      return NextResponse.json({ error: "Device not found." }, { status: 404 });
    }

    if (!isAntennaOrAccessPoint(device.deviceType)) {
      return NextResponse.json(
        {
          error:
            "Location & Description management is only supported for Antenna and Access Point devices.",
        },
        { status: 400 },
      );
    }

    let body: {
      location?: IDeviceLocation | null;
      description?: string;
      updateLocation?: boolean;
      updateDescription?: boolean;
    };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 },
      );
    }

    const updatePayload: Record<string, unknown> = {};
    const shouldUpdateLocation =
      body.updateLocation !== undefined
        ? body.updateLocation
        : body.location !== undefined;
    const shouldUpdateDescription =
      body.updateDescription !== undefined
        ? body.updateDescription
        : body.description !== undefined;

    if (shouldUpdateLocation) {
      try {
        const sanitized = sanitizeLocationInput(body.location ?? null);
        updatePayload.location = sanitized.location;
        updatePayload.gpsLink = sanitized.gpsLink;
      } catch (err) {
        return NextResponse.json(
          {
            error:
              err instanceof Error ? err.message : "Invalid location input.",
          },
          { status: 400 },
        );
      }
    }

    if (shouldUpdateDescription) {
      updatePayload.description = normalizeDescriptionText(body.description);
    }

    const updatedDevice = await Device.findByIdAndUpdate(id, updatePayload, {
      new: true,
      runValidators: true,
    })
      .populate("uplinkSwitch", "sl deviceName totalPorts ipAddress status")
      .populate("server", "sl deviceName ipAddress status");

    if (!updatedDevice) {
      return NextResponse.json({ error: "Device not found." }, { status: 404 });
    }

    const typeSlug = updatedDevice.deviceType.toLowerCase().trim();
    const deviceLink = `/devices/${typeSlug}/${updatedDevice._id}`;

    await logActivityAndNotify({
      actor: profile,
      action: "UPDATE_DEVICE",
      module: "devices",
      resourceId: updatedDevice.sl,
      resourceName: `${updatedDevice.deviceName} (${updatedDevice.sl})`,
      details: `Updated Location & Description for ${typeSlug} #${updatedDevice.sl} (${updatedDevice.deviceName})`,
      link: deviceLink,
    });

    revalidatePath("/");
    revalidatePath("/devices");
    revalidatePath(`/devices/${typeSlug}`);
    revalidatePath(deviceLink);

    return NextResponse.json({
      success: true,
      device: JSON.parse(JSON.stringify(updatedDevice)),
    });
  } catch (error) {
    console.error("PATCH /api/devices/[id]/location-description failed:", error);
    return NextResponse.json(
      { error: "Failed to update location and description." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const authResult = await authorizeLocationDescriptionWrite();
    if ("errorResponse" in authResult) {
      return authResult.errorResponse;
    }
    const { profile } = authResult;
    const { id } = await context.params;

    await connectToDatabase();
    const device = await Device.findById(id);
    if (!device) {
      return NextResponse.json({ error: "Device not found." }, { status: 404 });
    }

    if (!isAntennaOrAccessPoint(device.deviceType)) {
      return NextResponse.json(
        {
          error:
            "Location & Description management is only supported for Antenna and Access Point devices.",
        },
        { status: 400 },
      );
    }

    const target = req.nextUrl.searchParams.get("target") || "both";
    const updatePayload: Record<string, unknown> = {};

    if (target === "location" || target === "both") {
      updatePayload.location = null;
      updatePayload.gpsLink = "";
    }
    if (target === "description" || target === "both") {
      updatePayload.description = "";
    }

    if (Object.keys(updatePayload).length === 0) {
      return NextResponse.json(
        { error: "Invalid delete target. Use location, description, or both." },
        { status: 400 },
      );
    }

    const updatedDevice = await Device.findByIdAndUpdate(id, updatePayload, {
      new: true,
      runValidators: true,
    })
      .populate("uplinkSwitch", "sl deviceName totalPorts ipAddress status")
      .populate("server", "sl deviceName ipAddress status");

    if (!updatedDevice) {
      return NextResponse.json({ error: "Device not found." }, { status: 404 });
    }

    const typeSlug = updatedDevice.deviceType.toLowerCase().trim();
    const deviceLink = `/devices/${typeSlug}/${updatedDevice._id}`;

    await logActivityAndNotify({
      actor: profile,
      action: "UPDATE_DEVICE",
      module: "devices",
      resourceId: updatedDevice.sl,
      resourceName: `${updatedDevice.deviceName} (${updatedDevice.sl})`,
      details: `Cleared ${target} for ${typeSlug} #${updatedDevice.sl} (${updatedDevice.deviceName})`,
      link: deviceLink,
    });

    revalidatePath("/");
    revalidatePath("/devices");
    revalidatePath(`/devices/${typeSlug}`);
    revalidatePath(deviceLink);

    return NextResponse.json({
      success: true,
      device: JSON.parse(JSON.stringify(updatedDevice)),
    });
  } catch (error) {
    console.error("DELETE /api/devices/[id]/location-description failed:", error);
    return NextResponse.json(
      { error: "Failed to clear location or description." },
      { status: 500 },
    );
  }
}
