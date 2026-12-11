export function GET() {
  return Response.json({ application: 'La palabra prohibida', commit: process.env.APP_BUILD_SHA }, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
