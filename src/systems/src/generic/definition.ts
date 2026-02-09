//----------------------------------------------------------------------------------------------------------------------
// Generic System Definition
//----------------------------------------------------------------------------------------------------------------------

// Models
import { SupportStatus, type SystemDefinition } from '@rpgk/core/models/system';
import type { GenericSystemDetails } from './models.ts';

// Schema
import { GenericDetailsSchema, GenericTemplateDataSchema } from './schema.ts';

//----------------------------------------------------------------------------------------------------------------------

const genericDefinition : SystemDefinition<GenericSystemDetails> & { detailsSchema : typeof GenericDetailsSchema } = {
    detailsSchema: GenericDetailsSchema,
    id: 'generic',
    name: 'Generic System',
    description: 'A generic system designed to be usable with any pen and paper RPG.',
    defaults: {
        stats: [],
        layout: [],
        values: {},
    },
    status: SupportStatus.Alpha,
    supplements: {
        template: { schema: GenericTemplateDataSchema },
    },
};

export default genericDefinition;

export { genericDefinition };

//----------------------------------------------------------------------------------------------------------------------
