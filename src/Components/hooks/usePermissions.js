// src/Components/hooks/usePermissions.js
import { useEffect, useState, useCallback } from "react";
import baseURL from "../../Url/NodeBaseURL";

let cache = { role: null, perms: null, promise: null };
const listeners = new Set();

export const clearPermissionCache = () => {
  cache = { role: null, perms: null, promise: null };
  // Notify every listener — they will re-fetch because perms is null
  listeners.forEach((fn) => fn());
};

const load = (role) => {
  if (cache.role === role && cache.promise) return cache.promise;

  cache.role = role;
  cache.perms = null;

  cache.promise = fetch(
    `${baseURL}/api/role-permissions/${encodeURIComponent(role)}`
  )
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    })
    .then((data) => {
      const map = {};
      const source = data?.permissions || {};

      Object.entries(source).forEach(([moduleId, p]) => {
        map[moduleId] = {
          view: !!p.read,
          create: !!p.create,
          edit: !!p.update,
          delete: !!p.delete,
        };
      });

      // 🔎 Debug — remove after verifying
      console.log(`[usePermissions] Loaded for "${role}" →`, map);

      cache.perms = map;
      return map;
    })
    .catch((err) => {
      console.error("[usePermissions] fetch error:", err);
      cache.perms = {}; // fail closed
      return {};
    });

  return cache.promise;
};

export default function usePermission(module) {
  const role = localStorage.getItem("userRole");
  const [, force] = useState(0);

  useEffect(() => {
    const rerender = () => {
      if (role && cache.perms === null) {
        // Cache was invalidated — reload permissions, then re-render
        load(role).then(() => force((n) => n + 1));
      } else {
        // Normal notify (e.g., role changed)
        force((n) => n + 1);
      }
    };

    listeners.add(rerender);

    if (role) {
      // Initial load
      load(role).then(() => force((n) => n + 1));
    }

    return () => listeners.delete(rerender);
  }, [role]);

  const loading = !!role && cache.perms === null;

  const can = useCallback(
    (mod, action = "view") => {
      if (!role) return false;
      if (cache.perms === null) return false;
      return !!cache.perms[mod]?.[action];
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [role, loading]
  );

  return {
    loading,
    can,
    canView: module ? can(module, "view") : false,
    canCreate: module ? can(module, "create") : false,
    canEdit: module ? can(module, "edit") : false,
    canDelete: module ? can(module, "delete") : false,
    isAdmin: role === "admin" || role === "super admin",
  };
}