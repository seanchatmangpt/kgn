/**
 * Content URI utilities
 */

const CONTENT_URI_REGEX = /^(blake3-256|sha256|blake2b-256):([a-f0-9]{64})$/;

export function parseContentURI(uri) {
  if (!uri || typeof uri !== 'string') {
    throw new Error('URI must be a non-empty string');
  }

  const match = uri.match(CONTENT_URI_REGEX);

  if (!match) {
    throw new Error(`Invalid content URI format: ${uri}`);
  }

  const [, algorithm, digest] = match;

  return {
    algorithm,
    digest,
    uri
  };
}

export function createContentURI(algorithm, digest) {
  if (!['blake3-256', 'sha256', 'blake2b-256'].includes(algorithm)) {
    throw new Error(`Unsupported algorithm: ${algorithm}`);
  }

  if (!/^[a-f0-9]{64}$/.test(digest)) {
    throw new Error(`Invalid digest format: ${digest}`);
  }

  return `${algorithm}:${digest}`;
}

export function isContentURI(uri) {
  return CONTENT_URI_REGEX.test(uri);
}