'use server';
import {cookies, draftMode} from 'next/headers';

import {JSESSIONID_HEADER} from '../common/constants';
import {BUILD_COOKIE, previewCookieAttributes} from './previewCookies';

// Keep this file to async exports only: Next.js rejects anything else in a 'use server' module
export async function disableDraftMode(): Promise<void> {
    (await draftMode()).disable();
    const store = await cookies();
    store.delete({name: BUILD_COOKIE, ...previewCookieAttributes()});
}

export async function disableDraftModeAndPreviewSession(): Promise<void> {
    await disableDraftMode();
    (await cookies()).delete({name: JSESSIONID_HEADER, ...previewCookieAttributes()});
}
