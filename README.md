# 🌌 Nebula — A Shared Space for Every Conversation

**Nebula** is a real-time chat application where conversations happen in dedicated spaces. Create rooms, connect with people, and share moments through a simple, interactive messaging experience.

🔗 **Live Demo:** [nebula-room.vercel.app](https://nebula-room.vercel.app)

---

## ✨ Features

- 🔐 **Authentication** — Secure user registration and login using JWT.
- 💬 **Real-time Messaging** — Instant communication powered by WebSockets.
- 🌐 **Public & Private Rooms** — Create spaces for open conversations or private discussions.
- 👥 **Online Presence** — See who's currently online.
- ⌨️ **Typing Indicators** — Know when someone is typing.
- 🖼️ **Image Sharing** — Upload and share images using Cloudinary.
- 🛡️ **Input Validation** — Request validation using Zod.
- 📱 **Responsive UI** — Chat comfortably across different screen sizes.

## 🛠️ Tech Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, Vite |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Real-time | Socket.IO |
| Authentication | JWT, bcryptjs |
| Validation | Zod |
| Image Storage | Cloudinary |
| Deployment | Vercel, Render |

## 🏗️ Architecture

```text
Nebula/
│
├── client/             # React + Vite frontend
│   ├── src/
│   └── package.json
│
├── server/             # Express backend
│   ├── config/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── sockets/
│   ├── package.json
│   └── server.js
│
└── README.md
```

## 🚀 Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/divyansh3578-code/Relay.git
cd Relay
```

### 2. Backend Setup

```bash
cd server
npm install
```

Create a `.env` file inside `server/`:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret

CLIENT_URL=http://localhost:5173

CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

Start the backend:

```bash
npm run dev
```

### 3. Frontend Setup

Open another terminal:

```bash
cd client
npm install
```

Create a `.env` file inside `client/`:

```env
BACKEND_URL=http://localhost:5000
```

Start the frontend:

```bash
npm run dev
```

The application should now be available at:

```text
http://localhost:5173
```

## 🔑 Environment Variables

| Variable | Description |
|---|---|
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret used for JWT authentication |
| `CLIENT_URL` | Frontend origin allowed by backend CORS |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret |
| `VITE_API_URL` | Production backend URL for frontend |
| `BACKEND_URL` | Local backend URL used by Vite proxy |

**Never commit your `.env` files or expose private API credentials.**

## 🌍 Deployment

Nebula is deployed using:

- **Frontend:** Vercel
- **Backend:** Render
- **Database:** MongoDB Atlas
- **Image Storage:** Cloudinary

Visit the application:

👉 [https://nebula-room.vercel.app](https://nebula-room.vercel.app)

## 💡 What I Learned

Building Nebula helped me explore:

- Implementing real-time communication with Socket.IO.
- Managing authentication and protected routes.
- Designing room-based messaging architecture.
- Handling online presence and typing events.
- Integrating Cloudinary for direct image uploads.
- Connecting and deploying a full-stack MERN application.

## 👨‍💻 Author

**Divyansh Gupta**

- GitHub: [@divyansh3578-code](https://github.com/divyansh3578-code)

---

<p align="center">
  Made with ❤️ and a lot of debugging.
  <br/>
  <b>Welcome to Nebula. Every conversation has a space.</b> 🌌
</p>
