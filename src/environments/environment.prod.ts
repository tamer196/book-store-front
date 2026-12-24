import { Environment } from '@abp/ng.core';

/**
 * Production build. No address is baked in: the placeholders below are replaced at start-up by the values in
 * /dynamic-env.json (remoteEnv), rendered by the Docker image from APP_URL, API_URL, AUTH_ISSUER and AUTH_CLIENT_ID.
 * If the file is missing the app fails visibly instead of calling a wrong server.
 */
const unset = 'https://configuration-missing.invalid';

export const environment = {
  production: true,
  application: {
    baseUrl: unset,
    name: 'BookStore',
  },
  oAuthConfig: {
    issuer: `${unset}/`,
    redirectUri: unset,
    clientId: 'BookStore_App',
    responseType: 'code',
    scope: 'offline_access BookStore',
  },
  apis: {
    default: {
      url: unset,
      rootNamespace: 'Acme.BookStore',
    },
    AbpAccountPublic: {
      url: `${unset}/`,
      rootNamespace: 'AbpAccountPublic',
    },
  },
  remoteEnv: {
    url: '/dynamic-env.json',
    mergeStrategy: 'deepmerge',
  },
} as Environment;
