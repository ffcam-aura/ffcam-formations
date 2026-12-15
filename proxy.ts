import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// Ex-middleware.ts, renommé par Next 16. Le proxy tourne sur le runtime Node.js
// (le middleware tournait en edge), ce que clerkMiddleware prend en charge.

const isProtectedRoute = createRouteMatcher(['/notifications(.*)']);

export default clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) await auth.protect();
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
  ],
};