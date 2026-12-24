import { createHash } from "node:crypto";
import type { RequestHandler } from "express";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import type { SwaggerOAuthConfig } from "./env.config.js";
import { swaggerSpec } from "./swagger.js";

/** Relative to the page (<API>/api-docs/), so "Try it out" keeps any path prefix the gateway adds. */
const swaggerUiSpec = { ...swaggerSpec, servers: [{ url: ".." }] };

/** The one inline `style="…"` in swagger-ui-express's page, which hides its icon sprite. */
const SPRITE_STYLE = 'style="position:absolute;width:0;height:0"';

/** CSP source for each inline `<style>` block: only these exact blocks may apply. */
const inlineStyleHashes = (html: string): string[] =>
  [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(
    ([, css]) => `'sha256-${createHash("sha256").update(css!).digest("base64")}'`,
  );

/**
 * Swagger UI under a Content-Security-Policy without 'unsafe-inline' or 'unsafe-eval'. Its scripts
 * are all files; its two inline style blocks are allowed by hash.
 */
export const swaggerUiHandlers = (oauth: SwaggerOAuthConfig | undefined): RequestHandler[] => {
  // Also prepares swagger-ui-init.js, which swaggerUi.serve sends.
  const html = swaggerUi
    .generateHTML(swaggerUiSpec, {
      customSiteTitle: "Cargill FRP API Docs",
      swaggerOptions: {
        persistAuthorization: true,
        // The badge would send this API's address to validator.swagger.io.
        validatorUrl: null,
        ...(oauth && {
          // Public client: PKCE, no secret. Redirect: <API>/api-docs/oauth2-redirect.html
          oauth: {
            clientId: oauth.clientId,
            scopes: [oauth.scope],
            usePkceWithAuthorizationCodeGrant: true,
          },
        }),
      },
    })
    .replace(SPRITE_STYLE, 'width="0" height="0"');

  const contentSecurityPolicy = helmet.contentSecurityPolicy({
    useDefaults: false,
    directives: {
      defaultSrc: ["'none'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", ...inlineStyleHashes(html)],
      imgSrc: ["'self'", "data:"],
      connectSrc: ["'self'", ...(oauth ? [new URL(oauth.tokenUrl).origin] : [])],
      baseUri: ["'none'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
    },
  });

  return [
    contentSecurityPolicy,
    ...swaggerUi.serve,
    (_req, res) => {
      res.type("html").send(html);
    },
  ];
};
