"use client";

import React from 'react';
import { useRouter } from 'next/navigation';
import { ProfileView } from '@/components/profile/ProfileView';

export default function ProfilePage() {
    const router = useRouter();

    const handleClose = () => {
        if (typeof window !== 'undefined') {
            const hasAppReferrer = document.referrer && document.referrer.includes(window.location.host);
            if (hasAppReferrer && window.history.length > 1) {
                router.back();
                return;
            }
        }
        router.push('/app/chat');
    };

    return <ProfileView onClose={handleClose} />;
}
