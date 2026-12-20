import type { Access } from 'payload';

const admin: Access = ({ req }) => !!req.user;
export const protectedAccess = {
  read: admin,
  create: admin,
  update: admin,
  delete: admin,
};
