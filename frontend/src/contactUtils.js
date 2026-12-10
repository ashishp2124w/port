export const MAX_NAME_LEN = 120;
export const MAX_EMAIL_LEN = 255;
export const MAX_MESSAGE_LEN = 5000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Validate and normalize contact form fields prior to submission.
 * @param {{ name?: string, email?: string, message?: string }} raw
 * @returns {{ valid: true, payload: { name: string, email: string, message: string } } | { valid: false, error: string }}
 */
export function validateContactForm(raw) {
  const name = typeof raw?.name === 'string' ? raw.name.trim() : '';
  const email = typeof raw?.email === 'string' ? raw.email.trim() : '';
  const message = typeof raw?.message === 'string' ? raw.message.trim() : '';

  if (!name || !email || !message) {
    return { valid: false, error: 'Name, email and message are required.' };
  }
  if (name.length > MAX_NAME_LEN) {
    return { valid: false, error: `Name must be ${MAX_NAME_LEN} characters or fewer.` };
  }
  if (email.length > MAX_EMAIL_LEN || !EMAIL_RE.test(email)) {
    return { valid: false, error: 'Please enter a valid email address.' };
  }
  if (message.length > MAX_MESSAGE_LEN) {
    return { valid: false, error: `Message must be ${MAX_MESSAGE_LEN} characters or fewer.` };
  }
  return { valid: true, payload: { name, email, message } };
}

/**
 * Safely extract a human-readable error message from a failed HTTP response.
 * Handles non-JSON (HTML/plain text) error bodies without throwing SyntaxError.
 * @param {Response} response
 * @returns {Promise<string>}
 */
export async function parseApiError(response) {
  const fallback = `Request failed (${response.status})`;
  try {
    const text = await response.text();
    if (!text) return fallback;
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === 'object') {
        return parsed.error || parsed.message || fallback;
      }
    } catch {
      return fallback;
    }
    return fallback;
  } catch {
    return fallback;
  }
}
