'use client';
import type {DraftModeButtonProps} from '../types';

import {useSyncExternalStore, useTransition} from 'react';
import {FROM_XP_PARAM} from '../common/constants';
import {replaceLocation} from './replaceLocation';
import {disableDraftMode} from '../server/disableDraftMode';
import styles from './DraftModeButton.module.css';

const subscribe = () => () => undefined;
const isTopWindow = () => window.self === window.top;
const isTopWindowOnServer = () => false;

function reloadWithoutXpParam(): void {
    const url = new URL(window.location.href);
    url.searchParams.delete(FROM_XP_PARAM);
    replaceLocation(url.toString());
}

export default function DraftModeButton({label}: DraftModeButtonProps) {
    const visible = useSyncExternalStore(subscribe, isTopWindow, isTopWindowOnServer);
    const [isPending, startTransition] = useTransition();

    if (!visible) {
        return null;
    }

    return (
        <button type="button"
                className={styles.button}
                disabled={isPending}
                onClick={() => startTransition(() => disableDraftMode().then(reloadWithoutXpParam))}>
            {label} <span className={styles.glyph}>✕</span>
        </button>
    );
}
