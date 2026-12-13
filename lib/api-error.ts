import { NextResponse } from "next/server";

/**
 * Maps domain/auth errors thrown by server actions or services into consistent JSON HTTP responses.
 */
export function mapDeviceApiError(error: unknown, context: string) {
  const message =
    error instanceof Error && error.message
      ? error.message
      : "An unexpected server error occurred.";

  let status = 500;
  if (message.startsWith("Unauthorized:")) {
    status = 401;
  } else if (message.startsWith("Forbidden:")) {
    status = 403;
  } else if (/not found/i.test(message)) {
    status = 404;
  } else if (
    /^(Invalid |Please |Select |Description |MAC |IPv4 |Connected Server|Location )/i.test(
      message,
    ) ||
    /(is required|already|unavailable|cannot be|only supported)/i.test(message)
  ) {
    status = 400;
  }

  if (status >= 500) {
    console.error(`${context} failed:`, error);
    return NextResponse.json(
      { error: "Failed to process device request. Please try again." },
      { status: 500 },
    );
  }

  return NextResponse.json({ error: message }, { status });
}
