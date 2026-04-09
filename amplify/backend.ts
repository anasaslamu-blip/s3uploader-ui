import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { storage } from './storage/resource';
import { adminCreateUser } from './functions/adminCreateUser/resource';
import { Stack } from 'aws-cdk-lib';
import {
    RestApi,
    LambdaIntegration,
    Cors,
    AuthorizationType,
    CognitoUserPoolsAuthorizer
} from 'aws-cdk-lib/aws-apigateway';
import { Policy, PolicyStatement, Effect } from 'aws-cdk-lib/aws-iam';

const backend = defineBackend({
    auth,
    storage,
    adminCreateUser
});

// Disable self-signup — only admins can create user accounts
const { cfnUserPool } = backend.auth.resources.cfnResources;
cfnUserPool.adminCreateUserConfig = {
    allowAdminCreateUserOnly: true
};

// Grant the Lambda permission to manage Cognito users
const userPoolId = backend.auth.resources.userPool.userPoolId;
backend.adminCreateUser.resources.lambda.addEnvironment('USER_POOL_ID', userPoolId);
backend.adminCreateUser.resources.lambda.role?.attachInlinePolicy(
    new Policy(Stack.of(backend.adminCreateUser.resources.lambda), 'CognitoAdminPolicy', {
        statements: [
            new PolicyStatement({
                effect: Effect.ALLOW,
                actions: [
                    'cognito-idp:AdminCreateUser',
                    'cognito-idp:AdminAddUserToGroup'
                ],
                resources: [backend.auth.resources.userPool.userPoolArn]
            })
        ]
    })
);

// Create REST API with Cognito authorizer (admin-only)
const apiStack = backend.createStack('AdminApiStack');
const userPool = backend.auth.resources.userPool;

const authorizer = new CognitoUserPoolsAuthorizer(apiStack, 'CognitoAuthorizer', {
    cognitoUserPools: [userPool]
});

const api = new RestApi(apiStack, 'AdminApi', {
    restApiName: 'admin-api',
    defaultCorsPreflightOptions: {
        allowOrigins: Cors.ALL_ORIGINS,
        allowMethods: Cors.ALL_METHODS,
        allowHeaders: Cors.DEFAULT_HEADERS
    }
});

const adminResource = api.root.addResource('api').addResource('admin');
const createUserResource = adminResource.addResource('create-user');
createUserResource.addMethod('POST', new LambdaIntegration(backend.adminCreateUser.resources.lambda), {
    authorizationType: AuthorizationType.COGNITO,
    authorizer
});

// Expose the API URL to the frontend via outputs
backend.addOutput({
    custom: {
        adminApiUrl: api.url
    }
});
