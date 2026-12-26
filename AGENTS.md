# Blind Crest

A playable Three.js motorcycle road racing simulator.
The visual benchmark is real helmet-camera racing footage.

## Communication

- Keep responses short and direct. Explain decisions only when asked.
- Be honest about limitations, uncertainty and quality gaps.
- Challenge assumptions when the evidence warrants it.

## Engineering

- Use the simplest implementation that fully achieves the requested result.
- Avoid unnecessary abstractions, dependencies and speculative features.
- Avoid accumulating technical debt and location-specific workarounds.
- Stay within the requested scope. Make implementation decisions independently.
- Prefer solving root causes over applying workarounds.
- Preserve existing functionality and visual quality.
- This repository is public. Keep private details and working notes out of tracked files.

## Realism

- Visual fidelity, physical credibility and natural movement are the highest priorities.
- Use real-world references to guide geometry, scale, materials, lighting and motion.
- Every movement must have a believable physical cause.
- Rider, motorcycle, suspension and camera movements must respond coherently to each other.
- Keep physics and animation independent of frame rate.
- Maintain consistent quality across the entire environment.

## Performance

- Preserve native resolution and perceived visual quality.
- Prioritize stable frame times and responsive controls.
- Optimize based on measured bottlenecks and visual impact.

## Verification and Iteration

- Use the integrated browser to inspect and test the actual experience.
- Test at a 1920×1080 render resolution by default. Stress-test at native full-screen resolution after major rendering or performance changes.
- Complement automated testing with manual riding.
- Evaluate visual quality both in motion and in individual frames.
- Validate realism against available real-world references. Identify and correct meaningful discrepancies.
- Fix discrepancies, test again and repeat until the requested quality is achieved.
- If an approach fails, investigate and try another within scope.
- Verify that changes introduce no regressions before declaring completion.
- If genuinely blocked, report the specific blocker and remaining work.
