const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/auth.routes');
const roomRoutes = require('./routes/room.routes');
const uploadRoutes = require('./routes/upload.routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL || '*', credentials: true }));
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ success: true, status: 'ok' }));

app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/uploads', uploadRoutes);
// Message routes will be added here on Day 3/4

app.use(notFound);
app.use(errorHandler);

module.exports = app;