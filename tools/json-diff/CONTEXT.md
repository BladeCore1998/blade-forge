# JSON Diff Inspector

Blade Core's second in-site experiment unit. It lets developers inspect and compare JSON locally in the browser for API integration and business-data troubleshooting.

## Language

**JSON Diff Inspector**:
An in-site micro-tool that compares two JSON documents and exposes structural differences and syntax issues without uploading either input.
_Avoid_: Online JSON storage, generic text comparison tool

**Structured difference tree**:
The inspector's comparison view. Formatted JSON appears side by side, with additions, removals, and modifications marked at their structural paths and summarized above the view.
_Avoid_: Plain line diff, difference-field list only

**Index-based array comparison**:
The launch comparison rule for arrays. Element `n` on the left is compared with element `n` on the right; additions, removals, and changes remain visible without inferring a business key or treating arrays as unordered sets.
_Avoid_: Automatic ID matching, unordered-set matching

**Independent input validation**:
The left and right JSON inputs are parsed independently. Each invalid side reports its own parse location; comparison runs only when both inputs are valid, while the last valid difference summary remains available during a correction.
_Avoid_: All-or-nothing validation, blank result on input error

**Difference summary**:
The inspector reports separate addition, removal, and modification counts above the comparison. Selecting a category moves focus to its first corresponding difference in the structured view.
_Avoid_: Undifferentiated total count, summary without navigation
