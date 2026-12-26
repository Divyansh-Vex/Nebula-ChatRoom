const cloudinary = require('../config/cloudinary');

// GET /api/uploads/signature
//
// The client needs to upload directly to Cloudinary (not through our
// server - that's the whole point of "media offloading") but must never
// see CLOUDINARY_API_SECRET, since anyone who has it could sign their own
// uploads or tamper with existing ones. The fix: our server signs a small
// set of parameters server-side, and hands the client just the signature
// plus the public pieces it needs to complete the upload itself.
async function getUploadSignature(req, res, next) {
  try {
    const timestamp = Math.round(Date.now() / 1000);

    // Scoping uploads into a per-user folder keeps Cloudinary's media
    // library organized and makes it easy to find/delete one user's
    // uploads later if needed (e.g. account deletion).
    const folder = `chat-app/${req.user.id}`;

    // Only parameters included here are part of the signature. The client
    // must send back exactly these values (plus its file) - if it changes
    // folder or timestamp, Cloudinary will reject the upload as tampered.
    const paramsToSign = { timestamp, folder };

    const signature = cloudinary.utils.api_sign_request(
      paramsToSign,
      process.env.CLOUDINARY_API_SECRET
    );

    res.json({
      success: true,
      signature,
      timestamp,
      folder,
      apiKey: process.env.CLOUDINARY_API_KEY,
      cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getUploadSignature };