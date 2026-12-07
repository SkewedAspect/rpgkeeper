//----------------------------------------------------------------------------------------------------------------------
// Expression Engine
//
// A sandboxed CEL (Common Expression Language) evaluator for the generic system's computed stats (and, later, roll
// expressions). Stats are exposed to expressions under a `stats` map — reference another stat with dot access, e.g.
// `floor((stats.strength - 10) / 2)`.
//
// CEL is strictly typed and does no implicit int<->double coercion: a stat value arrives as a JS double, but a bare
// literal like `10` parses as an int, so `stats.strength - 10` has no built-in overload. We register the missing
// double<->int arithmetic/comparison overloads (both orders) so authors can freely mix stats with integer literals and
// always get double math (`/` stays float division, which `floor` then rounds correctly for negative modifiers).
//----------------------------------------------------------------------------------------------------------------------

import { Environment } from '@marcbachmann/cel-js';

// Math helpers
import { abs, ceil, clamp, floor, max, min, round } from './dice.ts';

//----------------------------------------------------------------------------------------------------------------------
// Types
//----------------------------------------------------------------------------------------------------------------------

// The variable context handed to an expression: stat id -> current value (numbers are doubles).
export type StatContext = Record<string, unknown>;

export interface EvalOutcome
{
    value ?: unknown;
    error ?: string;
}

export interface CheckOutcome
{
    valid : boolean;
    error ?: string;
}

//----------------------------------------------------------------------------------------------------------------------
// Environment Setup
//----------------------------------------------------------------------------------------------------------------------

// Structural limits keep untrusted, user-authored expressions bounded (non-Turing-complete already; this caps size).
const LIMITS = {
    maxAstNodes: 2000,
    maxDepth: 64,
    maxListElements: 256,
    maxMapEntries: 256,
    maxCallArguments: 16,
};

// Only arithmetic cross-type overloads need registering. CEL already ships built-in double<->int comparison overloads
// (`<`, `<=`, `>`, `>=`, `==`, `!=`), so registering those would collide.
const ARITHMETIC = [ '+', '-', '*', '/', '%' ] as const;

type ArithmeticOp = typeof ARITHMETIC[number];

const ARITHMETIC_FNS : Record<ArithmeticOp, (left : number, right : number) => number> = {
    '+': (left, right) => left + right,
    '-': (left, right) => left - right,
    '*': (left, right) => left * right,
    '/': (left, right) => left / right,
    '%': (left, right) => left % right,
};

function toNum(value : unknown) : number
{
    return Number(value);
}

function buildEnvironment() : Environment
{
    // Unlisted variables are dynamic so the (per-character, variable) set of stats needs no up-front schema.
    const env = new Environment({ unlistedVariablesAreDyn: true, limits: LIMITS });

    for(const op of ARITHMETIC)
    {
        const fn = ARITHMETIC_FNS[op];
        env.registerOperator(`double ${ op } int`, (left : unknown, right : unknown) => fn(toNum(left), toNum(right)));
        env.registerOperator(`int ${ op } double`, (left : unknown, right : unknown) => fn(toNum(left), toNum(right)));
    }

    // Math helpers take `dyn` so int or double args both dispatch, and always return a double.
    env.registerFunction('floor(dyn): double', (x : unknown) => floor(toNum(x)));
    env.registerFunction('ceil(dyn): double', (x : unknown) => ceil(toNum(x)));
    env.registerFunction('round(dyn): double', (x : unknown) => round(toNum(x)));
    env.registerFunction('abs(dyn): double', (x : unknown) => abs(toNum(x)));
    env.registerFunction('min(dyn, dyn): double', (left : unknown, right : unknown) => min(toNum(left), toNum(right)));
    env.registerFunction('max(dyn, dyn): double', (left : unknown, right : unknown) => max(toNum(left), toNum(right)));
    env.registerFunction(
        'clamp(dyn, dyn, dyn): double',
        (value : unknown, lower : unknown, upper : unknown) => clamp(toNum(value), toNum(lower), toNum(upper))
    );

    return env;
}

const ENV = buildEnvironment();

//----------------------------------------------------------------------------------------------------------------------
// Compilation Cache
//----------------------------------------------------------------------------------------------------------------------

type Compiled = ReturnType<Environment['parse']>;

// Reuse parsed expressions across reactive re-evaluations instead of re-parsing every tick.
const parseCache = new Map<string, Compiled>();

function compile(expr : string) : Compiled
{
    const cached = parseCache.get(expr);
    if(cached) { return cached; }

    const compiled = ENV.parse(expr);
    parseCache.set(expr, compiled);
    return compiled;
}

// CEL int-typed results (e.g. a ternary with integer branches) come back as BigInt; normalize to a JS number so
// callers always store/display plain numbers.
function coerceResult(value : unknown) : unknown
{
    return typeof value === 'bigint' ? Number(value) : value;
}

//----------------------------------------------------------------------------------------------------------------------
// Public API
//----------------------------------------------------------------------------------------------------------------------

/**
 * Evaluate a CEL expression against a stat context. Throws ParseError/EvaluationError on failure — prefer
 * {@link safeEvaluate} where an error should become a value rather than an exception.
 */
export function evaluateExpression(expr : string, stats : StatContext) : unknown
{
    return coerceResult(compile(expr)({ stats }));
}

/**
 * Evaluate without throwing: returns `{ value }` on success or `{ error }` on any parse/eval failure.
 */
export function safeEvaluate(expr : string, stats : StatContext) : EvalOutcome
{
    try
    {
        return { value: evaluateExpression(expr, stats) };
    }
    catch(err)
    {
        return { error: err instanceof Error ? err.message : String(err) };
    }
}

/**
 * Validate an expression's syntax and types without evaluating it. Used at authoring time.
 */
export function checkExpression(expr : string) : CheckOutcome
{
    try
    {
        const result = ENV.check(expr);
        if(result.valid) { return { valid: true }; }
        return { valid: false, error: result.error?.message ?? 'Invalid expression' };
    }
    catch(err)
    {
        return { valid: false, error: err instanceof Error ? err.message : String(err) };
    }
}

//----------------------------------------------------------------------------------------------------------------------
// Dependency Extraction
//----------------------------------------------------------------------------------------------------------------------

interface AstNode
{
    op : string;
    args : unknown;
}

function isNode(value : unknown) : value is AstNode
{
    return typeof value === 'object' && value !== null && 'op' in value && 'args' in value;
}

function isStatsId(value : unknown) : boolean
{
    return isNode(value) && value.op === 'id' && value.args === 'stats';
}

function collectStatRefs(value : unknown, refs : Set<string>) : void
{
    if(Array.isArray(value))
    {
        for(const item of value) { collectStatRefs(item, refs); }
        return;
    }

    if(!isNode(value)) { return; }

    // Dot access: `stats.<field>` -> args is [ idNode, fieldName ].
    if(value.op === '.' && Array.isArray(value.args) && isStatsId(value.args[0]) && typeof value.args[1] === 'string')
    {
        refs.add(value.args[1]);
        return;
    }

    // Index access: `stats["<field>"]` -> args is [ idNode, valueNode ]. Supported for robustness, though dot is
    // idiomatic.
    if(value.op === '[]' && Array.isArray(value.args) && isStatsId(value.args[0]))
    {
        const key = value.args[1];
        if(isNode(key) && key.op === 'value' && typeof key.args === 'string')
        {
            refs.add(key.args);
            return;
        }
    }

    collectStatRefs(value.args, refs);
}

/**
 * Returns the ids of stats referenced by an expression (via `stats.<id>` or `stats["<id>"]`), for building the
 * computed-stat dependency graph. Returns an empty array if the expression can't be parsed.
 */
export function extractStatRefs(expr : string) : string[]
{
    let ast : unknown;
    try
    {
        ast = ENV.parse(expr).ast;
    }
    catch
    {
        return [];
    }

    const refs = new Set<string>();
    collectStatRefs(ast, refs);
    return [ ...refs ];
}

//----------------------------------------------------------------------------------------------------------------------
