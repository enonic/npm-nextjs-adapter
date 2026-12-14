/// <reference types="react" />
import type {FetchContentResult} from '../types';


import {XP_REQUEST_TYPE} from '../common/constants';
import SingleComponent from './SingleComponent';
import DraftModeMonitor from './DraftModeMonitor';
import BaseContent from './BaseContent';


const _MainView = (props: FetchContentResult) => {
    const content = props.meta?.requestType === XP_REQUEST_TYPE.COMPONENT
        ? <SingleComponent {...props} />
        : <BaseContent {...props} />;
    return <>
        {content}
        <DraftModeMonitor previewSessionExpired={props.meta?.previewSessionExpired}/>
    </>;
};

export default _MainView;
