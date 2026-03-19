'use client';

import { ChatPage } from '@/components/chat/ChatPage';
import { useState } from 'react';
import { DeepDiveModal } from '@/components/DeepDiveModal';

export default function ChatRoute() {
    const [isProfileDeepDiveOpen, setIsProfileDeepDiveOpen] = useState(false);

    return (
        <>
            <ChatPage
                isOpen={true}
                onClose={() => {
                    // Na página dedicada, "fechar" redireciona ao dashboard
                    window.location.href = '/dashboard';
                }}
                onProfileDeepDiveClick={() => setIsProfileDeepDiveOpen(true)}
            />
            <DeepDiveModal
                isOpen={isProfileDeepDiveOpen}
                onClose={() => setIsProfileDeepDiveOpen(false)}
            />
        </>
    );
}
