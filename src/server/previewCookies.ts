import type {NextResponse} from 'next/server';

import {JSESSIONID_HEADER} from '../common/constants';

export const DRAFT_COOKIE = '__prerender_bypass';
export const BUILD_COOKIE = '__next_build_id';

export interface PreviewCookieOptions {
    sessionId: string;
    buildId: string;
    secure?: boolean;
    sameSite?: 'lax' | 'strict' | 'none';
}

export function previewCookieAttributes({
    secure = process.env.NODE_ENV !== 'development',
    sameSite = secure ? 'none' : 'lax'
}: Pick<PreviewCookieOptions, 'secure' | 'sameSite'> = {}) {
    if (sameSite === 'none' && !secure) {
        throw new Error('SameSite=None requires secure preview cookies');
    }
    return {httpOnly: true, secure, sameSite, path: '/'};
}

/** Sets the XP session and build marker on an existing response; draft mode is enabled by the caller. */
export function setPreviewCookies(response: {
    cookies: {set: (...args: Parameters<NextResponse['cookies']['set']>) => unknown};
}, {
    sessionId,
    buildId,
    ...attributes
}: PreviewCookieOptions): void {
    if (!buildId) {
        throw new Error('A build ID is required for preview cookies');
    }
    const options = previewCookieAttributes(attributes);
    response.cookies.set(JSESSIONID_HEADER, sessionId, options);
    response.cookies.set(BUILD_COOKIE, buildId, options);
}
