import { OAuth2Client } from 'google-auth-library';

export interface GoogleProfile {
  sub: string;
  email: string;
  name: string;
}

/** Verify a Google ID token (from Google Identity Services) for our client id. */
export async function verifyGoogleIdToken(credential: string, clientId: string): Promise<GoogleProfile | null> {
  try {
    const client = new OAuth2Client(clientId);
    const ticket = await client.verifyIdToken({ idToken: credential, audience: clientId });
    const payload = ticket.getPayload();
    if (!payload?.email || !payload.sub) return null;
    if (payload.email_verified === false) return null;
    return { sub: payload.sub, email: payload.email, name: payload.name ?? '' };
  } catch {
    return null;
  }
}
