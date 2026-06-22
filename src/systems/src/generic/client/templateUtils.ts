//----------------------------------------------------------------------------------------------------------------------
// Generic Template Utils
//
// Builds GenericSystemDetails from a template definition, deep-copying all data and populating default values
// for every stat from its config, falling back to type-appropriate zero values.
//----------------------------------------------------------------------------------------------------------------------

// Models
import { type GenericSystemDetails, type GenericTemplateData, zeroValue } from '../models.ts';

// Layout helpers
import { ensureNodeIDs } from '../layout.ts';

// Utils
import { deepClone } from '@client/lib/utils';

//----------------------------------------------------------------------------------------------------------------------

/**
 * Constructs a complete character details object from a generic template. All stat defaults are populated,
 * with a fallback to zero values for stats that don't declare a default. All template data is deep-cloned so
 * mutations to the returned object never corrupt the source template, and every layout node is guaranteed a
 * stable nodeID. When a source template id is provided, it's recorded as the character's origin so the sheet
 * can later be updated from (or swapped with) a template.
 */
export function createDetailsFromTemplate(
    template : GenericTemplateData,
    templateID ?: string
) : GenericSystemDetails
{
    const values : Record<string, unknown> = {};

    for(const stat of template.stats)
    {
        // Base-bound stats live on the character root, not in details.values — don't seed a junk entry for them.
        if(stat.base !== true)
        {
            const config = stat.config as Record<string, unknown>;
            if(config.default !== undefined)
            {
                values[stat.id] = deepClone(config.default);
            }
            else
            {
                values[stat.id] = zeroValue(stat.type);
            }
        }
    }

    const details : GenericSystemDetails = {
        stats: deepClone(template.stats),
        layout: ensureNodeIDs(deepClone(template.layout)),
        values,
    };

    if(templateID !== undefined)
    {
        details.templateID = templateID;
    }

    return details;
}

//----------------------------------------------------------------------------------------------------------------------
