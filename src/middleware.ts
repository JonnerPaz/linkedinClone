import { defineMiddleware } from 'astro:middleware';
import { getSessionUser } from './lib/server/session';

const PROTECTED_ROUTES = [
  /^\/app\/?$/,
  /^\/perfiles\/editar\/?$/,
  /^\/ofertas\/nueva\/?$/,
  /^\/ofertas\/[^/]+\/editar\/?$/,
  /^\/postulaciones\/?$/,
];

export const onRequest = defineMiddleware(async (context, next) => {
  context.locals.user = await getSessionUser(context.cookies);

  if (
    !context.locals.user &&
    PROTECTED_ROUTES.some((route) => route.test(context.url.pathname))
  ) {
    const nextPath = `${context.url.pathname}${context.url.search}`;
    return context.redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }

  return next();
});
