import type {ComponentDescriptor, Context, FetchContentResult} from '../types';

import {draftMode, headers} from 'next/headers';
import {ComponentRegistry} from '../common/ComponentRegistry';
import {
    PAGE_TEMPLATE_CONTENTTYPE_NAME,
    PAGE_TEMPLATE_FOLDER,
    RENDER_MODE,
    XP_COMPONENT_TYPE,
    XP_REQUEST_TYPE,
    JSESSIONID_HEADER,
    PROJECT_ID_HEADER,
    RENDER_MODE_HEADER
} from '../common/constants';
import {APP_NAME, APP_NAME_DASHED, IS_DEV_MODE, GUILLOTINE_URL} from '../common/env';
import {getContentBranch} from '../utils/getContentBranch';
import {getLocaleMapping} from '../utils/getLocaleMapping';
import {getRenderMode} from '../utils/getRenderMode';
import {getXpBaseUrl} from '../utils/getXpBaseUrl';
import {getRequestLocaleInfo} from '../utils/getRequestLocaleInfo';
import {buildGuillotineRequestHeaders} from '../utils/buildGuillotineRequestHeaders';
import {prependSitePath} from '../utils/prependSitePath';

import {buildPage} from './buildPage';
import {fetchMetaData} from './fetchMetaData';
import {getSiteRelativePathOrThrow} from './getSiteRelativePathOrThrow';
import {buildErrorResponse} from './buildErrorResponse';
import {getContentAndComponentPaths} from './getContentAndComponentPaths';
import {restrictComponentsToPath} from './restrictComponentsToPath';
import {processComponentConfig} from './processComponentConfig';
import {getQueryAndVariables} from './getQueryAndVariables';
import {collectComponentDescriptors} from './collectComponentDescriptors';
import {combineMultipleQueries} from './combineMultipleQueries';
import {fetchContentData} from './fetchContentData';
import {applyProcessors} from './applyProcessors';
import {createMetaData} from './createMetaData';


/**
 * Default fetchContent function, built with params from imports.
 * It runs custom content-type-specific guillotine calls against an XP guillotine endpoint, returns content data, error and some meta data
 * Sends one query to the guillotine API and asks for content type, then uses the type to select a second query and variables, which is sent to the API and fetches content data.
 * @param context object from Next, contains .query info
 * @returns FetchContentResult object: {data?: T, error?: {code, message}}
 */
export async function fetchContent(context: Context): Promise<FetchContentResult> {
    const {isEnabled} = await draftMode();

    // we only want to read headers in draft mode, because they bail out static generation
    if (isEnabled) {
        const allHeaders = await headers();

        if (!context.headers) {
            context.headers = new Headers();
        }
        allHeaders.forEach((value, key) => {
            context.headers.set(key, value);
        });
        // set render mode based on preview cookie.
        context.headers.set(RENDER_MODE_HEADER, RENDER_MODE.EDIT);
    }

    const result = await fetchForContext(context);
    const status = Number(result.error?.code);
    if (isEnabled && status >= 400 && status < 500 && context.headers?.get(JSESSIONID_HEADER)) {
        const publicHeaders = new Headers({[RENDER_MODE_HEADER]: RENDER_MODE.NEXT});
        const projectId = context.headers.get(PROJECT_ID_HEADER);
        if (projectId) {
            publicHeaders.set(PROJECT_ID_HEADER, projectId);
        }
        const published = await fetchForContext({...context, headers: publicHeaders});
        return {...published, meta: {...published.meta, previewSessionExpired: true}};
    }
    return result;
}

async function fetchForContext(context: Context): Promise<FetchContentResult> {
    const {locale, locales, defaultLocale} = getRequestLocaleInfo(context);
    const outHeaders = buildGuillotineRequestHeaders({
        context,
        defaultLocale,
        locale,
        locales
    });
    const xpBaseUrl = getXpBaseUrl(context);
    const contentApiUrl = GUILLOTINE_URL;
    const mapping = getLocaleMapping(context);
    const renderMode = getRenderMode(context);
    const branch = getContentBranch(context);
    let requestType = XP_REQUEST_TYPE.TYPE;
    const requestContentPath = getSiteRelativePathOrThrow(context.contentPath);

    try {
        const [contentPathWithoutComponent, componentPath] = getContentAndComponentPaths(requestContentPath);
        if (componentPath) {
            // set component request type because url contains component path
            requestType = XP_REQUEST_TYPE.COMPONENT;
        }

        // /////////////  FIRST GUILLOTINE CALL FOR METADATA     /////////////////
        // Guillotine resolves content by its full path (incl. site name), but incoming paths are
        // site-relative (the site name is stripped from urls upstream), so add it back for the query.
        const metaPath = prependSitePath(contentPathWithoutComponent, mapping.site);
        const metaResult = await fetchMetaData(contentApiUrl, metaPath, mapping, branch, outHeaders);
        // ///////////////////////////////////////////////////////////////////////

        const {_id, _path, type} = metaResult.meta || {};
        const contentPath = _path || contentPathWithoutComponent;

        const errorResponse = buildErrorResponse(requestType, renderMode, mapping.project, mapping.site, branch, xpBaseUrl, locale,
            defaultLocale, requestContentPath, _id);

        if (metaResult.error) {
            console.error(metaResult.error);
            return errorResponse(metaResult.error.code, metaResult.error.message);
        }

        if (!metaResult.meta) {
            return errorResponse('404', 'No meta data found for content, most likely content does not exist');
        } else if (!type) {
            return errorResponse('500', "Server responded with incomplete meta data: missing content 'type' attribute.");

        } else if (
            renderMode === RENDER_MODE.NEXT
            && !IS_DEV_MODE
            && (
                type === PAGE_TEMPLATE_CONTENTTYPE_NAME ||
                type === PAGE_TEMPLATE_FOLDER
            )) {
            return errorResponse('404', `Content type [${type}] is not accessible in ${renderMode} mode`);
        }

        const components = restrictComponentsToPath(type, metaResult.meta.components, componentPath);
        if (componentPath && !components.length) {
            // component was not found
            return errorResponse('404', `Component ${componentPath} was not found`);
        }

        if (requestType !== XP_REQUEST_TYPE.COMPONENT && components.length > 0) {
            requestType = XP_REQUEST_TYPE.PAGE;
        }

        // //////////////////////////////////////////////////  Content type established. Proceed to data call:

        const allDescriptors: ComponentDescriptor[] = [];

        // Add the content type query at all cases
        const contentTypeDef = ComponentRegistry.getContentType(type);
        const pageCmp = (components || []).find(cmp => cmp.type === XP_COMPONENT_TYPE.PAGE);
        if (pageCmp) {
            processComponentConfig(APP_NAME, APP_NAME_DASHED, pageCmp);
        }

        const contentQueryAndVars = getQueryAndVariables(type, contentPath, branch, mapping, context, contentTypeDef?.query,
            pageCmp?.page?.config);
        if (contentQueryAndVars) {
            allDescriptors.push({
                type: contentTypeDef,
                queryAndVariables: contentQueryAndVars
            });
        }

        const commonQueryAndVars = getQueryAndVariables(type, contentPath, branch, mapping, context, ComponentRegistry.getCommonQuery(),
            pageCmp?.page?.config);
        if (commonQueryAndVars) {
            allDescriptors.push({
                type: contentTypeDef,
                queryAndVariables: commonQueryAndVars
            });
        }

        if (components?.length && ComponentRegistry) {
            for (const cmp of (components || [])) {
                processComponentConfig(APP_NAME, APP_NAME_DASHED, cmp);
            }
            // Collect component queries if defined
            const componentDescriptors = collectComponentDescriptors({
                components,
                contentPath,
                branch,
                mapping,
                context
            });
            if (componentDescriptors.length) {
                allDescriptors.push(...componentDescriptors);
            }
        }

        const {query, variables} = combineMultipleQueries(allDescriptors);
        if (!query.trim()) {
            return errorResponse('400', `Missing or empty query override for content type ${type}`);
        }

        // ///////////////    SECOND GUILLOTINE CALL FOR DATA   //////////////////////
        const contentResults = await fetchContentData(contentApiUrl, contentPath, mapping, branch, query, variables, outHeaders);
        // ///////////////////////////////////////////////////////////////////////////

        if (contentResults.error) {
            console.error(contentResults.error);
            return errorResponse(contentResults.error.code, contentResults.error.message);
        }

        // Apply processors to every component
        const datas = await applyProcessors(allDescriptors, contentResults, context);

        //  Unwind the data back to components

        let contentData = null, common = null;
        let startFrom = 0;
        if (contentQueryAndVars) {
            const item = datas[startFrom];
            contentData = item.status === 'fulfilled' ? item.value : item.reason;
            startFrom++;
        }
        if (commonQueryAndVars) {
            const item = datas[startFrom];
            common = item.status === 'fulfilled' ? item.value : item.reason;
            startFrom++;
        }

        for (let i = startFrom; i < datas.length; i++) {
            // component descriptors hold references to components
            // that will later be used for creating page regions
            const datum = datas[i];
            if (datum.status === 'rejected') {
                let reason = datum.reason;
                if (reason instanceof Error) {
                    reason = reason.message;
                } else if (typeof reason !== 'string') {
                    reason = String(reason);
                }
                allDescriptors[i].component.error = reason;
            } else {
                allDescriptors[i].component.data = datum.value;
            }
        }

        const page = buildPage(type, components);
        const meta = createMetaData({
            project: mapping.project,
            site: mapping.site,
            branch,
            baseUrl: xpBaseUrl,
            components,
            contentPath: contentPathWithoutComponent,
            contentType: type,
            contentId: _id,
            defaultLocale,
            locale,
            pageCmp: page,
            renderMode,
            requestedComponentPath: componentPath,
            requestType
        });

        return {
            data: contentData,
            common,
            meta,
            page
        };
    } catch (e: any) {
        console.error(e);

        let error;
        try {
            error = JSON.parse(e.message);
        } catch (e2) {
            error = {
                code: 'Local',
                message: e.message
            };
        }
        const errorResponse = buildErrorResponse(requestType, renderMode, mapping.project, mapping.site, branch, xpBaseUrl, locale,
            defaultLocale, requestContentPath);
        return errorResponse(error.code, error.message);
    }
}
