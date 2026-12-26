// Without this check, a client could send ANY string as imageUrl and have
// it rendered as an image in every member's chat client - including a
// tracking pixel, a link to unrelated/malicious content, or a URL designed
// to look like a Cloudinary link but isn't. We only trust URLs that are
// actually hosted on our own configured Cloudinary cloud.
function isCloudinaryUrl(url) {
  if (typeof url !== 'string') return false;
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  if (!cloudName) return false;

  try {
    const parsed = new URL(url);
    const validHost =
      parsed.hostname === 'res.cloudinary.com' || parsed.hostname.endsWith('.cloudinary.com');
    const validPath = parsed.pathname.startsWith(`/${cloudName}/`);
    return parsed.protocol === 'https:' && validHost && validPath;
  } catch {
    return false; // not even a parseable URL
  }
}

module.exports = isCloudinaryUrl;