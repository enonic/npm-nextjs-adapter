import {afterEach as afterEachTestInDescribe, describe, expect, jest, test as it} from '@jest/globals';


const attributes = {path: '/', httpOnly: true, secure: true, sameSite: 'none'};

async function importAction(disable = jest.fn()) {
    const deleteCookie = jest.fn();
    jest.mock('next/headers', () => ({
        cookies: async () => ({delete: deleteCookie}),
        draftMode: () => Promise.resolve({disable})
    }), {virtual: true});

    const {disableDraftMode, disableDraftModeAndPreviewSession} = await import('../../src/server/disableDraftMode');
    return {disableDraftMode, disableDraftModeAndPreviewSession, disable, deleteCookie};
}

describe('server', () => {
    describe('disableDraftMode', () => {

        afterEachTestInDescribe(() => {
            jest.resetModules();
            jest.restoreAllMocks();
        });

        it('stays a native async function, as Next.js requires for Server Actions', async () => {
            const {disableDraftMode} = await importAction();
            expect(disableDraftMode.constructor.name).toBe('AsyncFunction');
        });

        it('also deletes the XP session during expired preview recovery', async () => {
            const {disableDraftModeAndPreviewSession, disable, deleteCookie} = await importAction();
            await disableDraftModeAndPreviewSession();
            expect(disable).toHaveBeenCalledTimes(1);
            expect(deleteCookie.mock.calls).toEqual([[{name: '__next_build_id', ...attributes}], [{name: 'JSESSIONID', ...attributes}]]);
        });

        it('disables draft mode without deleting the XP session', async () => {
            const {disableDraftMode, disable, deleteCookie} = await importAction();
            await disableDraftMode();
            expect(disable).toHaveBeenCalledTimes(1);
            expect(deleteCookie.mock.calls).toEqual([[{name: '__next_build_id', ...attributes}]]);
        });
    });
});
