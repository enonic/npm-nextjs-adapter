'use client';
import type {MetaData} from '../types';
import {useEffect, useRef} from 'react';
import {disableDraftModeAndPreviewSession} from '../server/disableDraftMode';

export default function DraftModeMonitor({meta: {previewSessionExpired}}: {meta: MetaData}) {
    const started = useRef(false);
    useEffect(() => {
        if (!previewSessionExpired) {
            started.current = false;
        } else if (!started.current) {
            started.current = true;
            disableDraftModeAndPreviewSession().catch(() => console.warn('Could not clear expired preview cookies'));
        }
    }, [previewSessionExpired]);
    return null;
}
