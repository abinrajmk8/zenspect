# DevTools-Style CSS Rule Editing

## Intent

Make declarations in the Matched CSS Rules view directly editable, with property-aware value suggestions, so edits can be tried in the page while inspecting the cascade.

## Goals and constraints

- Edit any displayed declaration value inline, including vendor-prefixed declarations and custom properties.
- Change the underlying accessible CSS rule, matching DevTools behavior and applying to all elements that match it.
- Keep edits temporary to the current page session, and support reset and copy of the resulting CSS changes.
- Offer suggestions for common values and values already used by the page for the edited property.
- If a declaration belongs to an inaccessible or read-only stylesheet, apply a selected-element inline override and make that fallback visible.
- Preserve selectors, media/supports conditions, declaration priority, and existing state/category/search filters.

## Approaches considered

1. **Edit the matched CSS rule (selected).** Retain the CSSStyleRule and declaration metadata from matching, then update its CSSStyleDeclaration. This behaves most like DevTools and naturally affects all matching elements. When a rule cannot be changed, fall back to an inline override on the selected element.
2. **Always add an inline override.** This is simpler and isolated to the selected element, but diverges from DevTools because it does not edit the displayed rule and does not affect other matches.

## Interaction design

- Clicking a declaration value replaces it with a focused input; Enter or blur commits valid CSS and Escape cancels the current edit.
- A native suggestion list provides property-specific common values plus values collected from the page's accessible styles.
- Invalid values remain in the editor with an error treatment and do not alter page styles.
- Copy Changes and Reset cover both stylesheet rule edits and inline fallbacks. Reset restores each edited declaration and its original priority.

## Non-goals

- Persisting edits to source files or writing changes to the local project.
- Editing selectors or at-rules in this iteration.
- Reconstructing inaccessible cross-origin stylesheet contents.
