# Contributing

```bash
npm test
```

You need Node 22 or later and Chrome. There are no packages to install.

- **The app stays one HTML file** without dependencies, requests or a build step.
- After editing `index.html`, run `npm run seal`. It renews the hashes in the page's security policy; a test fails if you forget.
- **A change to the format** needs a test in `tests/board.test.mjs` and the same words in both read me files.
- **A change to the design** needs new pictures: `npm run pictures`. The size of a dot means how much it needs you. Please do not use it for anything else.
- Text in the page exists in English and Russian. Add to both.
- A commit on `main` reaches the public page by itself once the tests pass.
