import type { UserProfile, UserSummary } from '../types';

export const SESSION_COOKIE_NAME = 'sessionToken';

export function toUserSummary(user: UserProfile): UserSummary {
  return {
    id: user.id,
    name: user.name,
    headline: user.headline,
    photoUrl: user.photoUrl,
  };
}
