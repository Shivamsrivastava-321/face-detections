require("dotenv").config();

const username = encodeURIComponent(process.env.CAMERA_USERNAME);
const password = encodeURIComponent(process.env.CAMERA_PASSWORD);
const ip = process.env.CAMERA_IP;
const port = process.env.CAMERA_PORT;
const channel = process.env.CAMERA_CHANNEL;
const subtype = process.env.CAMERA_SUBTYPE;

const rtspUrl = `rtsp://${username}:${password}@${ip}:${port}/video/live?channel=${channel}&subtype=${subtype}`;

module.exports = { rtspUrl };
