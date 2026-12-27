ALWAYS read the [Inkdex Contributing Guidelines] in full before planning, writing,
or changing any code, and follow them exactly. They are the most important source
on how to structure, write, and test extensions. When existing code contradicts
them, follow the guidelines, not the existing code. If you cannot access them, STOP
and tell the user instead of guessing.

ALWAYS abide by the [Inkdex AI Tool Use Policy], with one exception: this is a
personal repository that does not contribute to Inkdex, so agents may write commit
messages, pull requests, and issues for this repository when the user asks.

NEVER list any agent, model, or tool (AI-powered or otherwise) as a co-author in a
commit message.

NEVER open or draft pull requests, issues, comments, or reviews for any [Inkdex]
repository, including the `upstream` remote.

Tests use the default Paperback suite. NEVER edit `src/tests/suite.ts`, add custom
test harnesses, or commit generated test reports.

[Inkdex Contributing Guidelines]: https://raw.githubusercontent.com/inkdex/extensions/master/.github/CONTRIBUTING.md
[Inkdex AI Tool Use Policy]: https://raw.githubusercontent.com/inkdex/.github/master/AI_TOOL_POLICY.md
[Inkdex]: https://github.com/inkdex
