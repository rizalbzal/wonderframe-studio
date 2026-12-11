module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.SEEGEN_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: "API key belum terpasang" });
  }

  try {
    const { prompt, duration, format, assetId } = req.body || {};

    if (!prompt || !assetId) {
      return res.status(400).json({
        error: "Prompt dan gambar referensi wajib diisi"
      });
    }

    const allowedDurations = ["5", "6", "8", "10", "12"];

    if (!allowedDurations.includes(String(duration))) {
      return res.status(400).json({ error: "Durasi tidak valid" });
    }

    const headers = {
      Authorization: `Bearer ${apiKey}`
    };

    // Periksa status gambar
    const assetResponse = await fetch(
      `https://seegen.ai/api/v1/assets/status?assetId=${encodeURIComponent(assetId)}`,
      { headers }
    );

    const asset = await assetResponse.json();

    if (!assetResponse.ok || asset.status !== "ACTIVE") {
      return res.status(409).json({
        error: "Gambar belum siap digunakan",
        assetStatus: asset.status
      });
    }

    const resolution = format === "16:9"
      ? "1280x720"
      : "720x1280";

    const response = await fetch(
      "https://seegen.ai/api/v1/jobs/createTask",
      {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "sd2-mini",
          inputs: {
            urls: [`asset://${asset.volcAssetId}`],
            prompt,
            duration: `${duration}s`,
            resolution,
            outputResolution: "720p",
            generateAudio: true
          }
        })
      }
    );

    const data = await response.json();

    return res.status(response.status).json(data);

  } catch (error) {
    return res.status(500).json({
      error: "Gagal mengirim tugas ke SeeGen",
      detail: error.message
    });
  }
};