'use server';
import {cookies, draftMode} from 'next/headers';

import {JSESSIONID_HEADER} from '../common/constants';
import {BUILD_COOKIE} from './previewCookies';

// Keep this file to async exports only: Next.js rejects anything else in a 'use server' module
export async function disableDraftMode(): Promise<void> {
    (await draftMode()).disable();
    const store = await cookies();
    store.delete(BUILD_COOKIE);
}

export async function disableDraftModeAndPreviewSession(): Promise<void> {
    await disableDraftMode();
    (await cookies()).delete(JSESSIONID_HEADER);
}
