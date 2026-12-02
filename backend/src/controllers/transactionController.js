function buildTxController(store) {
  return {
    getTransactions(_req, res) {
      const txs = store.getTransactions();
      return res.json({ success: true, count: txs.length, data: txs });
    },
    createTransaction(req, res) {
      const { land_id, amount } = req.body;
      const land = store.getLandById(land_id);
      if (!land) {
        return res.status(404).json({ success: false, message: 'Land parcel does not exist.' });
      }
      if (land.status === 'SOLD' || land.status === 'UNDER_ESCROW') {
        return res.status(409).json({ success: false, message: `Parcel is currently ${land.status}.` });
      }
      const created = store.createTransaction({
        land_id,
        buyer_id: req.user.id,
        seller_id: land.seller_id,
        amount,
      });
      return res.status(201).json({ success: true, message: 'Escrow deposit initiated', data: created });
    },
    updateStatus(req, res) {
      const updated = store.updateTransactionStatus(req.params.id, req.body.status, req.user.id);
      if (!updated) {
        return res.status(404).json({ success: false, message: 'Transaction not found.' });
      }
      return res.json({ success: true, message: `Transaction moved to ${req.body.status}`, data: updated });
    },
  };
}

module.exports = buildTxController;
