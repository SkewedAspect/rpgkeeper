//----------------------------------------------------------------------------------------------------------------------
// Routes for Notes
//----------------------------------------------------------------------------------------------------------------------

import express, { type NextFunction, type Request, type Response } from 'express';
import logging from '@strata-js/util-logging';

// Managers
import { getManagers } from '../managers/index.ts';
import { hasPerm } from '../utils/permissions.ts';

// Validation
import * as NotebookValidators from '../engines/validation/models/notebook.ts';
import { processRequest, validationErrorHandler } from '../engines/validation/express.ts';

// Utils
import { convertQueryToRecord, ensureAuthenticated, errorHandler, getParam } from './utils/index.ts';

//----------------------------------------------------------------------------------------------------------------------

const router = express.Router();
const logger = logging.getLogger('notes router');

//----------------------------------------------------------------------------------------------------------------------

async function ensureCanModify(req : Request, resp : Response, next : NextFunction) : Promise<void>
{
    const managers = await getManagers();
    const notebookID = getParam(req, 'noteID');

    if(req.user && (hasPerm(req.user, 'Notes/canModifyAll')
        || await managers.notebook.isOwner(notebookID, req.user.id)))
    {
        next();
        return;
    }

    resp.status(403)
        .json({
            type: 'NotAuthorized',
            message: `You are not authorized to change notebook '${ notebookID }'.`,
        });
}

//----------------------------------------------------------------------------------------------------------------------

router.get(
    '/',
    processRequest({ query: NotebookValidators.NotebookFilter }),
    async(req, resp) =>
    {
        if(req.isAuthenticated() && await hasPerm(req.user, 'Notes/canViewAll'))
        {
            const managers = await getManagers();
            const query = convertQueryToRecord(req);
            const filters = { id: query.id, email: query.email, title: query.title };
            resp.json(await managers.notebook.list(filters));
        }
        else
        {
            resp
                .status(403)
                .json({
                    type: 'NotAuthorized',
                    message: `You are not authorized to view all notes.`,
                });
        }
    }
);

router.post(
    '/',
    ensureAuthenticated,
    processRequest({ body: NotebookValidators.Notebook.partial({ id: true }) }),
    async(req, resp) =>
    {
        const managers = await getManagers();
        const pages = req.body.pages;
        resp.json(await managers.notebook.add(pages));
    }
);

router.get(
    '/:noteID',
    processRequest({ params: NotebookValidators.RouteParams }),
    async(req, resp) =>
    {
        const managers = await getManagers();
        resp.json(await managers.notebook.get(getParam(req, 'noteID')));
    }
);

router.post(
    '/:noteID/pages',
    ensureAuthenticated,
    processRequest({
        params: NotebookValidators.RouteParams,
        body: NotebookValidators.NotebookPage.partial({ id: true }),
    }),
    ensureCanModify,
    async(req, resp) =>
    {
        const managers = await getManagers();
        const page = req.body;

        // We're creating a new page, so we don't allow page id.
        delete page.id;

        // Update the note
        resp.json(await managers.notebook.addPage(getParam(req, 'noteID'), page));
    }
);

router.patch(
    '/:noteID/pages/:pageID',
    ensureAuthenticated,
    processRequest({
        params: NotebookValidators.RouteParams,
        body: NotebookValidators.NotebookPage,
    }),
    ensureCanModify,
    async(req, resp) =>
    {
        const managers = await getManagers();

        // Update the note
        const newPage = await managers.notebook.updatePage(
            getParam(req, 'noteID'),
            getParam(req, 'pageID'),
            req.body
        );
        resp.json(newPage);
    }
);

router.delete(
    '/:noteID',
    ensureAuthenticated,
    processRequest({ params: NotebookValidators.RouteParams }),
    ensureCanModify,
    async(req, resp) =>
    {
        const managers = await getManagers();

        // We don't check for existence, so we can be idempotent
        resp.json(await managers.notebook.remove(getParam(req, 'noteID')));
    }
);

router.delete(
    '/:noteID/pages/:pageID',
    ensureAuthenticated,
    processRequest({ params: NotebookValidators.RouteParams }),
    ensureCanModify,
    async(req, resp) =>
    {
        const managers = await getManagers();

        try
        {
            resp.json(await managers.notebook.removePage(getParam(req, 'noteID'), getParam(req, 'pageID')));
        }
        catch (error)
        {
            // Log this at debug, since we normally don't care if the page doesn't exist
            logger.debug('Error removing page:', error);

            // We don't throw an error, so we can be idempotent
            resp.json({ status: 'ok' });
        }
    }
);

//----------------------------------------------------------------------------------------------------------------------
// Error Handling
//----------------------------------------------------------------------------------------------------------------------

router.use(validationErrorHandler);
router.use(errorHandler(logger));

//----------------------------------------------------------------------------------------------------------------------

export default router;

//----------------------------------------------------------------------------------------------------------------------
