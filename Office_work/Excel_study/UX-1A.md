# Excel Study UX refresh — UX-1A

## Scope

The agreed hybrid direction is learning-first while studying and Excel-first during practice.
Section 2 (Essential formulas) is the first pilot. UX-1A introduces opt-in visual
tokens in the existing curriculum stylesheet and activates them only on that
lesson. This is a visual baseline, not the workspace redesign.

- Preserve the existing markup, order, anchors, IDs, accessible names and controls.
- Use the existing local system font stack, Excel greens, neutral canvas, readable
  headings, restrained panel spacing, consistent buttons and keyboard focus.
- Do not modify worksheet logic, ribbon, quiz grading, workbook generation,
  downloads, storage, authorization, account isolation, offline packs or data.
- Other sections and the separate assigned-learning shell remain unchanged.

## Verification

The new browser spec checks pilot scoping, phone/tablet/desktop viewport fit,
touch target minimums, keyboard focus, existing independent assessment and
workbook download entry points. Existing CI remains the regression gate.
Viewport emulation is not physical device acceptance. No claims about native
Excel behavior, permanent progress, G0 readiness or hosted activation are made.

## Next

UX-1B (homepage and curriculum navigation) requires its own bounded PR after
review. Workspace navigation, study layout, ribbon, worksheet focus mode,
practice redesign, workbook library and progress redesign are deferred to
their separately reviewed UX phases. All previously deferred curriculum,
physical-device acceptance, records and central learning work remain separate.
