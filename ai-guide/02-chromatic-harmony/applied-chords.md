---
title: Applied Chords (Secondary Dominants)
category: chromatic-harmony
tags: [secondary-dominant, tonicization, chromaticism, V-of]
related: [modal-mixture, modulation, jazz-harmony, chromatic-sequences, neo-riemannian-and-mediants, common-tone-chords]
difficulty: intermediate
examples: [02-d7-of-v, 02-applied-chord-bass-line]
---

# Applied Chords (Secondary Dominants)

## Summary

Applied chords temporarily emphasize non-tonic diatonic chords by borrowing dominant-function harmony from their key, without establishing a new tonic through cadence.

## Core Concept

- **Applied chord** = dominant of a diatonic chord (V/x or vii°/x)
- **Tonicization** = momentary emphasis without modulation
- **No cadence** in the borrowed key = still in home key

### Two Invariants

Applied chords always satisfy two conditions:

1. **Dominant in borrowed key**: Functions as V or vii° in the target chord's key
2. **Altered function in home key**: Is a chromatic alteration of the function that *logically precedes* the target's function

### Function Alteration Rule

| Applied Chord | → | Target Function |
|:-------------:|:-:|:---------------:|
| altered T | → | S |
| altered S | → | D |
| altered D | → | T |

**Example:** V/V in C major (D7 chord):
- In key of V (G major): Functions as V
- In home key (C): Altered subdominant (raised fa → fi)
- Progression: altered S → D is correct (S precedes D)

This explains why applied chords maintain tonal coherence despite chromaticism—they fulfill the same functional role as their diatonic counterparts.

## Applied Chord Types

### Applied Dominant (V/x)

| Target | Applied V | Applied V7 | Chromatic Alteration |
|--------|-----------|------------|---------------------|
| V | V/V | V7/V | fa → fi |
| IV | V/IV | V7/IV | do → di (rare) |
| ii | V/ii | V7/ii | do → di |
| vi | V/vi | V7/vi | sol → si |
| iii | V/iii | V7/iii | re → ri, fa → fi |

### Applied Leading-Tone (vii°/x)

| Target | Applied vii° | Applied vii°7 |
|--------|--------------|---------------|
| V | vii°/V | vii°7/V |
| IV | vii°/IV | vii°7/IV |
| ii | vii°/ii | vii°7/ii |
| vi | vii°/vi | vii°7/vi |

## Scale Degree Tendencies

Each applied chord has characteristic chromatic scale degrees:

| Applied to | Scale Degrees in V/x |
|------------|---------------------|
| V | fi, la, do, (re), (me) |
| IV | mi, sol, (te), do, (ra) |
| ii | di, mi, sol, (la), (te) |
| vi | si, ti, re, (mi), (fa) |
| iii | ri, fi, la, (ti), (do) |

## Voice-Leading Rules

### Resolution Requirements

1. **Raised tone** (fi, di, ri, si) = temporary leading tone → resolves UP by step
2. **Seventh** of V7/x → resolves DOWN by step
3. **Diminished fifth** of vii°/x → resolves inward

### Functional Dissonance

In applied chords, judge dissonances relative to the TARGET key:
- The 7th of V7/x is *fa* of the target key → must resolve down
- The raised tone is *ti* of the target key → must resolve up

## Common Progressions

### With V/V

```
I - V/V - V - I        (T - [S] - D - T)
I - IV - V/V - V - I   (T - S - [S] - D - T)
```

### With V/ii

```
I - V/ii - ii - V - I  (T - [T] - S - D - T)
```

### With V/vi

```
I - V/vi - vi - IV - V - I  (T - [D] - T - S - D - T)
```

## Compositional Application

### When to Use Applied Chords

1. **Strengthen arrival** on important non-tonic harmony
2. **Add chromatic color** without modulating
3. **Create forward momentum** through raised leading tones
4. **Prolong subdominant function** (V/V before V)

### Frequency Guidelines

| Target | Frequency | Context |
|--------|-----------|---------|
| V | Very common | Pre-dominant intensification |
| ii | Common | Strengthens S function |
| vi | Common | Deceptive motion preparation |
| IV | Less common | Plagal contexts |
| iii | Rare | Usually in sequences |

## Functional Bass Notation

Applied chords use a **two-layer** notation system:

### Layer Structure

```
Layer 1 (top):    [S+4]     ← Function in HOME key (brackets = chromatic)
Layer 2 (bottom):  D7/V     ← Function in BORROWED key (slash = "in key of")
```

### Two-Layer Examples

| Chord | Layer 1 (Home Key) | Layer 2 (Borrowed Key) | Explanation |
|-------|-------------------|------------------------|-------------|
| V/V | [S+4] | D5/V | Altered S in C; D5 in G |
| V7/V | [S+4] | D7/V | Altered S in C; D7 in G |
| V/ii | [T+1] | D5/ii | Altered T in C; D5 in Dm |
| V7/ii | [T+1] | D7/ii | Altered T in C; D7 in Dm |
| vii°/V | [S+4] | D7/V | Altered S in C; D7 in G |
| V/vi | [D+5] | D5/vi | Altered D in C; D5 in Am |

### Reading the Notation

**Layer 1** shows home-key function:
- Square brackets `[ ]` indicate chromatic alteration
- `+` or `-` shows raised/lowered bass scale degree
- Number shows bass scale degree

**Layer 2** shows borrowed-key function:
- Letter before slash = function (D, S, T)
- Number = figured bass
- Roman numeral after slash = temporary tonic

### Functional Dissonance Rule

Use **Layer 2** to determine functional dissonances:

**Example:** D7/V in C major contains D-F#-A-C
- In home key (C): *re-fi-la-do*
- In borrowed key (G): *sol-ti-re-fa*
- The C (*fa* in G) is the functional dissonance → resolves down
- The F# (*ti* in G) is the leading tone → resolves up

## Constraints

1. **Applied chords must resolve to target** (V/V → V, not V/V → vi)
2. **Target must be major or minor triad** (no V/vii°)
3. **Raised tones resolve UP**
4. **Still functions within home key** (altered S, D, or T)

## Score Examples

Transcribed in lilylet (see the [primer](../examples/lilylet-primer.md)); each example says what to look for, bar by bar.

| Example | What it shows |
|---------|---------------|
| [D7/V: [S+4] D5 T1](../examples/02-chromatic-harmony/d7-of-v.md) | the page's F♯dim–G–C example with two-layer functional bass |
| [Applied chords in a bass line](../examples/02-chromatic-harmony/applied-chord-bass-line.md) | chromatic rising bass: D7/II, D7/III, D5/V |

## Related Topics

- [Modal Mixture](modal-mixture.md) - Borrowing from parallel mode
- [Modulation](modulation.md) - When tonicization becomes key change
- [Voice-Leading Rules](../01-harmonic-functions/voice-leading-rules.md) - Tendency tones; raised vs. lowered spelling
- [Common-Tone Chords](common-tone-chords.md) - When a °7 shares a tone with its resolution, it is CT°7, not vii°7/x
- [Jazz Harmony](../09-jazz/jazz-harmony.md)
- [Chromatic Sequences](chromatic-sequences.md)
- [Neo-Riemannian Transformations and Mediants](neo-riemannian-and-mediants.md)
