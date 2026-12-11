
module.exports = (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  return res.status(501).json({
    success: false,
    message: "Video generation is not configured yet."
  });
};
