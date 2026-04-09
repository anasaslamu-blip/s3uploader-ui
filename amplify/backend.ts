import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { storage } from './storage/resource';

const backend = defineBackend({
    auth,
    storage
});

// Disable self-signup — only admins can create user accounts
const { cfnUserPool } = backend.auth.resources.cfnResources;
cfnUserPool.adminCreateUserConfig = {
    allowAdminCreateUserOnly: true
};
