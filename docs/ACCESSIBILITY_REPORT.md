# Accessibility verification

Local production build inspected in headless Microsoft Edge at 390 × 900 and 1440 × 900. Home, Studio, Learn, Research, About, Product and Use Cases returned HTTP 200 without horizontal overflow. No browser page errors were observed. Studio transcript typing, spacing, deletion, clearing and undo passed in a 390 × 844 viewport.

Home, Studio and Learn each expose one main landmark and no buttons without visible text or an accessible name in the tested DOM. Source includes skip navigation and reduced-motion handling. This is a focused automated inspection. Screen reader reading order, contrast across every state, keyboard navigation across every lesson and physical mobile camera interaction remain for manual verification.

Raw evidence appears in browser-results.json and performance-accessibility.json. Screenshots show desktop simulator and mobile transcript states.
