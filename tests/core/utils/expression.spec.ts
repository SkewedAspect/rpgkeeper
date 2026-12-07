//----------------------------------------------------------------------------------------------------------------------
// Tests for the CEL expression engine
//----------------------------------------------------------------------------------------------------------------------

import { expect } from 'chai';

import {
    checkExpression,
    evaluateExpression,
    extractStatRefs,
    safeEvaluate,
} from '../../../src/core/src/utils/expression.ts';

//----------------------------------------------------------------------------------------------------------------------
// Arithmetic & the double<->int cross-type overloads
//----------------------------------------------------------------------------------------------------------------------

describe('evaluateExpression — arithmetic', () =>
{
    it('mixes a stat (double) with a bare int literal', () =>
    {
        expect(evaluateExpression('stats.strength - 10', { strength: 7 })).to.equal(-3);
    });

    it('adds two stats', () =>
    {
        expect(evaluateExpression('stats.x + stats.y', { x: 2, y: 3 })).to.equal(5);
    });

    it('returns a plain JS number, never a BigInt', () =>
    {
        expect(typeof evaluateExpression('stats.x + stats.y', { x: 2, y: 3 })).to.equal('number');
    });

    it('divides as floating point, not integer division', () =>
    {
        expect(evaluateExpression('stats.x / 2', { x: 7 })).to.equal(3.5);
    });

    it('supports modulo', () =>
    {
        expect(evaluateExpression('stats.x % 3', { x: 7 })).to.equal(1);
    });
});

//----------------------------------------------------------------------------------------------------------------------
// The D&D ability modifier — the canonical floor-of-float case
//----------------------------------------------------------------------------------------------------------------------

describe('evaluateExpression — floor((score - 10) / 2)', () =>
{
    const modifier = (score : number) : unknown => evaluateExpression('floor((stats.score - 10) / 2)', { score });

    it('is 0 at 10', () => expect(modifier(10)).to.equal(0));
    it('is +2 at 15', () => expect(modifier(15)).to.equal(2));
    it('is +4 at 18', () => expect(modifier(18)).to.equal(4));

    // The reason we cannot use CEL int division: it truncates toward zero, so odd sub-10 scores would be wrong.
    it('is -2 at 7 (floor, not truncation)', () => expect(modifier(7)).to.equal(-2));
    it('is -1 at 9', () => expect(modifier(9)).to.equal(-1));
    it('is -1 at 8', () => expect(modifier(8)).to.equal(-1));
});

//----------------------------------------------------------------------------------------------------------------------
// Math helpers
//----------------------------------------------------------------------------------------------------------------------

describe('evaluateExpression — math helpers', () =>
{
    it('ceil rounds up', () => expect(evaluateExpression('ceil(stats.x / 2)', { x: 7 })).to.equal(4));
    it('round rounds half up', () => expect(evaluateExpression('round(stats.x / 2)', { x: 7 })).to.equal(4));
    it('abs of a negative', () => expect(evaluateExpression('abs(stats.x)', { x: -4 })).to.equal(4));
    it('min of two', () => expect(evaluateExpression('min(stats.x, stats.y)', { x: 3, y: 5 })).to.equal(3));
    it('max of two', () => expect(evaluateExpression('max(stats.x, stats.y)', { x: 3, y: 5 })).to.equal(5));
    it('clamp above the ceiling', () => expect(evaluateExpression('clamp(stats.x, 0, 10)', { x: 12 })).to.equal(10));
    it('clamp below the floor', () => expect(evaluateExpression('clamp(stats.x, 0, 10)', { x: -3 })).to.equal(0));
    it('clamp within range', () => expect(evaluateExpression('clamp(stats.x, 0, 10)', { x: 5 })).to.equal(5));
});

//----------------------------------------------------------------------------------------------------------------------
// Comparisons, ternary, and BigInt coercion
//----------------------------------------------------------------------------------------------------------------------

describe('evaluateExpression — comparisons & coercion', () =>
{
    it('compares a stat (double) to an int literal', () =>
    {
        expect(evaluateExpression('stats.hp > 0', { hp: 5 })).to.equal(true);
        expect(evaluateExpression('stats.hp > 0', { hp: 0 })).to.equal(false);
    });

    it('coerces an int-typed ternary result to a JS number', () =>
    {
        const result = evaluateExpression('stats.hp > 0 ? 1 : 0', { hp: 5 });
        expect(result).to.equal(1);
        expect(typeof result).to.equal('number');
    });
});

//----------------------------------------------------------------------------------------------------------------------
// safeEvaluate — errors become values, not exceptions
//----------------------------------------------------------------------------------------------------------------------

describe('safeEvaluate', () =>
{
    it('returns the value on success', () =>
    {
        expect(safeEvaluate('stats.x + stats.y', { x: 2, y: 3 })).to.deep.equal({ value: 5 });
    });

    it('returns an error string on a syntax error, without throwing', () =>
    {
        const result = safeEvaluate('stats.x +', { x: 1 });
        expect(result.value).to.equal(undefined);
        expect(result.error).to.be.a('string');
    });

    it('returns an error for a reference to a missing stat', () =>
    {
        const result = safeEvaluate('stats.missing + 1', { x: 1 });
        expect(result.error).to.be.a('string');
    });
});

//----------------------------------------------------------------------------------------------------------------------
// checkExpression — authoring-time validation
//----------------------------------------------------------------------------------------------------------------------

describe('checkExpression', () =>
{
    it('accepts a well-formed expression', () =>
    {
        expect(checkExpression('floor((stats.strength - 10) / 2)').valid).to.equal(true);
    });

    it('rejects a syntax error with a message', () =>
    {
        const result = checkExpression('floor(');
        expect(result.valid).to.equal(false);
        expect(result.error).to.be.a('string');
    });
});

//----------------------------------------------------------------------------------------------------------------------
// extractStatRefs — the dependency graph inputs
//----------------------------------------------------------------------------------------------------------------------

describe('extractStatRefs', () =>
{
    it('extracts a single dot reference', () =>
    {
        expect(extractStatRefs('stats.strength')).to.deep.equal([ 'strength' ]);
    });

    it('extracts references from within a function call', () =>
    {
        expect(extractStatRefs('floor((stats.strength - 10) / 2)')).to.deep.equal([ 'strength' ]);
    });

    it('collects multiple distinct references and dedupes', () =>
    {
        expect(extractStatRefs('stats.x + stats.y * stats.x')).to.have.members([ 'x', 'y' ]);
        expect(extractStatRefs('stats.x + stats.y * stats.x')).to.have.length(2);
    });

    it('treats a nested field access as a reference to the top-level stat', () =>
    {
        expect(extractStatRefs('stats.pool.current + 1')).to.deep.equal([ 'pool' ]);
    });

    it('extracts a bracket/index reference (for non-identifier ids)', () =>
    {
        expect(extractStatRefs('stats["armor-class"] + 1')).to.deep.equal([ 'armor-class' ]);
    });

    it('extracts references from function arguments', () =>
    {
        expect(extractStatRefs('min(stats.x, stats.y)')).to.have.members([ 'x', 'y' ]);
    });

    it('returns an empty array when there are no references', () =>
    {
        expect(extractStatRefs('42 + 1')).to.deep.equal([]);
    });

    it('returns an empty array for an unparseable expression', () =>
    {
        expect(extractStatRefs('stats.x +')).to.deep.equal([]);
    });
});

//----------------------------------------------------------------------------------------------------------------------
