import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { Types } from "mongoose";
import {
  deleteDevice,
  deleteStoredDevice,
  updateDevice,
} from "@/lib/actions/device.actions";
import { mapDeviceApiError } from "@/lib/api-error";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { error: "Unauthorized: Authentication is required." },
        { status: 401 },
      );
    }

    const { id } = await context.params;
    if (!Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Device not found." }, { status: 404 });
    }

    let body: Parameters<typeof updateDevice>[1];
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 },
      );
    }

    const device = await updateDevice(id, body);
    return NextResponse.json({ success: true, device });
  } catch (error) {
    return mapDeviceApiError(error, "PATCH /api/devices/[id]");
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { error: "Unauthorized: Authentication is required." },
        { status: 401 },
      );
    }

    const { id } = await context.params;
    if (!Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Device not found." }, { status: 404 });
    }

    const storageMode = req.nextUrl.searchParams.get("storage") === "1";
    const result = storageMode
      ? await deleteStoredDevice(id)
      : await deleteDevice(id);

    return NextResponse.json(result);
  } catch (error) {
    return mapDeviceApiError(error, "DELETE /api/devices/[id]");
  }
}
