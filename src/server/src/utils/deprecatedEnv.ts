//----------------------------------------------------------------------------------------------------------------------
// Deprecated Environment Variables
//
// Must run before the config file is loaded: that is when variables are filled in, and the file only knows the new
// names.
//----------------------------------------------------------------------------------------------------------------------

type Environment = Record<string, string | undefined>;

// Old name to new name.
const RENAMED_VARIABLES : Record<string, string> = {
    CLIENT_ID: 'GOOGLE_CLIENT_ID',
    CLIENT_SECRET: 'GOOGLE_CLIENT_SECRET',
};

//----------------------------------------------------------------------------------------------------------------------

/**
 * Copies each renamed variable to its new name, unless the new one is already set.
 *
 * @param env - The environment to update in place.
 *
 * @returns A warning for each old name still in use. Values are never included.
 */
export function mapDeprecatedEnv(env : Environment) : string[]
{
    const warnings : string[] = [];

    for(const [ oldName, newName ] of Object.entries(RENAMED_VARIABLES))
    {
        // An empty variable counts as unset: compose files pass one through whenever the host hasn't defined it.
        const oldValue = env[oldName];
        if(oldValue)
        {
            if(env[newName])
            {
                warnings.push(`${ oldName } is deprecated and ignored, because ${ newName } is also set. Remove it.`);
            }
            else
            {
                env[newName] = oldValue;
                warnings.push(`${ oldName } is deprecated and will stop working in a future release. `
                    + `Rename it to ${ newName }.`);
            }
        }
    }

    return warnings;
}

//----------------------------------------------------------------------------------------------------------------------
