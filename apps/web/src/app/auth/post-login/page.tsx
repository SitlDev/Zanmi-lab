import { redirect } from 'next/navigation';
import { getPostLoginRedirect } from '@/actions/auth';

/**
 * Server component — called after Google OAuth completes.
 * Checks if the user has a partner set up and routes accordingly:
 *   - New user (no partner) → /onboarding
 *   - Returning user       → /app
 */
export default async function PostLoginPage() {
    const destination = await getPostLoginRedirect();
    redirect(destination);
}
