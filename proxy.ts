import { clerkMiddleware } from "@clerk/nextjs/server";

// Clerk's auth() and currentUser() throw on any route this doesn't run on,
// so every page or API that asks who is signed in must be listed below.
export default clerkMiddleware();

export const config = {
  matcher: ["/account/:path*", "/onboarding", "/complete-profile", "/api/onboarding"],
};
