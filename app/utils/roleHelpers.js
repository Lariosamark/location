// utils/roleHelpers.js

// Your helper functions
export const isAdmin = (role) => {
  return role === 'admin';
};

export const isEmployee = (role) => {
  return role === 'employees' || role === 'employee';
};

export const getRolePath = (role) => {
  if (isAdmin(role)) return '/(admin)';
  if (isEmployee(role)) return '/(employee)';
  return '/(auth)/login';
};

// Add a default export (can be an object with all functions)
export default {
  isAdmin,
  isEmployee,
  getRolePath,
};