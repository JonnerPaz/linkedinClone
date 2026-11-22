import { defineMiddleware } from 'astro:middleware';
import { getSessionUser } from './lib/server/session';

export const onRequest = defineMiddleware(async (context, next) => {
  context.locals.user = await getSessionUser(context.cookies);
  return next();
});
