import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// Forms that save to someone's account: sign in first, then come straight back
const needsSignIn = createRouteMatcher(["/onboarding", "/complete-profile"]);

// Clerk's auth() and currentUser() throw on any route this doesn't run on,
// so every page or API that asks who is signed in must be listed below.
export default clerkMiddleware(
  async (auth, req) => {
    if (needsSignIn(req)) await auth.protect();
  },
  { signInUrl: "/sign-in", signUpUrl: "/sign-up" }
);

export const config = {
  matcher: ["/account/:path*", "/onboarding", "/complete-profile", "/api/onboarding"],
};
