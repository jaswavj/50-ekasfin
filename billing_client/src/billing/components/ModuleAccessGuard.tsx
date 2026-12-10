import React from 'react';
import { useSelector } from 'react-redux';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { RootState } from '../../state/store';
import { defaultAppPath, expandModuleIds, moduleIdForPath, ROOT_ONLY_MODULES, ROOT_USER_ID } from '../config/menu.config';

export const DefaultAppRedirect: React.FC = () => {
  const moduleIds = useSelector((s: RootState) => s.loginData.moduleIds || []);
  return <Navigate to={defaultAppPath(moduleIds)} replace />;
};

const ModuleAccessGuard: React.FC = () => {
  const location = useLocation();
  const moduleIds = useSelector((s: RootState) => s.loginData.moduleIds || []);
  const userId = Number(useSelector((s: RootState) => s.loginData.id)) || 0;
  const needed = moduleIdForPath(location.pathname);
  const ids = expandModuleIds(moduleIds);
  if (needed != null && ROOT_ONLY_MODULES.has(needed) && userId !== ROOT_USER_ID) {
    return <Navigate to={defaultAppPath(moduleIds)} replace />;
  }
  if (needed != null && !ids.has(needed)) {
    const dest = defaultAppPath(moduleIds);
    if (moduleIdForPath(dest) === needed) {
      return <Outlet />;
    }
    return <Navigate to={dest} replace />;
  }
  return <Outlet />;
};

export default ModuleAccessGuard;
