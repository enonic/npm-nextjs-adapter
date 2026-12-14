import type {FetchContentResult} from '../types';


import {notFound} from 'next/navigation';


export function validateNotFound(props: FetchContentResult): void {
    const {error} = props;
    if (error) {
        switch (String(error.code)) {
            case '403':
            case '404':
                console.warn(error.code, error.message);
                notFound();
                break;
            default:
                console.error(error.code, error.message);
                throw new Error(error.message);
        }
    }
}