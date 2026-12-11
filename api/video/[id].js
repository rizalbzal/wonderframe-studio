
module.exports = (req, res) => {
  res.status(200).json({
    success: true,
    video_id: req.query.id,
    status: "not_configured",
    video_url: null,
    message: "Video provider belum dikonfigurasi."
  });
};
