export function requirePermission(permissionKey) {
  return (req, res, next) => {
    if (!req.user?.id) return res.status(401).json({ error: 'Authentication required' });

    const isSuperAdministrator = req.auth?.roles.includes('Super Administrator')
      || req.user.roles?.includes('Super Administrator');

    if (!isSuperAdministrator && !req.auth?.permissions.includes(permissionKey)) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    return next();
  };
}
