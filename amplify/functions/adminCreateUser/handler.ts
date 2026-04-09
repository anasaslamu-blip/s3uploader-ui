import type { APIGatewayProxyHandler } from 'aws-lambda';
import {
    CognitoIdentityProviderClient,
    AdminCreateUserCommand,
    AdminAddUserToGroupCommand
} from '@aws-sdk/client-cognito-identity-provider';

const client = new CognitoIdentityProviderClient({});

export const handler: APIGatewayProxyHandler = async (event) => {
    const headers = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': '*'
    };

    if (event.httpMethod === 'OPTIONS') {
        return { statusCode: 200, headers, body: '' };
    }

    try {
        const { email, name } = JSON.parse(event.body || '{}');

        if (!email || !name) {
            return {
                statusCode: 400,
                headers,
                body: JSON.stringify({ message: 'email and name are required' })
            };
        }

        const userPoolId = process.env.USER_POOL_ID!;

        // Create the user — Cognito will send a temporary password via email
        await client.send(new AdminCreateUserCommand({
            UserPoolId: userPoolId,
            Username: email,
            UserAttributes: [
                { Name: 'email', Value: email },
                { Name: 'name', Value: name },
                { Name: 'email_verified', Value: 'true' }
            ],
            DesiredDeliveryMediums: ['EMAIL']
        }));

        // Add to the 'user' group by default
        await client.send(new AdminAddUserToGroupCommand({
            UserPoolId: userPoolId,
            Username: email,
            GroupName: 'user'
        }));

        return {
            statusCode: 200,
            headers,
            body: JSON.stringify({ message: `User ${email} created successfully` })
        };
    } catch (err: any) {
        return {
            statusCode: 500,
            headers,
            body: JSON.stringify({ message: err.message || 'Internal server error' })
        };
    }
};
