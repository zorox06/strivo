import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';

// Everything else needs an account. Pages and actions check again on the server.
const isPublic = createRouteMatcher(['/', '/ratings', '/privacy', '/robots.txt', '/sitemap.xml', '/sign-in(.*)', '/sign-up(.*)']);

export default clerkMiddleware(async (auth, request) => {
  if (!isPublic(request)) await auth.protect();
}, { signInUrl: '/sign-in', signUpUrl: '/sign-up' });

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|json)).*)',
    '/(api|trpc)(.*)',
  ],
};
