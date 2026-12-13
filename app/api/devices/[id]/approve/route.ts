import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { Types } from "mongoose";
import { approveDevice } from "@/lib/actions/device.actions";
import { mapDeviceApiError } from "@/lib/api-error";

export async function POST(
  _req: NextRequest,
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

    const device = await approveDevice(id);
    return NextResponse.json({ success: true, device });
  } catch (error) {
    return mapDeviceApiError(error, "POST /api/devices/[id]/approve");
  }
}
