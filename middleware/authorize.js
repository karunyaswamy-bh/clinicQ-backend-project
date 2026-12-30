function authorize(...allowedRoles) {
  return function (req, res, next) {
    if (req.user && allowedRoles.includes(req.user.role)) {
      return next();
    }

    return res.status(403).json({
      success: false,
      message: 'You do not have permission for this action'
    });
  };
}

module.exports = authorize;
