import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import {
  getAvailableServers,
  getAvailableSwitches,
} from "@/lib/actions/device.actions";
import { mapDeviceApiError } from "@/lib/api-error";

export async function GET() {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { error: "Unauthorized: Authentication is required." },
        { status: 401 },
      );
    }

    const [servers, switches] = await Promise.all([
      getAvailableServers().catch((err) => {
        if (err instanceof Error && err.message.startsWith("Forbidden:")) {
          return [];
        }
        throw err;
      }),
      getAvailableSwitches().catch((err) => {
        if (err instanceof Error && err.message.startsWith("Forbidden:")) {
          return [];
        }
        throw err;
      }),
    ]);

    return NextResponse.json({ servers, switches });
  } catch (error) {
    return mapDeviceApiError(error, "GET /api/devices/options");
  }
}
