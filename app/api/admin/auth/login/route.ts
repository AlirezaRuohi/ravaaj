const notFoundResponse = () =>
  Response.json(
    { ok: false },
    {
      status: 404,
      headers: {
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow, noarchive",
      },
    },
  );

export const GET = notFoundResponse;
export const POST = notFoundResponse;

