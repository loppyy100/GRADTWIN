# PDF.js

The included worker comes from Mozilla PDF.js 6.4.299, build d0991a0d5, packaged with the local VS Code PDF preview extension. The worker is unmodified. See LICENSE for Apache 2.0 terms, and cmaps/LICENSE for Adobe’s CMap terms. Upstream source is at https://github.com/mozilla/pdf.js.

The GradTwin build appends a local extraction adapter from src/pdf-reader.js in a separate browser worker, then compresses it into the HTML. The adapter uses the local document manager in this pinned version. Check the extraction test before updating it.
