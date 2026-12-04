import { OAuth2Client } from 'google-auth-library';

export class InvalidGoogleIdentityError extends Error {}
export class GoogleVerificationUnavailableError extends Error {}
export class GoogleAuthNotConfiguredError extends Error {}

export async function verifyGoogleIdentityToken(idToken) {
  const clientIds = [
    process.env.GOOGLE_CLIENT_ID,
    ...String(process.env.GOOGLE_CLIENT_IDS || '').split(','),
  ].map((value) => String(value || '').trim()).filter(Boolean);
  const allowedClientIds = [...new Set(clientIds)];
  if (allowedClientIds.length === 0) {
    throw new GoogleAuthNotConfiguredError('Google sign-in is not configured.');
  }
  if (typeof idToken !== 'string' || idToken.length < 20 || idToken.length > 10_000) {
    throw new InvalidGoogleIdentityError('The Google credential is invalid.');
  }

  let payload;
  try {
    const ticket = await new OAuth2Client(allowedClientIds[0]).verifyIdToken({
      idToken,
      audience: allowedClientIds,
    });
    payload = ticket.getPayload();
  } catch (error) {
    if (/fetch|network|timeout|econn/i.test(String(error?.message || ''))) {
      throw new GoogleVerificationUnavailableError('Google identity verification is temporarily unavailable.');
    }
    throw new InvalidGoogleIdentityError('The Google credential could not be verified.');
  }

  if (!payload?.sub || !payload.email || payload.email_verified !== true) {
    throw new InvalidGoogleIdentityError('A verified Google email address is required.');
  }

  return {
    subject: payload.sub,
    email: payload.email.trim().toLowerCase(),
    name: String(payload.name || '').trim(),
  };
}
