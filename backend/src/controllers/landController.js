function buildLandController(store) {
  return {
    getLands(req, res) {
      const status = typeof req.query.status === 'string' ? req.query.status : '';
      const search = typeof req.query.search === 'string' ? req.query.search : '';
      const lands = store.getLands({ status, search });
      return res.json({ success: true, count: lands.length, data: lands });
    },
    getLandById(req, res) {
      const land = store.getLandById(req.params.id);
      if (!land) return res.status(404).json({ success: false, message: 'Land parcel not found' });
      return res.json({ success: true, data: land });
    },
    createLand(req, res) {
      const created = store.createLand({
        seller_id: req.user.id,
        ...req.body,
      });
      return res.status(201).json({ success: true, message: 'Parcel listed successfully', data: created });
    },
    verifyLand(req, res) {
      const land = store.updateLandStatus(req.params.id, 'VERIFIED', req.user.id);
      if (!land) return res.status(404).json({ success: false, message: 'Land parcel not found' });
      return res.json({ success: true, message: 'Cadastral title verified and sealed', data: land });
    },
  };
}

module.exports = buildLandController;
