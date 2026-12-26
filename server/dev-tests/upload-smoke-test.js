process.env.JWT_SECRET = 'test_secret';
process.env.CLOUDINARY_CLOUD_NAME = 'demo-cloud';
process.env.CLOUDINARY_API_KEY = '123456789';
process.env.CLOUDINARY_API_SECRET = 'fake_secret_for_testing';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../app');
const cloudinary = require('../config/cloudinary');

async function run() {
  // No token -> 401, same as every other protected route
  const noAuth = await request(app).get('/api/uploads/signature');
  console.log('GET /api/uploads/signature (no token) ->', noAuth.status, noAuth.body);
  if (noAuth.status !== 401) throw new Error('Expected 401 without token');

  // With a valid token -> should return a real, verifiable signature
  const token = jwt.sign({ id: 'userABC', username: 'alice' }, process.env.JWT_SECRET);
  const res = await request(app)
    .get('/api/uploads/signature')
    .set('Authorization', `Bearer ${token}`);

  console.log('GET /api/uploads/signature (with token) ->', res.status, res.body);
  if (res.status !== 200) throw new Error('Expected 200 with valid token');

  const { signature, timestamp, folder, apiKey, cloudName } = res.body;
  if (!signature || !timestamp || !folder || !apiKey || !cloudName) {
    throw new Error('Response is missing a required field');
  }
  if (folder !== `chat-app/userABC`) {
    throw new Error(`Expected folder scoped to the authenticated user, got: ${folder}`);
  }

  // Recompute the signature independently and confirm it matches what the
  // endpoint returned - proving the endpoint actually signs what it claims to.
  const expectedSignature = cloudinary.utils.api_sign_request(
    { timestamp, folder },
    process.env.CLOUDINARY_API_SECRET
  );
  if (signature !== expectedSignature) {
    throw new Error('Returned signature does not match an independently recomputed one');
  }

  console.log('\n✅ Signature endpoint confirmed: auth-gated, scoped to the requesting user, and cryptographically correct.');
}

run().catch((err) => {
  console.error('FAILED:', err.message);
  process.exit(1);
});