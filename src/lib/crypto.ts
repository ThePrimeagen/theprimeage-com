// Cryptographic utilities for secure session management

/**
 * Generate a cryptographically secure random token
 */
export function generateSecureToken(length: number = 32): string {
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  return Array.from(array, (byte) => byte.toString(16).padStart(2, "0")).join(
    ""
  );
}

/**
 * Create HMAC signature for session token
 */
export async function signToken(
  token: string,
  secret: string
): Promise<string> {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(secret);
  const tokenData = encoder.encode(token);

  // Import secret as crypto key
  const key = await crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  // Generate signature
  const signature = await crypto.subtle.sign("HMAC", key, tokenData);

  // Convert to hex string
  return Array.from(new Uint8Array(signature), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
}

/**
 * Verify HMAC signature of session token
 */
export async function verifyToken(
  token: string,
  signature: string,
  secret: string
): Promise<boolean> {
  try {
    const expectedSignature = await signToken(token, secret);
    return signature === expectedSignature;
  } catch {
    return false;
  }
}

/**
 * Create signed session token (token.signature format)
 */
export async function createSignedToken(secret: string): Promise<string> {
  const token = generateSecureToken(32);
  const signature = await signToken(token, secret);
  return `${token}.${signature}`;
}

/**
 * Parse and verify signed session token
 */
export async function verifySignedToken(
  signedToken: string,
  secret: string
): Promise<{ valid: boolean; token?: string }> {
  const parts = signedToken.split(".");
  if (parts.length !== 2) {
    return { valid: false };
  }

  const [token, signature] = parts;
  if (!token || !signature) {
    return { valid: false };
  }

  const valid = await verifyToken(token, signature, secret);
  return valid ? { valid: true, token } : { valid: false };
}
