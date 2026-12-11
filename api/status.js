
module.exports = (req, res) => {
  res.status(200).json({
    app: "WonderFrame Studio",
    status: "online",
    version: "2.0.0"
  });
};
