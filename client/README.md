# Nebula client (scrapbook theme)

React + Vite frontend for the chat backend (Express, Socket.IO, MongoDB, Cloudinary).

## Run

    # terminal 1: backend
    cd server && npm run dev

    # terminal 2: this client
    cd nebula-client
    npm install
    cp .env.example .env     # BACKEND_URL defaults to http://localhost:5000
    npm run dev              # http://localhost:5173

In development Vite proxies `/api` and `/socket.io` to the backend, so no CORS setup is needed.
For a production build set `VITE_API_URL` to the backend URL and run `npm run build`.
Fonts are bundled (Fontsource), so there are no third-party requests.

## Invite rooms
- **New room > Private** creates a room and shows its invite ticket (8-character code, copy button).
- **Join with code** (sidebar or home screen): 8 boxes, paste-friendly, lowercase accepted.
- Members can see the code again in **room details** (people button, top right of a room).
- Room details also list members with live presence, and let you leave the room.

## Image upload
Photo button, drag and drop onto the page, or paste from the clipboard.
Flow: `GET /api/uploads/signature` > direct signed upload to Cloudinary (progress shown as a
"developing" polaroid) > `message:send` with `imageUrl`. Large photos are downscaled in the
browser before upload (max 2000px, 10 MB limit). Photos open in a viewer with arrow-key browsing.

## Layout
- 900px and up: room list, notebook page, and room details docked beside it on wide screens.
- Under 900px: room list becomes a drawer, URL hash (#/r/<id>) makes the Back button work.
- Phones: details panel and dialogs become bottom sheets; safe-area insets respected.

## Source map
api.js (REST, socket, Cloudinary upload) · App.jsx (session, rooms, routing) · Sidebar.jsx ·
Chat.jsx · Message.jsx · Composer.jsx · RoomInfo.jsx · Modals.jsx · Lightbox.jsx ·
Auth.jsx · Welcome.jsx · ui.jsx · utils.js · index.css

## Host controls (needs the server-patch files)
Copy the files in `server-patch/` over the same paths in your `server/` folder and restart it:
- `models/Room.js`: fixes `isMember` for populated members (this was why the room details said
  "You do not have access to this room" even for the host)
- `controllers/roomController.js` + `routes/room.routes.js`: generate/replace invite code,
  remove a member, delete a room, and host-leave (ownership passes to the longest-standing member)
- `server.js`: exposes `io` so removed members and deleted rooms are notified live
