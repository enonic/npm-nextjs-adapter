/// <reference types="react" />
import type {DraftModeIndicatorProps} from '../types';

import {draftMode} from 'next/headers';
import DraftModeButton from '../client/DraftModeButton';

const DEFAULT_LABEL = 'Draft Mode';

export default async function DraftModeIndicator({label}: DraftModeIndicatorProps) {
    const {isEnabled} = await draftMode();
    if (!isEnabled) {
        return null;
    }

    return <DraftModeButton label={label || DEFAULT_LABEL}/>;
}
