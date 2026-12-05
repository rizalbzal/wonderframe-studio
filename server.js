const express = require("express");
const app = express();

app.use(express.json());
app.use(express.static("public"));

app.get("/api/status", (req, res) => {
  res.json({
    app: "WonderFrame Studio",
    status: "online",
    version: "1.0.0"
  });
});

app.get("/", (req, res) => {
  res.send(`
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>WonderFrame Studio</title>
      </head>
      <body style="background:#111827;color:white;font-family:Arial;text-align:center;padding:50px 15px">
        <h1>WonderFrame Studio</h1>
        <p>AI Cartoon Video Creator</p>
        <p>Studio server is running.</p>
        <a href="/api/status" style="color:#60a5fa">Check Server Status</a>
      </body>
    </html>
  `);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`WonderFrame Studio running on port ${PORT}`);
});
