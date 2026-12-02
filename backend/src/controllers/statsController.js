function buildStatsController(store) {
  return {
    getStats(_req, res) {
      return res.json({ success: true, data: store.getStats() });
    },
    getAuditLogs(req, res) {
      const logs = store.getAuditLogs(req.query.limit || 40);
      return res.json({ success: true, count: logs.length, data: logs });
    },
  };
}

module.exports = buildStatsController;
