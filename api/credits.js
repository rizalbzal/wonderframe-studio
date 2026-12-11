
module.exports = async (req, res) => {
  if (req.method !== "GET") {
    return res.status(405).json({
      success: false,
      error: "Method not allowed"
    });
  }

  const apiKey = process.env.SEEGEN_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      success: false,
      error: "SEEGEN_API_KEY belum terpasang"
    });
  }

  try {
    const response = await fetch(
      "https://seegen.ai/api/v1/account/credits",
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${apiKey}`
        }
      }
    );

    const data = await response.json();

    return res.status(response.status).json(data);

  } catch (error) {
    return res.status(500).json({
      success: false,
      error: "Gagal menghubungi SeeGen API"
    });
  }
};
