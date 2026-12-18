//----------------------------------------------------------------------------------------------------------------------
// Route Test Server
//----------------------------------------------------------------------------------------------------------------------

import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import express, { type Router } from 'express';

// Models
import type { User } from '../../../src/core/src/models/user.ts';

//----------------------------------------------------------------------------------------------------------------------

export interface RouteResponse
{
    status : number;
    text : string;
}

//----------------------------------------------------------------------------------------------------------------------

/** Serves routers over HTTP, as whichever user a request is made by. */
export class RouteServer
{
    #server : Server | undefined;
    #viewer : User | undefined;

    async start(routers : Record<string, Router>) : Promise<void>
    {
        const app = express();
        app.use(express.json());
        app.use((req, _resp, next) =>
        {
            const viewer = this.#viewer;
            req.user = viewer;
            req.isAuthenticated = (() => viewer !== undefined) as typeof req.isAuthenticated;
            next();
        });

        for(const [ path, router ] of Object.entries(routers)) { app.use(path, router); }

        await new Promise<void>((resolve) => { this.#server = app.listen(0, '127.0.0.1', () => resolve()); });
    }

    stop() : void
    {
        this.#server?.close();
    }

    /** Requests can't overlap: the user is shared by the whole server. */
    async request(viewer : User | undefined, method : string, path : string, body ?: object) : Promise<RouteResponse>
    {
        this.#viewer = viewer;

        const { port } = this.#server?.address() as AddressInfo;
        const response = await fetch(`http://127.0.0.1:${ port }${ path }`, {
            method,
            headers: { 'accept': 'application/json', 'content-type': 'application/json' },
            body: body ? JSON.stringify(body) : undefined,
        });

        return { status: response.status, text: await response.text() };
    }
}

//----------------------------------------------------------------------------------------------------------------------
