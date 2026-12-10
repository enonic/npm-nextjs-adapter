import {expect, jest, test} from '@jest/globals';
import {render, waitFor} from '@testing-library/react';
import {RENDER_MODE, XP_REQUEST_TYPE} from '../../src/common/constants';
import {StrictMode} from 'react';
import DraftModeMonitor from '../../src/views/DraftModeMonitor';
import {disableDraftModeAndPreviewSession} from '../../src/server/disableDraftMode';
import {replaceLocation} from '../../src/client/replaceLocation';

jest.mock('../../src/server/disableDraftMode', () => ({disableDraftModeAndPreviewSession: jest.fn()}));
jest.mock('../../src/client/replaceLocation', () => ({replaceLocation: jest.fn()}));

test('exits expired preview once without rendering or navigating', async () => {
    window.history.replaceState({}, '', '/no/rapport/example?year=2025&xp=old#summary');
    jest.mocked(disableDraftModeAndPreviewSession).mockResolvedValue(undefined);
    const meta = {
        id: 'report', path: '/report', type: 'article', requestType: XP_REQUEST_TYPE.PAGE, renderMode: RENDER_MODE.NEXT,
        canRender: true, catchAll: false, branch: 'master', project: 'project', site: '/site', baseUrl: '/', locale: 'no', defaultLocale: 'en'
    };
    const view = (previewSessionExpired?: boolean) => <StrictMode><DraftModeMonitor meta={{...meta, previewSessionExpired}}/></StrictMode>;
    const {container, rerender} = render(view());
    expect(disableDraftModeAndPreviewSession).not.toHaveBeenCalled();
    rerender(view(true));
    await waitFor(() => expect(disableDraftModeAndPreviewSession).toHaveBeenCalledTimes(1));
    rerender(view(true));
    rerender(view(false));
    expect(disableDraftModeAndPreviewSession).toHaveBeenCalledTimes(1);
    rerender(view(true));
    await waitFor(() => expect(disableDraftModeAndPreviewSession).toHaveBeenCalledTimes(2));
    expect(container.firstChild).toBeNull();
    expect(replaceLocation).not.toHaveBeenCalled();
});
