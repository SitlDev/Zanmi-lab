import { redirect, permanentRedirect } from 'next/navigation';
import { auth } from '@/auth';

export default async function Home() {
    let signedIn = false;
    try {
        const session = await auth();
        signedIn = Boolean(session?.user);
    } catch (e) {
        // Fallthrough if session check fails
    }
    if (signedIn) {
        redirect('/app/chat');
    }
    // 308 so search engines consolidate "/" into the canonical /landing.
    permanentRedirect('/landing');
}
