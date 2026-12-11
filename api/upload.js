const formidable = require("formidable");
const fs = require("fs");

async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.SEEGEN_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: "SEEGEN_API_KEY belum terpasang" });
  }

  const form = formidable({
    maxFileSize: 8 * 1024 * 1024,
    allowEmptyFiles: false,
    maxFiles: 1
  });

  try {
    const [fields, files] = await form.parse(req);
    const image = files.image?.[0];

    if (!image) {
      return res.status(400).json({ error: "Gambar belum diunggah" });
    }

    const imageBuffer = fs.readFileSync(image.filepath);

    const uploadForm = new FormData();
    uploadForm.append(
      "file",
      new Blob([imageBuffer], {
        type: image.mimetype || "image/jpeg"
      }),
      image.originalFilename || "reference.jpg"
    );

    const response = await fetch(
      "https://seegen.ai/api/v1/assets/upload",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`
        },
        body: uploadForm
      }
    );

    const data = await response.json();
    return res.status(response.status).json(data);

  } catch (error) {
    return res.status(500).json({
      error: "Upload gambar gagal",
      detail: error.message
    });
  }
}

module.exports = handler;

module.exports.config = {
  api: {
    bodyParser: false
  }
};