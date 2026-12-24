import { Environment } from '@abp/ng.core';

/**
 * Local-development defaults: the app is served on the port the BookStore stack expects (3050) and the API is the
 * BookStore stack on its default compose port (3051). Nothing here is a secret. In a deployed build (environment.prod.ts)
 * the real addresses come at runtime from /dynamic-env.json (remoteEnv), which the Docker image renders from environment variables:
 * see docker/40-dynamic-env.sh.
 */
const baseUrl = window.location.origin;
const apiUrl = 'http://localhost:3051';

export const environment = {
  production: false,
  application: {
    baseUrl,
    name: 'BookStore',
  },
  oAuthConfig: {
    issuer: `${apiUrl}/`,
    redirectUri: baseUrl,
    clientId: 'BookStore_App',
    responseType: 'code',
    scope: 'offline_access BookStore',
    requireHttps: false,
  },
  apis: {
    default: {
      url: apiUrl,
      rootNamespace: 'Acme.BookStore',
    },
    AbpAccountPublic: {
      url: `${apiUrl}/`,
      rootNamespace: 'AbpAccountPublic',
    },
  },
} as Environment;
