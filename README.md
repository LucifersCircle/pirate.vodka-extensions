# Pirate Vodka Extensions

Paperback 0.9 extensions maintained by Lucifers Circle.

## Installation

Add the repository from [read.pirate.vodka](https://read.pirate.vodka), then install the extensions you want in Paperback.

## Available Extensions

| Extension                      | Website                                    | Language |
| ------------------------------ | ------------------------------------------ | -------- |
| [Hijala](src/Hijala)           | [en-hijala.com](https://en-hijala.com)     | English  |
| [Kagane](src/Kagane)           | [kagane.moe](https://kagane.moe)           | English  |
| [MangaStash](src/MangaStash)   | [mangastash.org](https://mangastash.org)   | English  |
| [Mangasushi](src/MangaSushi)   | [mangasushi.org](https://mangasushi.org)   | English  |
| [ManhwaNex](src/ManhwaNex)     | [manhwanex.com](https://manhwanex.com)     | English  |
| [Marumaru](src/Marumaru)       | Korean manga                               | Korean   |
| [Noveli](src/Noveli)           | [noveli.to](https://noveli.to)             | English  |
| [VortexScans](src/VortexScans) | [vortexscans.org](https://vortexscans.org) | English  |

## Development

Requires [Node.js](https://nodejs.org) v24 or later.

```sh
npm install
npm run conformance        # Types, linting, and formatting
npm test -- EXTENSION_NAME # Default Paperback tests
npm run serve              # Try the extensions in the app
```

Code follows the [Inkdex Contributing Guidelines](https://github.com/inkdex/extensions/blob/master/.github/CONTRIBUTING.md).
