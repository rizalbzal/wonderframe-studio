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

    if (!["5", "6", "8", "10", "12"].includes(String(duration))) {
      return res.status(400).json({ error: "Durasi tidak valid" });
    }

    const headers = {
      Authorization: `Bearer ${apiKey}`
    };

    const check = await fetch(
      `https://seegen.ai/api/v1/assets/status?assetId=${encodeURIComponent(assetId)}`,
      { headers }
    );

    const asset = await check.json();

    if (!check.ok) {
      return res.status(check.status).json({
        error: "Gagal memeriksa gambar",
        detail: asset.message || asset.error
      });
    }

    if (asset.status !== "ACTIVE") {
      return res.status(409).json({
        error: "Gambar masih diproses atau gagal diperiksa",
        assetStatus: asset.status,
        failReason: asset.failReason
      });
    }

    const review = asset.contentReview?.status;

    if (review && !["ALLOW", "DISABLED"].includes(review)) {
      return res.status(409).json({
        error: "Gambar belum lolos pemeriksaan konten",
        reviewStatus: review
      });
    }

    if (!asset.volcAssetId) {
      return res.status(400).json({
        error: "ID gambar SeeGen tidak ditemukan"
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
      error: "Gagal menghubungi SeeGen",
      detail: error.message
    });
  }
};