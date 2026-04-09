import { defineStorage } from '@aws-amplify/backend';

export const storage = defineStorage({
    name: 's3-uploader-storage',
    access: (allow) => ({
        // Each user can only read/write/delete their own files
        'protected/{entity_id}/*': [
            allow.entity('identity').to(['read', 'write', 'delete'])
        ],
        // Admins can read all files
        'protected/*': [
            allow.groups(['admin']).to(['read', 'delete'])
        ]
    })
});
