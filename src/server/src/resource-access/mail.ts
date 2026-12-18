//----------------------------------------------------------------------------------------------------------------------
// Mail Resource Access
//
// With no mail server set up, messages go to the server log instead. Whoever runs the server can then pass a link on.
//----------------------------------------------------------------------------------------------------------------------

import { type Transporter, createTransport } from 'nodemailer';
import logging from '@strata-js/util-logging';

// Utils
import type { MailSettings } from '../utils/mailSettings.ts';

//----------------------------------------------------------------------------------------------------------------------

export interface MailMessage
{
    to : string;
    subject : string;
    text : string;
}

const IMPLICIT_TLS_PORT = 465;

const logger = logging.getLogger('mail');

//----------------------------------------------------------------------------------------------------------------------

export class MailResourceAccess
{
    readonly #from : string | undefined;
    readonly #transport : Transporter | undefined;

    constructor(settings ?: MailSettings)
    {
        if(settings)
        {
            const { host, port, from, auth } = settings;
            const secure = port === IMPLICIT_TLS_PORT;

            this.#from = from;

            // Nodemailer carries on in the clear when a server doesn't offer TLS. A password must never go that way.
            this.#transport = createTransport({ host, port, secure, auth, requireTLS: !secure && auth !== undefined });
        }
    }

    /** Whether messages are really sent, rather than written to the log. */
    get enabled() : boolean
    {
        return this.#transport !== undefined;
    }

    async send(message : MailMessage) : Promise<void>
    {
        if(this.#transport)
        {
            await this.#transport.sendMail({ ...message, from: this.#from });
        }
        else
        {
            logger.info(`No mail server is set up, so this was not sent.\nTo: ${ message.to }\n`
                + `Subject: ${ message.subject }\n\n${ message.text }`);
        }
    }
}

//----------------------------------------------------------------------------------------------------------------------
