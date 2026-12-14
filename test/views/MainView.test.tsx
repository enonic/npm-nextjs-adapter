import {expect, jest, test} from '@jest/globals';
import {setupServerEnv} from '../constants';
import {RENDER_MODE, XP_REQUEST_TYPE} from '../../src/common/constants';

jest.mock('../../src/views/BaseContent', () => ({__esModule: true, default: jest.fn()}));
jest.mock('../../src/views/SingleComponent', () => ({__esModule: true, default: jest.fn()}));

test.each([XP_REQUEST_TYPE.PAGE, XP_REQUEST_TYPE.COMPONENT])('validated expired %s renders recovery', async requestType => {
    setupServerEnv();
    const {buildErrorResponse} = await import('../../src/guillotine/buildErrorResponse');
    const {validateData} = await import('../../src/guillotine/validateData');
    const {default: MainView} = await import('../../src/views/MainView');
    const {default: DraftModeMonitor} = await import('../../src/views/DraftModeMonitor');
    const result = buildErrorResponse(requestType, RENDER_MODE.EDIT, 'project', '/site', 'draft', '/', 'en', 'en')('401', 'Denied');
    expect(() => validateData(result)).toThrow('Denied');
    const expired = {...result, meta: {...result.meta, previewSessionExpired: true}};
    expect(() => validateData(expired)).toThrow('Denied');
    const {default: Content} = requestType === XP_REQUEST_TYPE.COMPONENT
        ? await import('../../src/views/SingleComponent') : await import('../../src/views/BaseContent');
    for (const previewSessionExpired of [undefined, true]) {
        const meta = {...result.meta, previewSessionExpired};
        const view = MainView({...result, error: null, meta});
        expect(view.props.children.map(child => child.type)).toEqual([Content, DraftModeMonitor]);
        expect(view.props.children[1].props).toEqual({previewSessionExpired});
    }
});
