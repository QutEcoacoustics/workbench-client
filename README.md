# Workbench Client

The Angular client for an acoustic workbench application.

[![Build, Test, and Publish](https://github.com/QutEcoacoustics/workbench-client/workflows/Build,%20Test,%20and%20Publish/badge.svg)](https://github.com/QutEcoacoustics/workbench-client/actions)
[![DOI](https://zenodo.org/badge/195738695.svg)](https://zenodo.org/badge/latestdoi/195738695)
[![Docker Image Version (latest semver)](https://img.shields.io/docker/v/qutecoacoustics/workbench-client)](https://hub.docker.com/repository/docker/qutecoacoustics/workbench-client)

## Install instructions

### Requirements

Generally we try to stick to the Latest Stable Release (LSR) for all requirements and dependencies.

- Node LSR
- NPM LSR
- Chrome LSR
- Firefox LSR
- Edge (Chromium) LSR

### Installation

To install project dependencies run:

```bash
npm install
```

## To develop

Normal development

```bash
npm start
```

Then open a web browser to `https://development.ecosounds.org:4200`.

Server side rendering

```bash
npm run serve:ssr
```

Then open a web browser to `http://localhost:4000`.

### The old baw-client

This is a hybrid SPA where we still load in a few pages from the old baw-client.
You'll need to have a copy of the baw-client in the assets folder to have these pages work.

You'll also need a copy for all the tests to pass.

You can copy a build from a recent [github actions run](https://github.com/QutEcoacoustics/workbench-client/actions/runs/2)
where we build the baw-client as an artifact.

Then copy it to `./src/assets/old-client`.

### Environment

This website can be customised through the environment file located at `./src/assets/environment.json` (note: look at the docker section for deploying environment files). Here is a list of settings and some example values:

| Parameter                | Description                                                                                                                                | Example Value                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| `endpoints.environment`  | The environment for this instance. Currently used only for informational purposes.                                                         | `development`<br>`staging`<br>`production`                                             |
| `endpoints.apiRoot`      | Any API requests made from the app will use this value for its base and append routes to it                                                | `https://ecosounds.org`<br>`https://ecosounds.org:3000`<br>`https://ecosounds.org/api` |
| `endpoints.clientOrigin` | This is the [origin](https://html.spec.whatwg.org/multipage/origin.html#concept-origin) of where the website will be hosted                | `https://ecosounds.org`<br>`https://ecosounds.org:3000`                                |
| `endpoints.clientDir`    | This is the directory on the `clientOrigin` which the website is hosted                                                                    | `/website`<br>`/web/angular`                                                           |
| `endpoints.docsRoot`     | Docs website root URL (required, no trailing `/`)                                                                                          | `https://docs.ecosounds.org`                                                           |
| `keys.googleMaps`        | Google maps API key                                                                                                                        | Check googles official setup guide                                                     |
| `keys.googleAnalytics`   | Google analytics domain and tracking ID                                                                                                    | Check googles official setup guide                                                     |
| `settings.brand.short`   | This changes the logo branding of the website                                                                                              | `Ecosounds`                                                                            |
| `settings.brand.long`    | This changes the full length name of the website                                                                                           | `Ecosounds - Acoustic Workbench`                                                       |
| `settings.links`         | This is a list of external links used throughout the website. Check the template for the list of modifiable links                          |
| `settings.customMenu`    | This is a list of custom menu items which changes the contents of the header with instance specific links. Check the template for examples |

To use the embedded Google Maps in both development and production, it is required that the `keys.googleMaps` property is set.
If you have not set this value the embedded maps will not work, and an error will be thrown in the console with the message "Google Maps JavaScript API error: InvalidKeyMapError".

#### Authentication callbacks

To return users to a third-party site after successful login or registration, set
`settings.authRedirectDomains` in `src/assets/environment.json`, for example
`["caller.example", "*.trusted.example"]`. The default empty (or omitted) list
disables external authentication redirects. Entries are domain names, not URLs;
`*.trusted.example` matches subdomains at any depth, but not `trusted.example`
itself. Only absolute HTTPS callback URLs without embedded credentials are accepted.

Link to `/security/login?redirect=<URL-encoded callback URL>` or
`/security/register?redirect=<URL-encoded callback URL>`. After authentication,
the callback receives the session token as the `user_token` query parameter;
existing query parameters and the fragment are preserved.

Only allow domains you trust with full access to users' accounts. Tokens in URLs
can appear in browser history, server logs, and referrers. Caller sites should
consume the token and promptly remove it from the URL, avoid logging it, and set
a restrictive referrer policy. This is a temporary integration, not an OIDC flow.

### Testing

#### Unit tests

This project has a number of options when it comes to testing. For development we utilize the chrome browser for testing, however the application should support the following browsers: Chrome, Firefox, Edge. When attempting to test a specific file/component/service, either use the Test Explorer plugin for VSCode, or modify the `src/test.ts` file so that its regex will find the file you wish to test.

Development Testing:

```bash
npm test
```

Chrome Browser Testing:

```bash
npm run test:chrome
```

Firefox Browser Testing:

```bash
npm run test:firefox
```

Edge (Chromium Based) Browser Testing:

```bash
npm run test:edge
```

All Supported Browsers Testing:

```bash
npm run test:all
```

#### Code Coverage

On the completion of the unit tests, the system will automatically generate a code coverage report. You can view the report here: `./coverage/workbench-client/index.html`

## To build

To build the application:

```bash
npm run build
```

Move the generated files from the `/dist` directory to the required location.

## Build Statistics

When adding a library to the repository, you may wish to view its cost on the system. You can view the build size using the following command:

```bash
npm run stats
```

This will allow you to compare the bundle size impacts before and after the update by switching between checked out commits/branches.

## Common Problems

Check our Wiki pages for help with common problems and using systems custom to our application.

### Vega SSR workaround

The app uses a targeted workaround so Vega charts are only loaded in the browser, while SSR avoids resolving Vega's Node canvas entrypoint.

Why this exists:

- `vega-canvas` includes top-level await in its Node build.
- Angular's SSR build graph can traverse that Node entrypoint and fail during bundling for our target matrix (top level await is not supported in our browser targets and unfortunately those rules apply to SSR builds too)

How this is implemented:

- `package.json` defines a conditional `imports` alias named `#baw/vega-runtime`.
- Browser builds resolve `src/app/components/shared/chart/vega-runtime.browser.ts`.
- Server/SSR builds resolve `src/app/components/shared/chart/vega-runtime.server.ts`.(which throws an error if imported).
- `ChartComponent` imports only `#baw/vega-runtime`, not `vega-embed` directly and guards against SSR execution before calling `loadBrowserVega()`.
- `tsconfig.app.json` includes the Vega runtime files in the `files` list so Angular's compiler always includes those modules in the TypeScript program.

Important constraints:

- Do not add a TypeScript `paths` mapping for `#baw/vega-runtime`. That forces one target path for both browser and server builds and breaks conditional resolution.
- Do not import `vega-embed` directly from `chart.component.ts` or any SSR-executed code path.
- Keep the SSR stub in `vega-runtime.server.ts` throwing by design. If this code runs on the server, that indicates a guard failure that should be fixed at the callsite.
- If a new Vega runtime helper file is added, also add it to `tsconfig.app.json` and `tsconfig.spec.json` into `files` so the Angular compiler does not drop it from the program.

If this area is changed, validate with an SSR production build and check for `Top-level await` errors referencing `vega-canvas`.

## Production deploy

Deploying to production can be as simple as copying the release assets to a statically served directory, setting up your routing, and adding an `environment.json` file.

1. Copy and extract a release to a statically served directory like `public`
2. Template your `environment.json` and place it in the `public/workbench-client/assets` directory
3. Ensure whatever routing solution you have can route requests for SPA with a wildcard route, excepting the `assets` folder

Note: this configuration is a fully static SPA and may suffer from slow loading times and poor SEO.

### Docker

Server side rendering allows a server to render the first page and send it to the browser while the rest of the application bundle downloads. To make this work you need to run our docker container which contains the web server. The docker repository for this website can be found here: <https://hub.docker.com/repository/docker/qutecoacoustics/workbench-client>

#### Using a pre-built container

1. Template your `environment.json` file, and example can be found at `./src/assets/environment.json`
2. Run the following command (substituting in the path to your templated config file):

   ```bash
   docker pull qutecoacoustics/workbench-client:latest
   docker run -p 4000:4000 -v "$(pwd)/environment.json:/environment.json" qutecoacoustics/workbench-client:latest
   ```

3. Done!

#### Build container locally

To build the container locally for testing:

```bash
docker build -t qutecoacoustics/workbench-client .
docker run -p 4000:4000 -v "$(pwd)/environment.json:/environment.json" qutecoacoustics/workbench-client
```

#### Debugging the container

```bash
docker run -p 4000:4000 -v "$(pwd)/environment.json:/environment.json" -e DEBUG=express:* qutecoacoustics/workbench-client
```

## Licence

Apache License, Version 2.0

## Acknowledgements

This work has been supported through several grants.

The most recent of which is the ARDC Platforms project. This project is currently sponsored by the Open Ecoacoustics
ARDC Platforms project. See [doi.org/10.47486/PL050](https://doi.org/10.47486/PL050) for more details.

[![The Open Ecoacoustics Logo](./src/assets/images/logos/OpenEcoAcoustics_horizontal_rgb.jpg)](https://openecoacoustics.org/)
