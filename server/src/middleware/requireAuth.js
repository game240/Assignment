function requireAuth(req, _res, next) {
  if (req.session && req.session.userId) {
    return next();
  }
  return next("route");
}

module.exports = requireAuth;
