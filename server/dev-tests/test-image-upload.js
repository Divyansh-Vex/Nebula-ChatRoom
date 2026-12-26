// Run with: node test-image-upload.js
// Requires Node 18+ (uses native fetch, FormData, Blob - no extra packages).
//
// Fill in TOKEN and ROOM_ID below, and put a real image file next to this
// script (default expects "test-image.jpg" - change TEST_IMAGE_PATH if
// your file has a different name).

const fs = require('fs');
const path = require('path');
const { io } = require('socket.io-client');

const TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjZiMWM3NWQzY2NiNDE0ZDUzYWZkMjg5OSIsInVzZXJuYW1lIjoiRGl2eWFuc2gxNDExIiwiaWF0IjoxNzk4MzAyNTU5LCJleHAiOjE3OTg5MDczNTl9.1dhKC65cPGn1BfQKU71tTO0AdXBltGoXgBJv7X5xk-s';
const ROOM_ID = '6b1c619844e0cd0b00624d5e';
const SERVER_URL = 'http://localhost:5000';
const TEST_IMAGE_PATH = path.join(__dirname, 'test-image.jpg');

async function main() {
  if (!fs.existsSync(TEST_IMAGE_PATH)) {
    console.log(`❌ No image found at ${TEST_IMAGE_PATH}`);
    console.log('   Put any .jpg/.png file there (rename it to test-image.jpg), or edit TEST_IMAGE_PATH.');
    process.exit(1);
  }

  // --- Step 1: get a signed upload signature from OUR server ---
  console.log('Step 1: requesting upload signature from our server...');
  const sigRes = await fetch(`${SERVER_URL}/api/uploads/signature`, {
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  const sigData = await sigRes.json();
  console.log('  ->', sigData);

  if (!sigData.success) {
    console.log('❌ Failed to get signature. Check your TOKEN and that the server is running.');
    process.exit(1);
  }

  const { signature, timestamp, folder, apiKey, cloudName } = sigData;

  // --- Step 2: upload DIRECTLY to Cloudinary using that signature ---
  console.log('\nStep 2: uploading image directly to Cloudinary...');
  const fileBuffer = fs.readFileSync(TEST_IMAGE_PATH);
  const fileBlob = new Blob([fileBuffer]);

  const form = new FormData();
  form.append('file', fileBlob, path.basename(TEST_IMAGE_PATH));
  form.append('api_key', apiKey);
  form.append('timestamp', timestamp);
  form.append('signature', signature);
  form.append('folder', folder);

  const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: 'POST',
    body: form,
  });
  const uploadData = await uploadRes.json();

  if (!uploadRes.ok) {
    console.log('❌ Cloudinary upload failed:', uploadData);
    process.exit(1);
  }
  console.log('  -> secure_url:', uploadData.secure_url);

  // --- Step 3: send the image as a chat message over our socket ---
  console.log('\nStep 3: sending the image as a chat message...');
  const socket = io(SERVER_URL, { auth: { token: TOKEN } });

  socket.on('connect', () => {
    socket.emit('room:join', { roomId: ROOM_ID }, (joinRes) => {
      if (!joinRes.ok) {
        console.log('❌ Could not join room:', joinRes.error);
        process.exit(1);
      }

      socket.emit(
        'message:send',
        { roomId: ROOM_ID, content: 'check out this image', imageUrl: uploadData.secure_url },
        (sendRes) => {
          console.log('  -> message:send response:', sendRes);
          if (sendRes.ok) {
            console.log('\n✅ Full flow confirmed: signature -> Cloudinary upload -> chat message, end to end.');
          } else {
            console.log('\n❌ Message send failed:', sendRes.error);
          }
          socket.close();
          process.exit(sendRes.ok ? 0 : 1);
        }
      );
    });
  });

  socket.on('message:new', (p) => console.log('  📩 message:new broadcast:', p));
  socket.on('connect_error', (err) => {
    console.log('❌ Socket connection failed:', err.message);
    process.exit(1);
  });
}

main().catch((err) => {
  console.error('FAILED:', err);
  process.exit(1);
});