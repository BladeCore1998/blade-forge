# Codec Workbench

Blade Core's first in-site experiment unit. It performs common text encoding, decoding, and format conversion locally in the browser without uploading user input.

## Language

**Codec Workbench**:
The first in-site micro-tool. It provides Base64, URL, and Unicode encoding or decoding, plus JSON formatting or minification.
_Avoid_: Online decryption service, general developer toolbox

**Dual-pane live workbench**:
The interaction model for the Codec Workbench. Input and output remain side by side; conversion type and direction are controlled centrally; copy, clear, and swap use icon actions.
_Avoid_: Submission form, multi-card tool collection

**Valid result**:
The output from the most recent successful conversion. When current input is invalid, it remains visible alongside a diagnostic error.
_Avoid_: Blank error state, silent failure

**Ephemeral session**:
The tool's data boundary. Input, valid result, and error state exist only in current page memory and are cleared on refresh; the first release stores no history.
_Avoid_: Local history, cross-session retention

**Unicode escape conversion**:
The Unicode mode converts ordinary text to and from `\uXXXX` escape sequences for JSON, API, and source-code work. Character-set transcoding such as UTF-8 or GBK is outside the launch scope.
_Avoid_: Character-set conversion, ambiguous Unicode tool

**URL component conversion**:
The URL mode uses browser-standard component encoding and decoding. It preserves the meaningful structure of a full URL where possible, converts only necessary text or parameter characters, and reports invalid escape sequences explicitly.
_Avoid_: Blind full-string escaping, silent malformed-sequence repair
