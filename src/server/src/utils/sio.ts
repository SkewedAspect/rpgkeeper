//----------------------------------------------------------------------------------------------------------------------
// Socket.IO Handler Utility
//----------------------------------------------------------------------------------------------------------------------

import type { Server } from 'socket.io';

// Interfaces
import type { RPGKMessage } from '@rpgk/core';

//----------------------------------------------------------------------------------------------------------------------

// Socket.IO rejects a connection to a namespace that does not exist yet. Every namespace is created at startup, since
// one created on its first broadcast would have already turned away the clients meant to receive it.
const NAMESPACES = [ '/campaign', '/character', '/notebook', '/notebook/page' ] as const;

export type BroadcastNamespace = (typeof NAMESPACES)[number];

let sio : Server | undefined;

//----------------------------------------------------------------------------------------------------------------------

export function setSIOInstance(sioServer : Server) : void
{
    sio = sioServer;

    for(const namespace of NAMESPACES)
    {
        sio.of(namespace);
    }
}

export function broadcast(namespace : BroadcastNamespace, message : RPGKMessage) : void
{
    if(sio)
    {
        const ns = sio.of(namespace);
        ns.emit('message', message);
    }
}

//----------------------------------------------------------------------------------------------------------------------
